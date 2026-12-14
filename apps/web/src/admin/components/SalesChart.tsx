import type { DailySalesPoint } from '@nova/shared'
import { formatCents, formatPercent } from '../lib/format'

export function SalesChart({ points }: { points: DailySalesPoint[] }) {
  const values = points.map((point) => point.sales_cents / 100)
  const max = Math.max(100, ...values)
  const width = 620
  const height = 150
  const left = 8
  const top = 8
  const step = points.length > 1 ? (width - left * 2) / (points.length - 1) : 0
  const coordinates = values.map((value, index) => ({
    x: left + step * index,
    y: top + height - (value / max) * (height - top),
  }))
  const line = coordinates.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  const area = coordinates.length
    ? `${line} L ${coordinates[coordinates.length - 1].x} ${height + top} L ${coordinates[0].x} ${height + top} Z`
    : ''

  return (
    <div className="sales-chart" aria-label="مخطط مبيعات آخر 7 أيام">
      <div className="chart-y-labels">
        <span>{Math.round(max)} د.إ</span>
        <span>{Math.round(max / 2)} د.إ</span>
        <span>0</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height + top * 2}`} preserveAspectRatio="none" role="img">
        <defs>
          <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ad6a7d" stopOpacity=".22" />
            <stop offset="100%" stopColor="#ad6a7d" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[36, 84, 132].map((y) => (
          <line className="chart-gridline" key={y} x1="0" x2={width} y1={y} y2={y} />
        ))}
        {area && <path className="chart-area" d={area} />}
        {line && <path className="chart-line" d={line} />}
        {coordinates.map((point, index) => (
          <g key={`${points[index]?.label}-${index}`}>
            <circle className="chart-dot" cx={point.x} cy={point.y} r="4" />
            <title>
              {points[index]?.label}: {formatCents(points[index]?.sales_cents ?? 0)} ·
              {' '}{formatPercent(points[index]?.share_percent ?? 0)} من الإجمالي ·
              {' '}{points[index]?.orders_count} طلبات
            </title>
          </g>
        ))}
      </svg>
      <div className="chart-x-labels">
        {points.map((point, index) => <span key={`${point.label}-${index}`}>{point.label}</span>)}
      </div>
    </div>
  )
}
