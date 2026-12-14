import { useRef, useState } from 'react'
import type { AdminProduct, AdminReportsData } from '@nova/shared'
import { Icon } from '../components/Icon'
import { useAdminResource } from '../hooks/useAdminResource'
import { apiRequest } from '../lib/api'
import { formatCents } from '../lib/format'

interface DataToolsViewProps {
  csrfToken: string
  refreshKey: number
  onMutated: () => void
}

interface DatabaseBackup {
  schemaVersion: number
  mode: 'replace'
  exportedAt: string
  tables: Record<string, unknown[]>
}

interface ProductImportRow {
  sku: string
  name: string
  category: string
  priceCents: number
  quantity: number
  lowStockThreshold: number
  active: boolean
  image: string
}

const EXCEL_HEADERS = {
  sku: ['sku', 'رمز', 'رمز المنتج'],
  name: ['name', 'الاسم', 'اسم المنتج'],
  category: ['category', 'الفئة', 'التصنيف'],
  priceCents: ['priceCents', 'السعر بالفلوس'],
  priceAed: ['priceAed', 'السعر بالدرهم', 'السعر'],
  quantity: ['quantity', 'الكمية'],
  lowStockThreshold: ['lowStockThreshold', 'حد التنبيه', 'حد المخزون'],
  active: ['active', 'نشط', 'الحالة'],
  image: ['image', 'الصورة', 'رابط الصورة'],
}

function normalizeHeader(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}

function headerIndex(headers: string[], aliases: string[]) {
  return headers.findIndex((header) =>
    aliases.some((alias) => normalizeHeader(alias) === normalizeHeader(header)),
  )
}

function numberValue(value: unknown) {
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Number(value.replace(/[^\d.-]/g, ''))
  return Number.NaN
}

function booleanValue(value: unknown) {
  if (typeof value === 'boolean') return value
  const normalized = normalizeHeader(value)
  return ['true', '1', 'نعم', 'نشط', 'فعال'].includes(normalized)
}

function productFromRow(row: unknown[], headers: string[]): ProductImportRow | null {
  const get = (aliases: string[]) => {
    const index = headerIndex(headers, aliases)
    return index >= 0 ? row[index] : undefined
  }
  const sku = String(get(EXCEL_HEADERS.sku) ?? '').trim()
  const name = String(get(EXCEL_HEADERS.name) ?? '').trim()
  const category = String(get(EXCEL_HEADERS.category) ?? '').trim()
  const priceCentsValue = numberValue(get(EXCEL_HEADERS.priceCents))
  const priceAedValue = numberValue(get(EXCEL_HEADERS.priceAed))
  const priceCents = Number.isFinite(priceAedValue)
    ? Math.round(priceAedValue * 100)
    : priceCentsValue
  const quantity = numberValue(get(EXCEL_HEADERS.quantity))
  const lowStockThreshold = numberValue(get(EXCEL_HEADERS.lowStockThreshold))
  if (!sku || !name || !category || !Number.isSafeInteger(priceCents) ||
    !Number.isSafeInteger(quantity) || !Number.isSafeInteger(lowStockThreshold)) {
    return null
  }
  return {
    sku,
    name,
    category,
    priceCents,
    quantity,
    lowStockThreshold,
    active: get(EXCEL_HEADERS.active) === undefined
      ? true
      : booleanValue(get(EXCEL_HEADERS.active)),
    image: String(get(EXCEL_HEADERS.image) ?? '').trim(),
  }
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function downloadJson(data: unknown, fileName: string) {
  downloadBlob(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }),
    fileName,
  )
}

