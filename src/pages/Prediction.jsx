import { useMemo, useState } from 'react'
import { ArrowRight, BadgeCheck, BrainCircuit, CircleHelp, Lightbulb, ShieldAlert, Sparkles } from 'lucide-react'
import { api } from '../services/api'
import ErrorState from '../components/ErrorState'
import LoadingState from '../components/LoadingState'
import PageHeader from '../components/PageHeader'

const defaults = {
  state: '', city: '', road_type: '', weather: '', visibility: '',
  traffic_density: '', hour: '18', lanes: '', traffic_signal: '1',
  temperature: '', cause: '', vehicles_involved: '1', casualties: '0', festival: 'None',
}

export default function Prediction({ metadata }) {
  const [form, setForm] = useState(defaults)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const cities = useMemo(() => {
    if (!metadata) return []
    const stateCities = {
      Maharashtra: ['Mumbai', 'Pune'], Punjab: ['Chandigarh'], 'Tamil Nadu': ['Chennai'],
      Karnataka: ['Bangalore'], Delhi: ['Delhi'], Telangana: ['Hyderabad'], 'West Bengal': ['Kolkata'],
    }
    return stateCities[form.state] || metadata.cities
  }, [metadata, form.state])
  const values = {
    ...form,
    state: form.state || metadata?.states?.[0] || '',
    city: form.city || cities?.[0] || '',
    road_type: form.road_type || metadata?.road_types?.[0] || '',
    weather: form.weather || metadata?.weather?.[0] || '',
    visibility: form.visibility || metadata?.visibility?.[0] || '',
    traffic_density: form.traffic_density || metadata?.traffic_density?.[0] || '',
    lanes: form.lanes || String(metadata?.lanes?.[0] || 1),
    temperature: form.temperature || String(metadata?.temperature?.default ?? 25),
    cause: form.cause || metadata?.causes?.[0] || '',
    vehicles_involved: form.vehicles_involved || String(metadata?.vehicles_involved?.[0] || 1),
    casualties: form.casualties || String(metadata?.casualties?.[0] ?? 0),
  }
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    const hour = Number(form.hour)
    const payload = {
      ...values,
      hour,
      lanes: Number(values.lanes),
      traffic_signal: Number(values.traffic_signal),
      temperature: Number(values.temperature),
      vehicles_involved: Number(values.vehicles_involved),
      casualties: Number(values.casualties),
      is_peak_hour: Number((hour >= 7 && hour <= 10) || (hour >= 16 && hour <= 20)),
    }
    try {
      setResult(await api.predict(payload))
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="MACHINE LEARNING" title="Accident severity prediction" description="Classify the recorded severity of an accident using its observed conditions and casualty details." />
      <div className="prediction-layout">
        <form className="panel prediction-form" onSubmit={submit}>
          <div className="panel-title"><div><span className="section-icon"><BrainCircuit size={18} /></span><div><h2>Scenario details</h2><p>All inputs correspond to dataset fields.</p></div></div><span className="model-tag">EXPERIMENTAL MODEL</span></div>
          {!metadata ? <LoadingState label="Loading supported input values…" /> : (
            <>
              <div className="prediction-fields">
                <Field label="State" value={values.state} onChange={(v) => setForm((old) => ({ ...old, state: v, city: '' }))} options={metadata.states} required />
                <Field label="City" value={values.city} onChange={(v) => update('city', v)} options={cities} required />
                <Field label="Road type" value={values.road_type} onChange={(v) => update('road_type', v)} options={metadata.road_types} required />
                <Field label="Weather" value={values.weather} onChange={(v) => update('weather', v)} options={metadata.weather} required />
                <Field label="Visibility" value={values.visibility} onChange={(v) => update('visibility', v)} options={metadata.visibility} required />
                <Field label="Traffic density" value={values.traffic_density} onChange={(v) => update('traffic_density', v)} options={metadata.traffic_density} required />
                <Field label="Recorded cause category" value={values.cause} onChange={(v) => update('cause', v)} options={metadata.causes} required />
                <label className="input-field"><span>Time of day</span><input type="time" value={`${String(form.hour).padStart(2, '0')}:00`} onChange={(e) => update('hour', e.target.value.slice(0, 2))} required /></label>
                <Field label="Number of lanes" value={values.lanes} onChange={(v) => update('lanes', v)} options={metadata.lanes} required />
                <Field label="Traffic signal present" value={form.traffic_signal} onChange={(v) => update('traffic_signal', v)} options={[{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]} required />
                <label className="input-field"><span>Temperature (°C)</span><input type="number" min={metadata.temperature?.min} max={metadata.temperature?.max} step="0.1" value={values.temperature} onChange={(e) => update('temperature', e.target.value)} required /></label>
                <Field label="Vehicles involved" value={values.vehicles_involved} onChange={(v) => update('vehicles_involved', v)} options={metadata.vehicles_involved} required />
                <Field label="Casualties recorded" value={values.casualties} onChange={(v) => update('casualties', v)} options={metadata.casualties} required />
                <Field label="Festival" value={form.festival} onChange={(v) => update('festival', v)} options={metadata.festival} />
              </div>
              <button className="button-primary predict-submit" type="submit" disabled={busy || !values.state || !values.city}>
                {busy ? <><span className="button-spinner" /> Evaluating model…</> : <>Estimate severity <ArrowRight size={16} /></>}
              </button>
            </>
          )}
          {error && <ErrorState message={error} />}
        </form>
        <PredictionResult result={result} busy={busy} />
      </div>
      <div className="notice-box"><CircleHelp size={17} /><p><strong>Interpret with care.</strong> This model classifies recorded accidents using observed casualty counts. Because casualties are known after an accident, it cannot predict in advance whether a crash will happen or how severe a future crash will be. The supplied dataset is synthetic; do not use this estimate for real-world safety decisions.</p></div>
    </div>
  )
}

function Field({ label, value, onChange, options = [], required = false }) {
  return <label className="input-field"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} required={required}><option value="" disabled>Select…</option>{options.map((option) => {
    const key = typeof option === 'object' ? option.value : option
    const text = typeof option === 'object' ? option.label : String(option)
    return <option key={key} value={key}>{text}</option>
  })}</select></label>
}

