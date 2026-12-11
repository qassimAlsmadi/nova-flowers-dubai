import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import './AdminDashboard.css'

type ViewKey = 'overview' | 'orders' | 'products' | 'inventory' | 'customers' | 'delivery' | 'accounting' | 'reports' | 'settings'
type IconName = 'home' | 'orders' | 'products' | 'inventory' | 'customers' | 'delivery' | 'accounting' | 'reports' | 'settings' | 'search' | 'bell' | 'chevron' | 'trend' | 'bag' | 'clock' | 'warning' | 'arrow' | 'close' | 'calendar' | 'download' | 'link' | 'check'

const navigation: { key: ViewKey; label: string; icon: IconName }[] = [
  { key: 'overview', label: 'نظرة عامة', icon: 'home' },
  { key: 'orders', label: 'الطلبات', icon: 'orders' },
  { key: 'products', label: 'المنتجات', icon: 'products' },
  { key: 'inventory', label: 'المخزون', icon: 'inventory' },
  { key: 'customers', label: 'العملاء', icon: 'customers' },
  { key: 'delivery', label: 'التوصيل', icon: 'delivery' },
  { key: 'accounting', label: 'المحاسبة', icon: 'accounting' },
  { key: 'reports', label: 'التقارير', icon: 'reports' },
  { key: 'settings', label: 'الإعدادات', icon: 'settings' },
]

const orders = [
  { id: '#NV-2084', customer: 'ليان أحمد', item: 'باقة ورد وردية', date: 'اليوم، 10:42 ص', total: 385, status: 'قيد التجهيز' },
  { id: '#NV-2083', customer: 'عمر خالد', item: 'باقة الربيع', date: 'اليوم، 10:15 ص', total: 260, status: 'قيد التوصيل' },
  { id: '#NV-2082', customer: 'مريم سعيد', item: 'تنسيق هدية', date: 'اليوم، 09:38 ص', total: 520, status: 'مدفوع' },
  { id: '#NV-2081', customer: 'نور يوسف', item: 'أوركيد أبيض', date: 'أمس، 06:20 م', total: 310, status: 'تم التسليم' },
  { id: '#NV-2080', customer: 'سارة علي', item: 'باقة مختارة', date: 'أمس، 04:55 م', total: 440, status: 'تم التسليم' },
]

const stock = [
  { name: 'ورد جوري أحمر', sku: 'FL-RS-014', quantity: 4, limit: 8, state: 'مخزون منخفض' },
  { name: 'توليب أبيض', sku: 'FL-TL-008', quantity: 2, limit: 6, state: 'مخزون منخفض' },
  { name: 'مزهرية زجاجية صغيرة', sku: 'AC-VS-003', quantity: 0, limit: 5, state: 'نفد المخزون' },
]

