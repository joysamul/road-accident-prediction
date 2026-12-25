import { useEffect, useRef, useState } from 'react'
import { CloudFog, CloudRain, CloudSun, Droplets, Eye, MapPin, Thermometer } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../services/api'
import ChartCard from '../components/ChartCard'
import ErrorState from '../components/ErrorState'
import FilterSelect from '../components/FilterSelect'
import LoadingState from '../components/LoadingState'
import PageHeader from '../components/PageHeader'

const colors = ['#3b82f6', '#f59e0b', '#10b981', '#ef4444']
const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)' }

export default function Weather({ metadata }) {
  const [city, setCity] = useState('All')
  const [state, setState] = useState('All')
  const [historyResponse, setHistoryResponse] = useState(null)
  const [historyRetry, setHistoryRetry] = useState(0)
  const [current, setCurrent] = useState(null)
  const [currentError, setCurrentError] = useState('')
  const [currentBusy, setCurrentBusy] = useState(false)
  const currentRequestId = useRef(0)
  const historyKey = JSON.stringify([state, city, historyRetry])

  useEffect(() => {
    let alive = true
    const key = JSON.stringify([state, city, historyRetry])
    api.weatherHistory({ ...(city !== 'All' ? { city } : {}), ...(state !== 'All' ? { state } : {}) })
      .then((result) => { if (alive) setHistoryResponse({ key, data: result, error: '' }) })
      .catch((reason) => { if (alive) setHistoryResponse({ key, data: null, error: reason.message }) })
    return () => { alive = false }
  }, [city, state, historyRetry])

  const history = historyResponse?.key === historyKey ? historyResponse.data : null
  const historyError = historyResponse?.key === historyKey ? historyResponse.error : ''
  const cities = state === 'All' ? metadata?.cities : citiesByState[state]
  const resetCurrent = () => {
    currentRequestId.current += 1
    setCurrent(null)
    setCurrentError('')
    setCurrentBusy(false)
  }
  const getCurrent = async () => {
    if (city === 'All') { setCurrentError('Choose a city to request current weather.'); return }
    const requestId = ++currentRequestId.current
    setCurrentBusy(true)
    setCurrentError('')
    setCurrent(null)
    try {
      const result = await api.currentWeather(city)
      if (requestId === currentRequestId.current) setCurrent(result)
    } catch (reason) {
      if (requestId === currentRequestId.current) setCurrentError(reason.message)
    } finally {
      if (requestId === currentRequestId.current) setCurrentBusy(false)
    }
  }

  const trendRows = (history?.trends || []).reduce((acc, row) => {
    const key = String(row.year)
    const existing = acc.find((item) => item.year === key) || { year: key }
    existing[row.weather] = row.count
    if (!acc.includes(existing)) acc.push(existing)
    return acc
  }, [])
  const conditions = history?.conditions || []
  const maxAccidents = Math.max(...conditions.map((row) => row.accidents), 1)

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="WEATHER & ROAD CONTEXT" title="Weather accident analysis" description="Analyze weather information recorded alongside historical accident records.">
        <button className="button-secondary" onClick={getCurrent} disabled={currentBusy || city === 'All'}><CloudSun size={15} />{currentBusy ? 'Loading…' : 'Get current weather'}</button>
      </PageHeader>
      <div className="weather-controls"><FilterSelect label="State" value={state} onChange={(v) => { setState(v); setCity('All'); resetCurrent() }} options={metadata?.states} allLabel="All states" /><FilterSelect label="City" value={city} onChange={(v) => { setCity(v); resetCurrent() }} options={cities} allLabel="All cities" /></div>
      {historyError && <ErrorState message={historyError} onRetry={() => setHistoryRetry((value) => value + 1)} />}
      {currentError && <div className="notice-box weather-notice"><CloudSun size={17} /><p>{currentError} Historical weather analysis continues to work without a current-weather API key.</p></div>}
      {current && <section className="current-weather panel"><div className="current-weather-title"><span className="weather-symbol"><CloudSun size={22} /></span><div><span>CURRENT CONDITIONS · {current.city}</span><h2>{current.condition}</h2></div></div><WeatherValue icon={Thermometer} label="Temperature" value={`${current.temperature}°C`} /><WeatherValue icon={Droplets} label="Humidity" value={`${current.humidity}%`} /><WeatherValue icon={Eye} label="Visibility" value={current.visibility == null ? 'N/A' : `${(current.visibility / 1000).toFixed(1)} km`} /><WeatherValue icon={CloudRain} label="Rainfall (1h)" value={`${current.rainfall} mm`} /></section>}
      {!history && !historyError ? <LoadingState label="Loading historical weather correlations…" /> : history && (
        <>
          {conditions.length === 0 ? <p className="muted-copy no-results">No historical weather records match this location.</p> : <div className="weather-condition-cards">{conditions.map((row, index) => <article className="weather-condition-card" key={row.weather}><span className="weather-condition-icon">{row.weather === 'rain' ? <CloudRain /> : row.weather === 'fog' ? <CloudFog /> : <CloudSun />}</span><span className="weather-condition-name">{row.weather}</span><strong>{row.accidents.toLocaleString()}</strong><small>accident records</small><div className="weather-track"><i style={{ width: `${row.accidents / maxAccidents * 100}%`, background: colors[index % colors.length] }} /></div><p>Mean recorded temperature <b>{row.average_temperature}°C</b></p><p>Most common visibility <b>{row.average_visibility}</b></p></article>)}</div>}
          <div className="weather-chart-grid">
            <ChartCard title="Weather and yearly accident counts" subtitle="Historical counts only; correlation is not causation">
              <ResponsiveContainer width="100%" height={300}><LineChart data={trendRows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="year" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} /><Legend formatter={(value) => <span className="chart-legend">{value}</span>} />{(metadata?.weather || []).map((condition, index) => <Line key={condition} type="monotone" dataKey={condition} stroke={colors[index % colors.length]} strokeWidth={2.4} dot={{ r: 3 }} connectNulls />)}</LineChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Severity by recorded weather" subtitle="Observed severity classes in the selected area">
              <ResponsiveContainer width="100%" height={300}><AreaChart data={weatherSeverityRows(history.severity)} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="weather" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} /><Legend formatter={(value) => <span className="chart-legend">{value}</span>} /><Area dataKey="minor" stackId="sev" stroke="#10b981" fill="#10b981" fillOpacity={.28} /><Area dataKey="major" stackId="sev" stroke="#f59e0b" fill="#f59e0b" fillOpacity={.28} /><Area dataKey="fatal" stackId="sev" stroke="#ef4444" fill="#ef4444" fillOpacity={.28} /></AreaChart></ResponsiveContainer>
            </ChartCard>
          </div>
          <div className="notice-box"><MapPin size={17} /><p><strong>Data boundary:</strong> this dataset records weather category, visibility, and temperature. It does not provide humidity, rainfall history, or verified current road conditions; weather associations do not establish causation.</p></div>
        </>
      )}
    </div>
  )
}

function WeatherValue({ icon: Icon, label, value }) {
  return <div className="weather-value"><Icon size={16} /><span>{label}</span><strong>{value}</strong></div>
}
function weatherSeverityRows(rows = []) {
  const groups = {}
  rows.forEach(({ weather, accident_severity, count }) => {
    groups[weather] ||= { weather, minor: 0, major: 0, fatal: 0 }
    groups[weather][accident_severity] = count
  })
  return Object.values(groups)
}
const citiesByState = {
  Maharashtra: ['Mumbai', 'Pune'], Punjab: ['Chandigarh'], 'Tamil Nadu': ['Chennai'],
  Karnataka: ['Bangalore'], Delhi: ['Delhi'], Telangana: ['Hyderabad'], 'West Bengal': ['Kolkata'],
}