export function DataToolsView({ csrfToken, refreshKey, onMutated }: DataToolsViewProps) {
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const excelInputRef = useRef<HTMLInputElement>(null)
  const databaseInputRef = useRef<HTMLInputElement>(null)
  const pdfReportRef = useRef<HTMLDivElement>(null)
  const reports = useAdminResource<AdminReportsData>('/api/v1/admin/reports', refreshKey)
  const products = useAdminResource<{ products: AdminProduct[] }>(
    '/api/v1/admin/products',
    refreshKey,
  )

  const run = async (label: string, operation: () => Promise<void>) => {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      await operation()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'تعذر تنفيذ العملية.')
    } finally {
      setBusy('')
    }
  }

  const importExcel = async (file: File) => {
    await run('استيراد Excel', async () => {
      const { readSheet } = await import('read-excel-file/browser')
      const rows = await readSheet(file)
      if (rows.length < 2) throw new Error('ملف Excel لا يحتوي على صفوف منتجات.')
      const headers = rows[0].map((value) => String(value ?? '').trim())
      const productsToImport = rows.slice(1).map((row) => productFromRow(row, headers))
      if (productsToImport.some((product) => product === null)) {
        throw new Error('أحد صفوف Excel غير صالح. راجع رؤوس الأعمدة والقيم.')
      }
      const result = await apiRequest<{ imported: number }>(
        '/api/v1/admin/products/import',
        {
          method: 'POST',
          body: JSON.stringify({ products: productsToImport }),
        },
        csrfToken,
      )
      setNotice(`تم استيراد ${result.imported} منتجاً من Excel.`)
      onMutated()
    })
  }

  const exportExcel = async () => {
    await run('تصدير Excel', async () => {
      if (!products.data) throw new Error('بيانات المنتجات غير جاهزة.')
      const rows = [
        ['رمز المنتج', 'الاسم', 'الفئة', 'السعر بالدرهم', 'الكمية', 'حد التنبيه', 'نشط', 'الصورة'],
        ...products.data.products.map((product) => [
          product.sku,
          product.name,
          product.category,
          product.priceCents / 100,
          product.quantity,
          product.lowStockThreshold,
          product.active ? 'نعم' : 'لا',
          product.image,
        ]),
      ]
      const { default: writeXlsxFile } = await import('write-excel-file/browser')
      const blob = await writeXlsxFile(rows, {
        sheet: 'المنتجات',
        rightToLeft: true,
        columns: [{ width: 18 }, { width: 28 }, { width: 18 }, { width: 15 }, { width: 12 }, { width: 15 }, { width: 10 }, { width: 40 }],
      }).toBlob()
      downloadBlob(blob, 'nova-products.xlsx')
      setNotice('تم تصدير المنتجات إلى Excel.')
    })
  }

  const exportPdf = async () => {
    await run('تصدير PDF', async () => {
      if (!pdfReportRef.current) throw new Error('تقرير PDF غير جاهز.')
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const canvas = await html2canvas(pdfReportRef.current, {
        scale: 2,
        backgroundColor: '#07110e',
        useCORS: true,
      })
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const width = 190
      const height = width * canvas.height / canvas.width
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 10, 10, width, Math.min(height, 277))
      downloadBlob(pdf.output('blob'), 'nova-sales-report.pdf')
      setNotice('تم تصدير تقرير المبيعات إلى PDF.')
    })
  }

  const exportDatabase = async () => {
    await run('تصدير قاعدة البيانات', async () => {
      const backup = await apiRequest<DatabaseBackup>('/api/v1/admin/database/export')
      downloadJson(backup, `nova-database-${new Date().toISOString().slice(0, 10)}.json`)
      setNotice('تم تصدير نسخة قاعدة البيانات.')
    })
  }

  const importDatabase = async (file: File) => {
    await run('استيراد قاعدة البيانات', async () => {
      if (!window.confirm('سيتم استبدال بيانات المتجر الحالية ببيانات الملف. هل تريد المتابعة؟')) return
      const backup = JSON.parse(await file.text()) as DatabaseBackup
      if (backup.schemaVersion !== 1 || backup.mode !== 'replace') {
        throw new Error('ملف قاعدة البيانات غير مدعوم أو ليس نسخة replace.')
      }
      const result = await apiRequest<{ imported: Record<string, number> }>(
        '/api/v1/admin/database/import',
        { method: 'POST', body: JSON.stringify(backup) },
        csrfToken,
      )
      setNotice(`تم استيراد قاعدة البيانات: ${result.imported.products} منتجاً و${result.imported.orders} طلباً.`)
      onMutated()
    })
  }

  const report = reports.data
  const topProducts = report?.topProducts ?? []

  return (
    <div className="data-tools-page">
      <section className="admin-panel data-tools-hero">
        <div>
          <span className="data-tools-eyebrow">مركز البيانات</span>
          <h3>استيراد وتصدير البيانات</h3>
          <p>إدارة المنتجات والنسخ الاحتياطية والتقارير من مكان واحد، مع حماية كل عملية.</p>
        </div>
        <span className="data-tools-status"><i /> قاعدة البيانات متصلة</span>
      </section>

      <div className="data-tools-grid">
        <article className="admin-panel data-tool-card">
          <span className="data-tool-icon"><Icon name="download" size={22} /></span>
          <div><h4>استيراد منتجات Excel</h4><p>يدعم .xlsx بالعناوين العربية أو الإنجليزية.</p></div>
          <button
            type="button"
            className="admin-button admin-button-dark data-tool-button"
            disabled={Boolean(busy)}
            onClick={() => excelInputRef.current?.click()}
          >
            <Icon name="download" size={18} /> اختيار ملف Excel
          </button>
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importExcel(file)
              event.target.value = ''
            }}
          />
        </article>

        <article className="admin-panel data-tool-card">
          <span className="data-tool-icon"><Icon name="products" size={22} /></span>
          <div><h4>تصدير المنتجات إلى Excel</h4><p>ملف منظم جاهز للفتح والتعديل في Microsoft Excel.</p></div>
          <button
            type="button"
            className="admin-button admin-button-dark data-tool-button"
            disabled={Boolean(busy)}
            onClick={() => void exportExcel()}
          >
            <Icon name="download" size={18} /> تصدير Excel
          </button>
        </article>

        <article className="admin-panel data-tool-card">
          <span className="data-tool-icon"><Icon name="reports" size={22} /></span>
          <div><h4>تصدير تقرير المبيعات PDF</h4><p>ملخص عربي للمبيعات والمنتجات الأعلى خلال 7 أيام.</p></div>
          <button
            type="button"
            className="admin-button admin-button-dark data-tool-button"
            disabled={Boolean(busy)}
            onClick={() => void exportPdf()}
          >
            <Icon name="download" size={18} /> تصدير PDF
          </button>
        </article>

        <article className="admin-panel data-tool-card">
          <span className="data-tool-icon"><Icon name="settings" size={22} /></span>
          <div><h4>نسخة قاعدة البيانات JSON</h4><p>تصدير جميع الجداول التشغيلية لنسخة احتياطية قابلة للاستعادة.</p></div>
          <button
            type="button"
            className="admin-button admin-button-dark data-tool-button"
            disabled={Boolean(busy)}
            onClick={() => void exportDatabase()}
          >
            <Icon name="download" size={18} /> تصدير قاعدة البيانات
          </button>
        </article>

        <article className="admin-panel data-tool-card danger-card">
          <span className="data-tool-icon"><Icon name="warning" size={22} /></span>
          <div><h4>استيراد قاعدة بيانات جديدة</h4><p>استبدال البيانات الحالية بملف JSON تم تصديره من لوحة الإدارة.</p></div>
          <button
            type="button"
            className="admin-button admin-button-danger data-tool-button"
            disabled={Boolean(busy)}
            onClick={() => databaseInputRef.current?.click()}
          >
            <Icon name="download" size={18} /> استيراد قاعدة البيانات
          </button>
          <input
            ref={databaseInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importDatabase(file)
              event.target.value = ''
            }}
          />
        </article>
      </div>

      {busy && <p className="data-tools-feedback" role="status">جارٍ {busy}…</p>}
      {notice && <p className="data-tools-feedback success" role="status">{notice}</p>}
      {error && <p className="data-tools-feedback error" role="alert">{error}</p>}

      <div ref={pdfReportRef} className="pdf-export-report" dir="rtl">
        <span>زهور نوفا · تقرير المبيعات</span>
        <h2>تقرير المبيعات خلال 7 أيام</h2>
        <p>إجمالي المبيعات غير الملغاة: {formatCents(report?.gross_sales_cents ?? 0)}</p>
        <p>متوسط قيمة الطلب: {formatCents(report?.average_order_cents ?? 0)}</p>
        <p>العملاء الفريدون: {report?.customer_count ?? 0}</p>
        <h3>المنتجات الأعلى إيراداً</h3>
        {topProducts.map((product) => (
          <p key={product.name}>{product.name} · {formatCents(product.revenue_cents)}</p>
        ))}
      </div>
    </div>
  )
}