const sectionTitles: Record<ViewKey, { title: string; description: string }> = {
  overview: { title: 'نظرة عامة', description: 'ملخص سريع لأداء المتجر وحركة اليوم.' },
  orders: { title: 'الطلبات', description: 'متابعة الطلبات وحالات تجهيزها وتوصيلها.' },
  products: { title: 'المنتجات', description: 'كتالوج العرض التجريبي وأسعاره.' },
  inventory: { title: 'المخزون', description: 'مستويات المخزون والتنبيهات التجريبية.' },
  customers: { title: 'العملاء', description: 'ملخص تجريبي لقاعدة العملاء وسجل الشراء.' },
  delivery: { title: 'التوصيل', description: 'خدمات التوصيل ومتابعة الشحنات.' },
  accounting: { title: 'المحاسبة', description: 'حالة الربط المحاسبي وخطوات التكامل المقترحة.' },
  reports: { title: 'التقارير', description: 'مؤشرات مالية وتشغيلية تجريبية.' },
  settings: { title: 'الإعدادات', description: 'إعدادات المتجر والتكاملات والصلاحيات.' },
}

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    orders: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M8 4V2h8v2M8 10h8M8 14h6" /></>,
    products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.7 7.5 4.4 7.5-4.4M12 12v9" /></>,
    inventory: <><path d="M3 7h18v14H3zM2 3h20v4H2zM10 11h4" /><path d="M12 11v4" /></>,
    customers: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5V20" /></>,
    delivery: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="17.5" cy="19" r="1.5" /></>,
    accounting: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2M8 18h8" /></>,
    reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.5.9l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.5-.9l-1.8.6-1.4-2.4L7.5 15a8 8 0 0 1 0-1.8L6.1 12l1.4-2.4 1.8.6a8 8 0 0 1 1.5-.9l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.5.9l1.8-.6 1.4 2.4-1.4 1.2a8 8 0 0 1-.1 1.8Z" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.5 4.5" /></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    trend: <><path d="m3 17 6-6 4 4 8-9" /><path d="M15 6h6v6" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    warning: <><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5M12 17h.01" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    download: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" /><path d="M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  }

  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function formatAED(value: number) {
  return new Intl.NumberFormat('ar-AE', { style: 'currency', currency: 'AED', maximumFractionDigits: 0 }).format(value)
}

