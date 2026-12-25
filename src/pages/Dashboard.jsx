import { useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, CarFront, MapPin, RotateCcw, ShieldAlert, Users, Download } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../services/api'
import ChartCard from '../components/ChartCard'
import ErrorState from '../components/ErrorState'
import FilterSelect from '../components/FilterSelect'
import LoadingState from '../components/LoadingState'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'

const COLORS = ['#3b82f6', '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
const compact = (value) => new Intl.NumberFormat('en-IN', { notation: value > 9999 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(value)
const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)' }

const blankFilters = { state: 'All', city: 'All', year: 'All', road_type: 'All', severity: 'All', cause: 'All', vehicles_involved: 'All' }

export default function Dashboard({ metadata, metadataError }) {
  const [filters, setFilters] = useState(blankFilters)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(metadataError || '')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let alive = true
    api.analytics(Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== 'All')))
      .then((result) => { if (alive) { setData(result); setError('') } })
      .catch((reason) => { if (alive) setError(reason.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [filters, retry])

  const cities = useMemo(() => {
    if (!metadata) return []
    if (filters.state === 'All') return metadata.cities
    const stateCities = {
      Maharashtra: ['Mumbai', 'Pune'], Punjab: ['Chandigarh'], 'Tamil Nadu': ['Chennai'],
      Karnataka: ['Bangalore'], Delhi: ['Delhi'], Telangana: ['Hyderabad'], 'West Bengal': ['Kolkata'],
    }
    return stateCities[filters.state] || metadata.cities
  }, [metadata, filters.state])
  const setFilter = (key, value) => {
    setLoading(true)
    setFilters((current) => ({ ...current, [key]: value, ...(key === 'state' ? { city: 'All' } : {}) }))
  }
  const resetFilters = () => {
    setLoading(true)
    setFilters(blankFilters)
  }
  const exportCsv = () => {
    if (!data) return
    const lines = ['category,name,count']
    for (const category of ['states', 'cities', 'severity', 'weather', 'causes', 'vehicles']) {
      for (const item of data[category] || []) lines.push(`${category},"${item.name}",${item.count}`)
    }
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'roadsafe-analytics.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="DATA OVERVIEW" title="Accident analytics" description="Explore historical accident records and compare patterns across the dataset.">
        <button className="button-secondary" onClick={exportCsv} disabled={!data}><Download size={15} /> Export data</button>
      </PageHeader>
      {metadataError && <ErrorState message={metadataError} />}
      <div className="filter-bar">
        <FilterSelect label="State" value={filters.state} onChange={(v) => setFilter('state', v)} options={metadata?.states} allLabel="All states" />
        <FilterSelect label="City" value={filters.city} onChange={(v) => setFilter('city', v)} options={cities} allLabel="All cities" />
        <FilterSelect label="Year" value={filters.year} onChange={(v) => setFilter('year', v)} options={metadata?.years} allLabel="All years" />
        <FilterSelect label="Road type" value={filters.road_type} onChange={(v) => setFilter('road_type', v)} options={metadata?.road_types} allLabel="All road types" />
        <FilterSelect label="Severity" value={filters.severity} onChange={(v) => setFilter('severity', v)} options={metadata?.severities} allLabel="All severity" />
        <FilterSelect label="Recorded cause" value={filters.cause} onChange={(v) => setFilter('cause', v)} options={metadata?.causes} allLabel="All causes" />
        <FilterSelect label="Vehicles involved" value={filters.vehicles_involved} onChange={(v) => setFilter('vehicles_involved', v)} options={metadata?.vehicles_involved} allLabel="Any count" />
        <button className="reset-button" onClick={resetFilters}><RotateCcw size={14} /> Reset</button>
      </div>
      {loading && !data ? <LoadingState label="Loading and filtering accident records…" /> : error ? <ErrorState message={error} onRetry={() => { setLoading(true); setRetry((value) => value + 1) }} /> : data && (
        <>
          <div className="stat-grid">
            <StatCard label="Road accidents" value={compact(data.summary.accidents)} detail="Records matching filters" icon={CarFront} tone="blue" />
            <StatCard label="Fatal-classified records" value={compact(data.summary.fatal_classified)} detail="Not a separate death count" icon={AlertTriangle} tone="red" delay={.04} />
            <StatCard label="Casualties recorded" value={compact(data.summary.casualties)} detail="Dataset casualties field" icon={Users} tone="amber" delay={.08} />
            <StatCard label="Major / fatal severity" value={`${data.summary.severity_rate}%`} detail="Share of selected records" icon={ShieldAlert} tone="violet" delay={.12} />
            <StatCard label="Most represented state" value={data.summary.top_state?.name || '—'} detail={data.summary.top_state ? `${compact(data.summary.top_state.count)} records` : 'No matching data'} icon={MapPin} tone="green" delay={.16} />
            <StatCard label="Year-over-year change" value={data.summary.year_change_percent == null ? 'N/A' : `${data.summary.year_change_percent > 0 ? '+' : ''}${data.summary.year_change_percent}%`} detail={data.summary.year_change_period ? `${data.summary.year_change_period} · matched prior-year period` : 'Comparable prior-year records unavailable'} icon={Activity} tone="blue" delay={.2} />
          </div>
          {loading && <div className="inline-loading"><LoadingState label="Updating filters…" /></div>}
          <div className="dashboard-charts">
            <ChartCard title="Year-wise accident trend" subtitle="Accident records per year" className="chart-wide">
              <ResponsiveContainer width="100%" height={250}><AreaChart data={data.trends} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs><linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="year" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={compact} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2.5} fill="url(#trendArea)" />
              </AreaChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Severity distribution" subtitle="Classification labels in the dataset">
              <ResponsiveContainer width="100%" height={250}><PieChart><Pie data={data.severity} dataKey="count" nameKey="name" innerRadius={65} outerRadius={92} paddingAngle={4} stroke="none">{data.severity.map((entry) => <Cell key={entry.name} fill={entry.name === 'fatal' ? '#ef4444' : entry.name === 'major' ? '#f59e0b' : '#10b981'} />)}</Pie><Tooltip contentStyle={tooltipStyle} /><Legend formatter={(value) => <span className="chart-legend">{value}</span>} /></PieChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="State-wise comparison" subtitle="Accident records by state">
              <ResponsiveContainer width="100%" height={250}><BarChart data={data.states} margin={{ top: 8, right: 10, left: 0, bottom: 15 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 9 }} tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={compact} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" name="Accidents" fill="#3b82f6" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Recorded weather" subtitle="Conditions recorded at accident time">
              <ResponsiveContainer width="100%" height={250}><BarChart data={data.weather} layout="vertical" margin={{ left: 6, right: 15 }}><CartesianGrid stroke="var(--chart-grid)" horizontal={false} /><XAxis type="number" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={compact} /><YAxis type="category" dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={56} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" name="Records" fill="#6366f1" radius={[0, 5, 5, 0]} /></BarChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Vehicle count distribution" subtitle="Number of vehicles involved per record">
              <ResponsiveContainer width="100%" height={250}><BarChart data={data.vehicles} margin={{ left: 0, right: 12 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={(n) => `${n} vehicle${n === '1' ? '' : 's'}`} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={compact} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" name="Records" fill="#10b981" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Road type × severity" subtitle="Stacked record counts by road type">
              <ResponsiveContainer width="100%" height={250}><BarChart data={roadSeverityRows(data.road_severity)} margin={{ left: 0, right: 10 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="road" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={compact} /><Tooltip contentStyle={tooltipStyle} /><Legend formatter={(value) => <span className="chart-legend">{value}</span>} /><Bar dataKey="minor" stackId="severity" fill="#10b981" /><Bar dataKey="major" stackId="severity" fill="#f59e0b" /><Bar dataKey="fatal" stackId="severity" fill="#ef4444" /></BarChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Monthly accident volume" subtitle="Most recent 24 months in the filtered records" className="chart-wide">
              <ResponsiveContainer width="100%" height={240}><AreaChart data={data.monthly} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}><defs><linearGradient id="monthlyArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={.25} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="month" tick={{ fill: 'var(--muted)', fontSize: 9 }} interval="preserveStartEnd" tickLine={false} axisLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={compact} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} /><Area dataKey="count" type="monotone" stroke="#6366f1" strokeWidth={2} fill="url(#monthlyArea)" /></AreaChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="City concentration heatmap" subtitle="Record count by city">
              <div className="city-heatmap">{data.cities.map(({ name, count }, index) =>               <div className="heatmap-cell" key={name} style={{ '--heat': `${Math.max(12, Math.round(count / (data.cities[0]?.count || 1) * 70))}%`, '--heat-color': COLORS[index % COLORS.length] }}><span>{name}</span><strong>{compact(count)}</strong></div>)}</div>
            </ChartCard>
            <ChartCard title="Leading recorded causes" subtitle="Categories available in the dataset">
              <div className="cause-list">{data.causes.slice(0, 6).map((item, index) => <div key={item.name}><i style={{ background: COLORS[index % COLORS.length] }} /><span>{item.name}</span><b>{compact(item.count)}</b></div>)}</div>
            </ChartCard>
          </div>
          <p className="data-footnote">The dataset contains accident records only. These counts show historical descriptions, not the probability that an accident will occur.</p>
        </>
      )}
    </div>
  )
}

function roadSeverityRows(rows) {
  const result = {}
  rows.forEach(({ road, accident_severity, count }) => {
    result[road] ||= { road, minor: 0, major: 0, fatal: 0 }
    result[road][accident_severity] = count
  })
  return Object.values(result)
}
