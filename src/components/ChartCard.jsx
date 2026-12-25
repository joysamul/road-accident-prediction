export default function ChartCard({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`chart-card ${className}`}>
      <header className="chart-card-head">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        {action}
      </header>
      <div className="chart-card-body">{children}</div>
    </section>
  )
}