function Overview({ setView }: { setView: (view: ViewKey) => void }) {
  const metrics = [
    { label: 'مبيعات اليوم', value: formatAED(8420), change: '+12.8%', icon: 'bag' as const, tone: 'rose' },
    { label: 'الطلبات الجديدة', value: '24', change: '+8.2%', icon: 'orders' as const, tone: 'green' },
    { label: 'متوسط قيمة الطلب', value: formatAED(351), change: '+4.6%', icon: 'trend' as const, tone: 'sand' },
    { label: 'منتجات منخفضة', value: '03', change: 'تحتاج متابعة', icon: 'warning' as const, tone: 'amber' },
  ]

  return (
    <>
      <div className="admin-welcome">
        <div><p className="admin-eyebrow">لوحة التحكم · متجر نوفا</p><h2>أهلاً بك، محمد <span>✿</span></h2><p>إليك ملخص حركة نوفا اليوم.</p></div>
        <button className="admin-button admin-button-outline" type="button" onClick={() => setView('reports')}><Icon name="calendar" size={17} /> آخر 7 أيام</button>
      </div>
      <div className="admin-metrics">
        {metrics.map((metric) => <article className="admin-metric" key={metric.label}>
          <div className={`metric-icon ${metric.tone}`}><Icon name={metric.icon} /></div>
          <span className="metric-label">{metric.label}</span>
          <div className="metric-value">{metric.value}</div>
          <span className={`metric-change ${metric.tone === 'amber' ? 'muted' : ''}`}>{metric.tone !== 'amber' && <Icon name="trend" size={14} />}{metric.change}</span>
        </article>)}
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel sales-panel">
          <div className="panel-heading"><div><h3>نظرة على المبيعات</h3><p>مقارنة المبيعات خلال الأسبوع</p></div><strong>{formatAED(28450)}</strong></div>
          <div className="sales-chart" role="img" aria-label="مخطط مبيعات تجريبي لأيام الأسبوع">
            <div className="chart-y-labels"><span>٤٬٠٠٠</span><span>٣٬٠٠٠</span><span>٢٬٠٠٠</span><span>١٬٠٠٠</span><span>٠</span></div>
            <svg viewBox="0 0 700 230" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#b86176" stopOpacity=".22" /><stop offset="100%" stopColor="#b86176" stopOpacity="0" /></linearGradient></defs>
              <path className="chart-gridline" d="M0 25H700M0 70H700M0 115H700M0 160H700M0 205H700" />
              <path className="chart-area" d="M0 168 C48 158 54 145 100 149 S160 132 200 138 S260 90 300 104 S355 121 400 98 S460 113 500 76 S560 94 600 58 S660 73 700 35 V205 H0Z" />
              <path className="chart-line" d="M0 168 C48 158 54 145 100 149 S160 132 200 138 S260 90 300 104 S355 121 400 98 S460 113 500 76 S560 94 600 58 S660 73 700 35" />
              <circle className="chart-dot" cx="700" cy="35" r="5" />
            </svg>
            <div className="chart-x-labels"><span>السبت</span><span>الأحد</span><span>الاثنين</span><span>الثلاثاء</span><span>الأربعاء</span><span>الخميس</span><span>الجمعة</span></div>
          </div>
        </section>
        <section className="admin-panel tasks-panel">
          <div className="panel-heading"><div><h3>تحتاج انتباهك</h3><p>متابعة سريعة للمتجر</p></div><span className="task-count">3</span></div>
          <button type="button" className="task-row" onClick={() => setView('orders')}><span className="task-icon rose"><Icon name="orders" size={18} /></span><span><strong>4 طلبات جديدة</strong><small>بانتظار بدء التجهيز</small></span><Icon name="chevron" size={17} /></button>
          <button type="button" className="task-row" onClick={() => setView('inventory')}><span className="task-icon amber"><Icon name="warning" size={18} /></span><span><strong>3 منتجات منخفضة</strong><small>أحدها نفد من المخزون</small></span><Icon name="chevron" size={17} /></button>
          <button type="button" className="task-row" onClick={() => setView('accounting')}><span className="task-icon green"><Icon name="accounting" size={18} /></span><span><strong>المحاسبة غير مرتبطة</strong><small>جهّز الربط عند اختيار النظام</small></span><Icon name="chevron" size={17} /></button>
        </section>
        <section className="admin-panel recent-orders">
          <div className="panel-heading"><div><h3>أحدث الطلبات</h3><p>آخر الطلبات الواردة للمتجر</p></div><button className="admin-text-button" type="button" onClick={() => setView('orders')}>عرض الكل <Icon name="chevron" size={15} /></button></div>
          <OrderTable limit={4} />
        </section>
        <section className="admin-panel inventory-panel">
          <div className="panel-heading"><div><h3>تنبيهات المخزون</h3><p>تابع المنتجات قبل نفادها</p></div><button className="admin-text-button" type="button" onClick={() => setView('inventory')}>إدارة المخزون <Icon name="chevron" size={15} /></button></div>
          <StockList />
        </section>
      </div>
      <div className="accounting-promo">
        <div className="accounting-promo-icon"><Icon name="accounting" size={23} /></div>
        <div><strong>اربط حسابات متجرك بالمحاسبة</strong><p>جهّز مزامنة المبيعات والرسوم والمرتجعات بعد تحديد برنامج المحاسبة.</p></div>
        <button className="admin-button admin-button-dark" type="button" onClick={() => setView('accounting')}>استكشف الربط <Icon name="arrow" size={16} /></button>
      </div>
    </>
  )
}

function OrderTable({ limit }: { limit?: number }) {
  return <div className="table-scroll"><table className="admin-table"><thead><tr><th>رقم الطلب</th><th>العميل</th><th>المنتج</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>
    {orders.slice(0, limit).map((order) => <tr key={order.id}><td className="order-number">{order.id}</td><td>{order.customer}</td><td>{order.item}</td><td className="table-muted">{order.date}</td><td>{formatAED(order.total)}</td><td><span className={`order-status ${order.status === 'قيد التجهيز' ? 'preparing' : order.status === 'قيد التوصيل' ? 'shipping' : order.status === 'مدفوع' ? 'paid' : 'delivered'}`}>{order.status}</span></td></tr>)}
  </tbody></table></div>
}

function StockList() {
  return <div className="stock-list">{stock.map((item) => <div className="stock-row" key={item.sku}><span className={`stock-dot ${item.quantity === 0 ? 'out' : ''}`} /><div className="stock-name"><strong>{item.name}</strong><small>{item.sku}</small></div><div className="stock-level"><strong>{item.quantity} <small>متبقي</small></strong><span><i style={{ width: `${Math.min(100, (item.quantity / item.limit) * 100)}%` }} /></span></div><span className={`stock-state ${item.quantity === 0 ? 'out' : ''}`}>{item.state}</span></div>)}</div>
}

