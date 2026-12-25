import { Database, Info, ShieldAlert, ShieldCheck } from 'lucide-react'
import PageHeader from '../components/PageHeader'

export default function About({ metadata }) {
  return (
    <div className="page-wrap">
      <PageHeader eyebrow="PROJECT & METHODS" title="About RoadSafe AI" description="An educational analytics and machine-learning project designed to make its evidence and limitations visible." />
      <section className="about-lead panel"><span><Info size={20} /></span><div><h2>Purpose</h2><p>Explore historical road-accident patterns, compare transparent classification models, and illustrate how data tools can support road-safety research. The application is a demonstration—not a deployed public safety service.</p></div></section>
      <div className="about-grid">
        <section className="panel about-card"><span className="about-icon"><Database size={18} /></span><h2>Dataset</h2><p>India-focused records from {metadata?.years?.[0] || '2022'}–{metadata?.years?.at(-1) || '2025'}, containing {metadata?.states?.length ?? '—'} states and {metadata?.cities?.length ?? '—'} cities.</p><p>Fields include dates, coordinates, road type, weather, visibility, temperature, traffic density, recorded cause, severity, vehicles involved, and casualties.</p></section>
        <section className="panel about-card"><span className="about-icon"><ShieldCheck size={18} /></span><h2>Model validation</h2><p>Severity is the target: minor, major, or fatal. Logistic Regression, Random Forest, and XGBoost are evaluated on a stratified held-out split and compared with a majority-class baseline.</p><p>The supplied dataset currently does not pass the balanced-accuracy baseline check. Outputs are therefore exploratory, not reliable predictions. Score distributions are uncalibrated; SHAP feature attribution is calculated when available.</p></section>
        <section className="panel about-card"><span className="about-icon"><ShieldAlert size={18} /></span><h2>Important boundaries</h2><p>The CSV is synthetic. It has no non-accident examples, so it cannot estimate accident occurrence probability. Severity-class records are not a measured fatality total.</p><p>Vehicle type, road surface, lighting, humidity, and historical rainfall are not present and are intentionally not invented.</p></section>
      </div>
      <section className="method-table panel"><h2>Technology stack</h2><div><span>Frontend</span><b>React · Vite · JavaScript · Tailwind CSS · React Router</b></div><div><span>Visualizations & maps</span><b>Recharts · React Leaflet · OpenStreetMap</b></div><div><span>Backend & analysis</span><b>FastAPI · Pandas · NumPy · scikit-learn · XGBoost · SHAP</b></div><div><span>Exports & integrations</span><b>Axios · jsPDF · optional OpenWeather API</b></div></section>
      <div className="notice-box"><ShieldAlert size={17} /><p><strong>Not for real-world decision making.</strong> Synthetic training data and demo metrics must not be interpreted as validated safety predictions. Use official, verified datasets and domain review for any operational application.</p></div>
    </div>
  )
}
