import { useState } from 'react'
import { jsPDF } from 'jspdf'
import { Download, FileBarChart, FileText, MapPin, ShieldCheck } from 'lucide-react'
import { api } from '../services/api'
import ErrorState from '../components/ErrorState'
import FilterSelect from '../components/FilterSelect'
import PageHeader from '../components/PageHeader'

const citiesByState = {
  Maharashtra: ['Mumbai', 'Pune'], Punjab: ['Chandigarh'], 'Tamil Nadu': ['Chennai'],
  Karnataka: ['Bangalore'], Delhi: ['Delhi'], Telangana: ['Hyderabad'], 'West Bengal': ['Kolkata'],
}

export default function Reports({ metadata }) {
  const [filters, setFilters] = useState({ state: 'All', city: 'All', year: 'All' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cities = filters.state === 'All' ? metadata?.cities : citiesByState[filters.state]

  const generate = async () => {
    setBusy(true)
    setError('')
    try {
      const report = await api.analytics(Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== 'All')))
      createPdf(report, filters)
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="EXPORT & SHARE" title="Analysis reports" description="Build a downloadable PDF from the current dataset and location/time selection.">
        <button className="button-primary" onClick={generate} disabled={busy}>{busy ? 'Preparing report…' : <><Download size={15} /> Generate PDF</>}</button>
      </PageHeader>
      <section className="report-builder panel">
        <div className="report-builder-intro"><span className="report-builder-icon"><FileBarChart size={20} /></span><div><h2>Configure your report</h2><p>Every statistic is calculated from the selected historical records.</p></div></div>
        <div className="report-filters"><FilterSelect label="State" value={filters.state} onChange={(state) => setFilters((v) => ({ ...v, state, city: 'All' }))} options={metadata?.states} allLabel="All India" /><FilterSelect label="City" value={filters.city} onChange={(city) => setFilters((v) => ({ ...v, city }))} options={cities} allLabel="All cities" /><FilterSelect label="Year" value={filters.year} onChange={(year) => setFilters((v) => ({ ...v, year }))} options={metadata?.years} allLabel="All years" /></div>
        <div className="report-includes"><h3>PDF includes</h3><div><span><FileText size={15} /> Selected location and period</span><span><FileBarChart size={15} /> Accidents, severity and casualties</span><span><MapPin size={15} /> Historical trend & leading causes</span><span><ShieldCheck size={15} /> Safety guidance and data limitations</span></div></div>
        {error && <ErrorState message={error} />}
        <button className="button-primary report-generate-mobile" onClick={generate} disabled={busy}>{busy ? 'Preparing report…' : <><Download size={15} /> Generate PDF report</>}</button>
      </section>
      <div className="notice-box"><ShieldCheck size={17} /><p>Report findings describe recorded data only. This dataset does not contain a distinct fatality count, vehicle type, lighting, or road-surface information; unavailable values are not estimated.</p></div>
    </div>
  )
}

function createPdf(report, filters) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const margin = 18
  const title = 'RoadSafe AI | Accident Analysis'
  const scope = [filters.city !== 'All' ? filters.city : null, filters.state !== 'All' ? filters.state : 'India', filters.year !== 'All' ? filters.year : 'All recorded years'].filter(Boolean).join(' · ')
  pdf.setFillColor(15, 23, 42)
  pdf.rect(0, 0, pageWidth, 48, 'F')
  pdf.setTextColor(248, 250, 252)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(18)
  pdf.text(title, margin, 22)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.setTextColor(203, 213, 225)
  pdf.text(scope, margin, 32)
  pdf.text(`Generated ${new Date().toLocaleDateString()}`, margin, 40)

  let y = 62
  const summary = report.summary
  pdf.setTextColor(15, 23, 42)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(13)
  pdf.text('Selected data overview', margin, y)
  y += 10
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  const stats = [
    ['Accident records', summary.accidents.toLocaleString()],
    ['Fatal-classified records', summary.fatal_classified.toLocaleString()],
    ['Casualties recorded', summary.casualties.toLocaleString()],
    ['Major/fatal severity share', `${summary.severity_rate}%`],
    ['Most represented state', summary.top_state?.name || 'No records'],
    [`Year-over-year change${summary.year_change_period ? ` (${summary.year_change_period})` : ''}`, summary.year_change_percent == null ? 'Not available' : `${summary.year_change_percent}%`],
  ]
  stats.forEach(([label, value]) => {
    pdf.setTextColor(71, 85, 105)
    pdf.text(label, margin, y)
    pdf.setTextColor(15, 23, 42)
    pdf.setFont('helvetica', 'bold')
    pdf.text(value, pageWidth - margin, y, { align: 'right' })
    pdf.setFont('helvetica', 'normal')
    y += 8
  })
  y += 7
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(13)
  pdf.text('Historical accident trend', margin, y)
  y += 8
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  report.trends.forEach(({ year, count }) => {
    pdf.setTextColor(71, 85, 105)
    pdf.text(String(year), margin, y)
    pdf.setFillColor(59, 130, 246)
    const width = Math.min(100, count / Math.max(...report.trends.map((r) => r.count), 1) * 100)
    pdf.roundedRect(margin + 20, y - 3, width, 4, 1, 1, 'F')
    pdf.setTextColor(15, 23, 42)
    pdf.text(count.toLocaleString(), margin + 125, y)
    y += 8
  })
  y += 8
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(13)
  pdf.text('Leading recorded causes', margin, y)
  y += 8
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  report.causes.slice(0, 6).forEach(({ name, count }) => {
    pdf.setTextColor(71, 85, 105)
    pdf.text(name, margin, y)
    pdf.setTextColor(15, 23, 42)
    pdf.text(count.toLocaleString(), pageWidth - margin, y, { align: 'right' })
    y += 7
  })
  y += 5
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(11)
  pdf.text('Road safety reminders', margin, y)
  y += 7
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.setTextColor(71, 85, 105)
  const reminders = pdf.splitTextToSize('Follow posted speed limits, adapt to weather and visibility, avoid impaired or distracted driving, and use appropriate safety restraints.', pageWidth - margin * 2)
  pdf.text(reminders, margin, y)
  y += reminders.length * 5 + 5
  pdf.setFont('helvetica', 'bold')
  pdf.setTextColor(15, 23, 42)
  pdf.text('Source & limitations', margin, y)
  y += 6
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.setTextColor(71, 85, 105)
  const caveat = pdf.splitTextToSize('Source: data/raw/indian_roads_dataset.csv (20,000 synthetic records). Descriptive statistics only; records are not official observations. Fatal-classified records are not a separately measured death count. This report is not a prediction of accident probability and must not guide real-world safety decisions.', pageWidth - margin * 2)
  pdf.text(caveat, margin, y)
  pdf.save('roadsafe-accident-analysis.pdf')
}