function PredictionResult({ result, busy }) {
  if (busy) return <section className="panel prediction-result result-pending"><LoadingState label="Model is evaluating the scenario…" /><small>The first request trains and evaluates the models on the held-out dataset.</small></section>
  if (!result) return   <section className="panel prediction-result result-empty"><span className="result-empty-icon"><Sparkles size={23} /></span><h2>Your estimate will appear here</h2><p>Enter the recorded accident conditions and casualty count to classify its severity.</p><div className="result-empty-foot"><BadgeCheck size={15} /> Dataset-trained estimate with transparent model attribution</div></section>
  const severity = result.severity.toLowerCase()
  const labels = { minor: 'Minor', major: 'Serious (major)', fatal: 'Fatal' }
  const validation = result.validation
  return (
    <section className="panel prediction-result result-filled">
      <div className="result-heading"><div><span className="eyebrow">MODEL OUTPUT</span><h2>{validation && !validation.beats_majority_baseline ? 'Exploratory class output' : 'Predicted severity'}</h2></div><span className={`severity-badge ${severity}`}><i />{labels[severity] || result.severity}</span></div>
      {validation && !validation.beats_majority_baseline && <div className="notice-box prediction-warning"><CircleHelp size={17} /><p><strong>Not reliable on this dataset.</strong> {validation.message} Do not use this output to guide real-world decisions.</p></div>}
      <div className="probability-list uncalibrated-scores"><h3>Uncalibrated model scores <span>Not calibrated probabilities</span></h3>{Object.entries(result.probabilities).map(([name, value]) => <div key={name}><span>{labels[name] || name}</span><div><i style={{ width: `${value * 100}%` }} className={name} /></div><b>{Math.round(value * 100)}%</b></div>)}</div>
      <div className="explanation-block"><div className="explanation-title"><Lightbulb size={16} /><h3>Contributing features</h3><span>{result.explanation?.available ? 'SHAP' : 'Unavailable'}</span></div>
        {result.explanation?.available ? result.explanation.contributions.map(({ feature, impact }) => <div className="contribution" key={feature}><span>{feature.replaceAll('_', ' ')}</span><div><i className={impact >= 0 ? 'impact-positive' : 'impact-negative'} style={{ width: `${Math.min(100, Math.abs(impact) * 450)}%` }} /></div><b>{impact >= 0 ? '+' : ''}{impact.toFixed(3)}</b></div>) : <p className="muted-copy">SHAP output is unavailable in this backend environment. No feature attribution is fabricated.</p>}
      </div>
      <div className="recommendation-box"><ShieldAlert size={18} /><div><b>General safety reminder</b><p>Follow posted speed limits, adjust driving to visibility and weather, and use a seat belt or helmet.</p></div></div>
      <p className="model-caption">Model: {result.model}. Scores are not calibrated confidence estimates. {result.limitations}</p>
    </section>
  )
}