function DataPage({ view, setView }: { view: ViewKey; setView: (view: ViewKey) => void }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('الكل')
  const filteredOrders = useMemo(() => orders.filter((order) => {
    const matchesQuery = `${order.id} ${order.customer} ${order.item}`.toLocaleLowerCase('ar').includes(query.toLocaleLowerCase('ar'))
    return matchesQuery && (filter === 'الكل' || order.status === filter)
  }), [filter, query])
  if (view === 'orders') return <section className="admin-panel data-panel">
    <div className="data-toolbar"><div className="filter-tabs">{['الكل', 'قيد التجهيز', 'قيد التوصيل', 'تم التسليم'].map((value) => <button key={value} className={filter === value ? 'active' : ''} type="button" onClick={() => setFilter(value)}>{value}</button>)}</div><label className="table-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث برقم الطلب أو العميل" /></label></div>
    <div className="table-scroll"><table className="admin-table"><thead><tr><th>رقم الطلب</th><th>العميل</th><th>المنتج</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>{filteredOrders.map((order) => <tr key={order.id}><td className="order-number">{order.id}</td><td>{order.customer}</td><td>{order.item}</td><td className="table-muted">{order.date}</td><td>{formatAED(order.total)}</td><td><span className={`order-status ${order.status === 'قيد التجهيز' ? 'preparing' : order.status === 'قيد التوصيل' ? 'shipping' : order.status === 'مدفوع' ? 'paid' : 'delivered'}`}>{order.status}</span></td></tr>)}</tbody></table>{filteredOrders.length === 0 && <p className="empty-table">لا توجد طلبات تطابق البحث.</p>}</div>
  </section>

  if (view === 'inventory') return <div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>مستويات المخزون</h3><p>تنبيهات توضيحية فقط؛ لا يتم تحديث الكميات فعلياً.</p></div><span className="demo-pill">بيانات تجريبية</span></div><StockList /><div className="inventory-note"><Icon name="warning" size={18} /><span>سيتم تفعيل تنبيهات النقص والخصم عند إضافة قاعدة بيانات ومصدر مخزون موحّد.</span></div></div>

  if (view === 'accounting') return <div className="accounting-page">
    <section className="accounting-status-panel"><div className="accounting-icon-large"><Icon name="accounting" size={28} /></div><div className="accounting-status-copy"><span className="connection-status"><i /> غير مرتبط</span><h3>ربط المحاسبة بخطوات آمنة</h3><p>لا يوجد برنامج محاسبة محدد أو حساب تاجر متصل حالياً. هذه الشاشة تعرض مسار الربط المقترح فقط.</p></div><button className="admin-button admin-button-outline" type="button" onClick={() => setView('settings')}>إعداد التكامل <Icon name="chevron" size={16} /></button></section>
    <div className="accounting-steps">{[
      ['01', 'اختيار النظام', 'تحديد البرنامج المحاسبي وطريقة الربط المناسبة.'],
      ['02', 'مطابقة الحسابات', 'ربط المبيعات والضريبة والرسوم والتوصيل والمرتجعات ببنودها.'],
      ['03', 'اختبار المزامنة', 'مراجعة قيد تجريبي ومنع تكرار القيود قبل التشغيل.'],
    ].map(([number, heading, detail]) => <article className="accounting-step" key={number}><span>{number}</span><div><h4>{heading}</h4><p>{detail}</p></div></article>)}</div>
    <div className="secure-note"><Icon name="check" size={18} /><span>مفاتيح الربط تحفظ على الخادم فقط عند تنفيذ التكامل، ولا توضع في واجهة المتصفح أو GitHub.</span></div>
  </div>

  if (view === 'products') return <div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>كتالوج المنتجات</h3><p>معاينة للمنتجات التجريبية المعروضة في واجهة المتجر.</p></div><span className="demo-pill">بيانات تجريبية</span></div><div className="products-preview">{[['باقة ورد وردية', 'FL-RS-014', 385, 'متوفر'], ['باقة الربيع', 'FL-SP-021', 260, 'متوفر'], ['أوركيد أبيض', 'PL-OR-006', 310, 'مخزون منخفض']].map(([name, sku, price, status]) => <article className="product-preview-row" key={sku}><span className="product-swatch"><span>✿</span></span><div className="stock-name"><strong>{name}</strong><small>{sku}</small></div><strong>{formatAED(Number(price))}</strong><span className={`order-status ${status === 'متوفر' ? 'delivered' : 'preparing'}`}>{status}</span></article>)}</div></div>

  if (view === 'customers') return <div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>ملخص العملاء</h3><p>أسماء ومؤشرات تمثيلية لتصميم واجهة CRM، وليست بيانات أشخاص حقيقيين.</p></div><span className="demo-pill">بيانات تجريبية</span></div><div className="customer-metrics"><article><span>إجمالي العملاء</span><strong>1,284</strong></article><article><span>عملاء متكررون</span><strong>32%</strong></article><article><span>انضموا هذا الشهر</span><strong>86</strong></article></div><div className="customer-list">{[['ليان أحمد', '3 طلبات', 'عميل متكرر'], ['عمر خالد', 'طلبان', 'عميل نشط'], ['مريم سعيد', 'طلب واحد', 'عميل جديد']].map(([name, count, label]) => <div className="customer-row" key={name}><span className="customer-avatar">{name.charAt(0)}</span><strong>{name}</strong><span>{count}</span><span className="table-muted">{label}</span></div>)}</div></div>

  if (view === 'delivery') return <div className="admin-panel data-panel"><div className="data-panel-head"><div><h3>إدارة التوصيل</h3><p>لا يوجد مزود توصيل مربوط بعد.</p></div><span className="connection-status"><i /> غير مرتبط</span></div><div className="delivery-options">{[['توصيل اليوم نفسه', 'متاح بعد اختيار شركة التوصيل وتأكيد التغطية.'], ['توصيل اليوم التالي', 'تحدد المدن والأسعار من اتفاقية المزود.'], ['موعد يختاره العميل', 'يتطلب API يدعم الفترات والسعة المتاحة.']].map(([heading, detail]) => <article key={heading}><span className="delivery-icon"><Icon name="delivery" /></span><div><strong>{heading}</strong><p>{detail}</p></div></article>)}</div><button className="admin-button admin-button-outline" type="button" onClick={() => setView('settings')}>إعداد مزود التوصيل <Icon name="chevron" size={16} /></button></div>

  if (view === 'reports') return <div className="reports-grid">{[['إجمالي المبيعات', 'AED 28,450', '+12.8%', 'آخر 7 أيام'], ['صافي المبيعات', 'AED 24,980', '+9.4%', 'بعد الخصومات والمرتجعات'], ['متوسط الطلب', 'AED 351', '+4.6%', 'لكل طلب مكتمل'], ['الطلبات المنجزة', '68', '+11.2%', 'خلال آخر 7 أيام']].map(([heading, value, delta, caption]) => <article className="admin-panel report-card" key={heading}><span>{heading}</span><strong>{value}</strong><small><Icon name="trend" size={14} /> {delta}</small><p>{caption}</p></article>)}<p className="report-disclaimer">الأرقام تجريبية للتصميم. صافي الربح الحقيقي يحتاج تكاليف المنتجات والمصاريف والرسوم والبيانات المحاسبية المعتمدة.</p></div>

  if (view === 'settings') return <div className="settings-list">{[['بيانات المتجر', 'اسم النشاط، العملة، ومعلومات التواصل'], ['المستخدمون والصلاحيات', 'إضافة أعضاء الفريق وتحديد ما يمكنهم الوصول إليه'], ['التوصيل', 'مناطق الخدمة، الأسعار، ومواعيد التسليم'], ['التكاملات', 'المحاسبة، الدفع، والتوصيل'], ['الأمان', 'المصادقة متعددة العوامل وسجل تغييرات الإدارة']].map(([heading, detail]) => <button className="admin-panel setting-row" key={heading} type="button"><span><strong>{heading}</strong><small>{detail}</small></span><Icon name="chevron" /></button>)}</div>

  return <Overview setView={setView} />
}

