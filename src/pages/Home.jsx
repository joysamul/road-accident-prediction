import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowRight, BarChart3, CloudSun, MapPinned, ShieldCheck, Sparkles, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { api } from '../services/api'
import PageHeader from '../components/PageHeader'

const featureCards = [
  { icon: BarChart3, number: '01', title: 'Understand the patterns', text: 'Explore severity, road types, recorded causes, weather, and year-on-year changes in the dataset.' },
  { icon: Target, number: '02', title: 'Estimate severity', text: 'A machine-learning classifier estimates recorded accident severity from supported conditions.' },
  { icon: MapPinned, number: '03', title: 'Find concentrations', text: 'Explore coordinate clusters generated from the supplied accident records on an interactive map.' },
  { icon: CloudSun, number: '04', title: 'Study weather context', text: 'Compare the weather categories observed in the historical records; current conditions are optional.' },
]

export default function Home({ metadata, metadataError }) {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.analytics().then((data) => setSummary(data.summary)).catch((reason) => setError(reason.message))
  }, [])

  return (
    <div className="home-page page-wrap">
      <motion.section className="hero-section" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
        <div className="hero-copy">
          <span className="hero-kicker"><Sparkles size={14} /> INDIA ROAD SAFETY INTELLIGENCE</span>
          <h1>Smarter roads.<br /><span>Safer journeys.</span></h1>
          <p>Transforming India's road accident data into actionable insights through machine learning and careful analysis.</p>
          <div className="hero-actions">
            <Link className="button-primary" to="/dashboard">Explore dashboard <ArrowRight size={16} /></Link>
            <Link className="button-ghost" to="/prediction">Predict severity <ArrowDownRight size={16} /></Link>
          </div>
          <div className="hero-note"><ShieldCheck size={15} /> Grounded in the included dataset. Clear about its limits.</div>
        </div>
        <div className="hero-art" aria-label="Illustration of a road through a landscape">
          <div className="hero-glow" />
          <div className="hero-horizon"><i /><i /><i /></div>
          <svg viewBox="0 0 700 440" role="img" aria-hidden="true">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#0f2852" /><stop offset="1" stopColor="#19375c" /></linearGradient>
              <linearGradient id="highway" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#253850" /><stop offset="1" stopColor="#0c1423" /></linearGradient>
              <linearGradient id="roadlight" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#4ca5ff" stopOpacity="0" /><stop offset=".5" stopColor="#65b5ff" stopOpacity=".8" /><stop offset="1" stopColor="#4ca5ff" stopOpacity="0" /></linearGradient>
            </defs>
            <path fill="url(#sky)" d="M0 0h700v440H0z" />
            <circle cx="520" cy="88" r="38" fill="#6aa5ff" opacity=".11" />
            <path fill="#162c46" d="M0 206 97 138l75 54 81-104 94 126 85-84 90 89 82-77 96 72v226H0z" />
            <path fill="#11233a" d="m0 263 95-72 72 62 93-89 83 84 79-70 94 79 89-63 95 91v155H0z" />
            <path fill="#0e1a2b" d="M0 304q125-63 248 0t225 0 227 0v136H0z" />
            <path fill="url(#highway)" d="M284 220h132l172 220H112z" />
            <path d="m340 228-12 39h44l-12-39m-25 67-18 48h85l-18-48m-37 80-24 65h149l-24-65" fill="#8bbdff" opacity=".75" />
            <path d="M350 230 210 440h6l140-201L496 440h6z" fill="url(#roadlight)" opacity=".6" />
            <path d="M0 280h700" stroke="#4776ad" strokeOpacity=".25" />
            <g fill="#76b5ff" opacity=".75"><circle cx="124" cy="236" r="2"/><circle cx="559" cy="229" r="2"/><circle cx="606" cy="172" r="1.5"/><circle cx="180" cy="150" r="1.5"/></g>
          </svg>
          <div className="hero-map-caption"><span><i /> LIVE DATA VIEW</span><b>{metadata?.states?.length ?? '—'} states · {metadata?.cities?.length ?? '—'} cities</b></div>
        </div>
      </motion.section>

      <section className="home-metrics" aria-label="Dataset overview">
        <Metric label="Accident records" value={summary ? summary.accidents.toLocaleString() : '—'} note="Included dataset" />
        <Metric label="States & UTs" value={metadata?.states?.length ?? '—'} note="Represented in records" />
        <Metric label="Recorded years" value={metadata?.years?.length ?? '—'} note={metadata?.years?.length ? `${metadata.years[0]} – ${metadata.years[metadata.years.length - 1]}` : 'Dataset period'} />
        <Metric label="Coordinate coverage" value={metadata ? 'Available' : '—'} note="Point records included" />
      </section>

      <PageHeader eyebrow="WHAT YOU CAN EXPLORE" title="A clearer view of road safety" description="One workspace for historical analysis, transparent model evaluation, and geographic patterns." />
      <section className="feature-grid">
        {featureCards.map(({ icon: Icon, number, title, text }, index) => (
          <motion.article className="feature-card" key={number} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * .07 }}>
            <span className="feature-icon"><Icon size={19} /></span><small>{number} / 04</small><h3>{title}</h3><p>{text}</p>
          </motion.article>
        ))}
      </section>
      <section className="home-disclaimer">
        <div><ShieldCheck size={19} /><strong>Research prototype—not a live safety system</strong></div>
        <p>{error || metadataError ? `Dataset API unavailable: ${error || metadataError}` : 'The included 20,000-row dataset is synthetic. Severity predictions are demonstrations, not real-world accident probabilities or safety guarantees.'}</p>
        <Link to="/about">Read the methodology <ArrowRight size={14} /></Link>
      </section>
    </div>
  )
}

function Metric({ label, value, note }) {
  return <div className="home-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}
