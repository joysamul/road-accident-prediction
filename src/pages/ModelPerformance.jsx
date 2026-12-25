import { useEffect, useState } from 'react'
import { BrainCircuit, Database, Gauge, RefreshCw, Scale, ShieldCheck } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../services/api'
import ChartCard from '../components/ChartCard'
import ErrorState from '../components/ErrorState'
import LoadingState from '../components/LoadingState'
import PageHeader from '../components/PageHeader'

const metricTooltip = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)' }

export default function ModelPerformance() {
  const [performance, setPerformance] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let alive = true
    api.modelPerformance()
      .then((result) => { if (alive) { setPerformance(result); setError('') } })
      .catch((reason) => { if (alive) setError(reason.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [retry])

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="MODEL TRANSPARENCY" title="Model performance" description="Model comparison and metrics are computed on a stratified held-out test set, not hard-coded." />
      {loading && <LoadingState label="Training and evaluating models on the dataset…" />}
      {error && <ErrorState message={`${error} Start the FastAPI backend with npm run backend, then retry.`} onRetry={() => { setLoading(true); setRetry((value) => value + 1) }} />}
      {performance && <>
        <div className="model-summary">
          <div className="model-selected"><span className="model-selected-icon"><BrainCircuit size={19} /></span><div><small>HIGHEST CANDIDATE MACRO F1</small><h2>{performance.selected_model}</h2><span>Selected by macro-averaged F1 on the comparison split</span></div><b>{(performance.selected_metrics.f1 * 100).toFixed(1)}<small>% F1</small></b></div>
          <div className="model-run-meta"><span><Database size={15} /> {performance.dataset_records.toLocaleString()} records</span><span><Scale size={15} /> {performance.split}</span><span><ShieldCheck size={15} /> Target: {performance.target}</span></div>
        </div>
        {performance.validation && <div className="notice-box"><ShieldCheck size={17} /><p><strong>{performance.validation.beats_majority_baseline ? 'Baseline check passed.' : 'Baseline check failed.'}</strong> {performance.validation.message} Balanced accuracy: {(performance.validation.balanced_accuracy * 100).toFixed(1)}% vs {(performance.validation.baseline_balanced_accuracy * 100).toFixed(1)}% for the majority-class baseline.</p></div>}
        <div className="metric-cards">{[['Accuracy', 'accuracy', Gauge], ['Precision · macro', 'precision', ShieldCheck], ['Recall · macro', 'recall', RefreshCw], ['F1 score · macro', 'f1', BrainCircuit]].map(([label, key, Icon]) => <article className="metric-card" key={key}><span><Icon size={16} /></span><small>{label}</small><strong>{(performance.selected_metrics[key] * 100).toFixed(1)}%</strong></article>)}</div>
        <div className="model-chart-grid">
          <ChartCard title="Model comparison" subtitle="Holdout models and majority-class baseline">
            <ResponsiveContainer width="100%" height={300}><BarChart data={performance.models} margin={{ top: 12, right: 18, left: 0, bottom: 10 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} interval={0} /><YAxis domain={[0, 1]} tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={(v) => `${Math.round(v * 100)}%`} axisLine={false} tickLine={false} /><Tooltip contentStyle={metricTooltip} formatter={(value) => `${(Number(value) * 100).toFixed(1)}%`} /><Bar dataKey="accuracy" name="Accuracy" fill="#3b82f6" radius={[4, 4, 0, 0]} /><Bar dataKey="f1" name="Macro F1" fill="#6366f1" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Confusion matrix" subtitle={`Rows: actual · columns: predicted · ${performance.labels.join(', ')}`}>
            <ConfusionMatrix matrix={performance.confusion_matrix} labels={performance.labels} />
          </ChartCard>
          <ChartCard title="Feature importance" subtitle={performance.selected_model + ' model; grouped by source input'}>
            {performance.feature_importance?.length ? <div className="importance-list">{performance.feature_importance.slice(0, 10).map((item) => <div key={item.feature}><span>{item.feature.replaceAll('_', ' ')}</span><div><i style={{ width: `${item.importance / performance.feature_importance[0].importance * 100}%` }} /></div><b>{item.importance.toFixed(3)}</b></div>)}</div> : <p className="muted-copy">Feature importance is unavailable for the selected estimator.</p>}
          </ChartCard>
          <ChartCard title="Class-level test results" subtitle="Precision, recall, and F1 for each severity class">
            <div className="class-metrics"><div className="class-metrics-head"><span>Class</span><span>Precision</span><span>Recall</span><span>F1</span></div>{performance.labels.map((label) => <div key={label}><strong>{label}</strong><span>{(performance.classification_report[label].precision * 100).toFixed(1)}%</span><span>{(performance.classification_report[label].recall * 100).toFixed(1)}%</span><span>{(performance.classification_report[label]['f1-score'] * 100).toFixed(1)}%</span></div>)}</div>
          </ChartCard>
        </div>
        <div className="notice-box"><ShieldCheck size={17} /><p><strong>Evaluation notes:</strong> {performance.train_records.toLocaleString()} train / {performance.test_records.toLocaleString()} test records. {performance.evaluated_model}; prediction scores are uncalibrated and are not confidence estimates. Scores describe this synthetic dataset only and are not evidence of performance on real road incidents.</p></div>
      </>}
    </div>
  )
}

function ConfusionMatrix({ matrix, labels }) {
  const max = Math.max(...matrix.flat(), 1)
  return <div className="confusion-wrap"><div className="confusion-y">ACTUAL</div><div className="confusion-content"><div className="confusion-predicted">PREDICTED</div><div className="confusion-grid" style={{ '--columns': labels.length }}><span className="matrix-corner" />{labels.map((label) => <b className="matrix-label" key={`top-${label}`}>{label}</b>)}{matrix.flatMap((row, rowIndex) => [<b className="matrix-label" key={`side-${labels[rowIndex]}`}>{labels[rowIndex]}</b>, ...row.map((value, columnIndex) => <span className="matrix-cell" key={`${rowIndex}-${columnIndex}`} style={{ '--cell-opacity': .08 + value / max * .78, backgroundColor: rowIndex === columnIndex ? `rgba(16, 185, 129, ${.08 + value / max * .78})` : `rgba(239, 68, 68, ${.08 + value / max * .6})` }}><strong>{value.toLocaleString()}</strong></span>)])}</div></div></div>
}