function AdminDashboard() {
  const [activeView, setActiveView] = useState<ViewKey>('overview')
  const [search, setSearch] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const currentTitle = sectionTitles[activeView]

  return <div className="admin-shell" dir="rtl">
    <aside className={`admin-sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
      <a className="admin-brand" href="/" aria-label="العودة إلى متجر نوفا"><span className="admin-brand-mark">ن</span><span><strong>زهور نوفا</strong><small>لوحة إدارة المتجر</small></span></a>
      <div className="sidebar-label">القائمة الرئيسية</div>
      <nav className="admin-nav" aria-label="قائمة لوحة الإدارة">{navigation.map((item) => <button type="button" key={item.key} className={activeView === item.key ? 'active' : ''} onClick={() => { setActiveView(item.key); setMobileNavOpen(false) }}><Icon name={item.icon} size={19} /><span>{item.label}</span>{item.key === 'orders' && <small>4</small>}</button>)}</nav>
      <div className="sidebar-help"><span className="help-mark">✿</span><strong>نحن هنا لمساعدتك</strong><p>مساحة تجريبية للتعرّف على لوحة نوفا.</p><button type="button" onClick={() => setActiveView('settings')}>مركز المساعدة <Icon name="arrow" size={14} /></button></div>
      <button className="admin-profile" type="button"><span className="profile-avatar">م</span><span><strong>محمد</strong><small>مدير المتجر · تجريبي</small></span><Icon name="chevron" size={16} /></button>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar"><button className="mobile-menu-toggle" type="button" aria-label="فتح القائمة" onClick={() => setMobileNavOpen((open) => !open)}>☰</button><div className="admin-breadcrumb"><span>زهور نوفا</span><Icon name="chevron" size={14} /><strong>{currentTitle.title}</strong></div><div className="topbar-actions"><label className="admin-search"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث في لوحة الإدارة" /></label><div className="notification-wrap"><button className="notification-button" type="button" aria-label="الإشعارات" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Icon name="bell" size={19} /><i /></button>{notificationsOpen && <div className="notification-popover"><strong>الإشعارات</strong><p><Icon name="warning" size={16} /> 3 منتجات تحتاج متابعة المخزون.</p><p><Icon name="orders" size={16} /> لديك 4 طلبات جديدة.</p><small>معاينة إشعارات · بيانات تجريبية</small></div>}</div><a className="store-preview-link" href="/"><span>معاينة المتجر</span><Icon name="arrow" size={15} /></a></div></header>
      <main className="admin-content"><div className="admin-page-heading"><div><p className="admin-eyebrow">{currentTitle.description}</p><h1>{currentTitle.title}</h1></div><span className="demo-pill"><i /> بيئة تجريبية</span></div>
        {search && activeView !== 'overview' && <p className="search-hint">البحث العام: {search} · يمكنك استخدام البحث داخل الطلبات.</p>}
        {activeView === 'overview' ? <Overview setView={setActiveView} /> : <DataPage view={activeView} setView={setActiveView} />}
        <footer className="admin-footer"><span>زهور نوفا · لوحة معاينة</span><span>كل الأرقام والأسماء المعروضة تجريبية ولا تمثل سجلات فعلية.</span></footer>
      </main>
    </div>
  </div>
}

export default AdminDashboard
