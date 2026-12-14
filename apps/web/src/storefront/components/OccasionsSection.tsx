import { occasions } from '../content'

export function OccasionsSection({ onSelect }: { onSelect: (occasion: string) => void }) {
  return (
    <section className="occasion-section" aria-labelledby="occasion-title">
      <div className="occasion-heading reveal">
        <p className="eyebrow"><span /> اختَر المناسبة</p>
        <h2 id="occasion-title">اختر مناسبة الهدية</h2>
        <p>اختر المناسبة، وستظهر تلقائياً في نموذج الاستفسار.</p>
      </div>
      <div className="occasion-grid">
        {occasions.map((occasion, index) => (
          <button
            type="button"
            className="occasion-card reveal"
            key={occasion}
            onClick={() => onSelect(occasion)}
          >
            <span>0{index + 1}</span>
            <strong>{occasion}</strong>
            <b aria-hidden="true">↖</b>
          </button>
        ))}
      </div>
    </section>
  )
}
