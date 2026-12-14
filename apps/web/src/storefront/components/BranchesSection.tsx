import { businessBranches } from '../content'

export function BranchesSection() {
  return (
    <section className="branches-section" id="branches">
      <div className="section-heading reveal">
        <div>
          <p className="eyebrow"><span /> قسمان لنشاط الشركة</p>
          <h2>فرعا نوفا</h2>
        </div>
      </div>
      <p className="branch-disclaimer">
        المقصود هنا فرعا النشاط المذكوران في وصف المشروع، وليس عناوين فروع جغرافية.
        بيانات المتجر والأعمال ما زالت تجريبية.
      </p>
      <div className="branch-grid">
        {businessBranches.map((branch) => (
          <article className="branch-card" key={branch.name}>
            <div className={`branch-visual branch-visual-${branch.number}`} aria-hidden="true">
              <span>{branch.number}</span>
            </div>
            <div className="branch-info">
              <h3>{branch.name}</h3>
              <p>{branch.detail}</p>
              <a href={branch.href}>{branch.action} <span aria-hidden="true">←</span></a>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
