import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import { LocateFixed, MapPin, Search } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { api } from '../services/api'
import ErrorState from '../components/ErrorState'
import FilterSelect from '../components/FilterSelect'
import LoadingState from '../components/LoadingState'
import PageHeader from '../components/PageHeader'

export default function Hotspots({ metadata }) {
  const [state, setState] = useState('All')
  const [city, setCity] = useState('All')
  const [year, setYear] = useState('All')
  const [search, setSearch] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let alive = true
    api.hotspots({ ...(state !== 'All' ? { state } : {}), ...(city !== 'All' ? { city } : {}), ...(year !== 'All' ? { year } : {}) })
      .then((result) => { if (alive) { setData(result); setError('') } })
      .catch((reason) => { if (alive) setError(reason.message) })
    return () => { alive = false }
  }, [state, city, year, retry])

  const visibleStates = useMemo(() => (data?.states || []).filter((row) => row.name.toLowerCase().includes(search.toLowerCase())), [data, search])
  const dataMatchesFilters = data?.selected_state === state && data?.selected_city === city && data?.selected_year === year
  const top = data?.clusters?.[0]?.count || 1
  const focus = dataMatchesFilters && data.center ? data.center : state === 'All' ? [22.5, 80] : stateCenter[state] || [22.5, 80]
  const cities = state === 'All' ? metadata?.cities : citiesByState[state]

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="GEOGRAPHIC ANALYSIS" title="Accident hotspots" description="Explore recorded-accident coordinate clusters using DBSCAN with a 5 km neighborhood." />
      <div className="map-filters">
        <FilterSelect label="State" value={state} onChange={(value) => { setData(null); setState(value); setCity('All') }} options={metadata?.states} allLabel="All India" />
        <FilterSelect label="City" value={city} onChange={(value) => { setData(null); setCity(value) }} options={cities} allLabel="All cities" />
        <FilterSelect label="Year" value={year} onChange={(value) => { setData(null); setYear(value) }} options={metadata?.years} allLabel="All years" />
        <div className="map-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search states…" /></div>
        {dataMatchesFilters && <span className="record-count"><LocateFixed size={14} /> {data.records_analyzed?.toLocaleString()} coordinates analyzed</span>}
      </div>
      {error && <ErrorState message={error} onRetry={() => { setData(null); setRetry((value) => value + 1) }} />}
      <div className="hotspot-layout">
        <section className="map-panel">
          {dataMatchesFilters ? <MapContainer center={focus} zoom={city !== 'All' ? 10 : state === 'All' ? 4 : 6} scrollWheelZoom className="leaflet-map" key={`${state}-${city}-${year}`}>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {data.clusters.map((cluster, index) => <CircleMarker
              key={`${cluster.latitude}-${cluster.longitude}-${index}`}
              center={[cluster.latitude, cluster.longitude]}
              radius={Math.min(23, 6 + cluster.count / top * 14)}
              pathOptions={{ color: hotspotColor(cluster.count, top), fillColor: hotspotColor(cluster.count, top), fillOpacity: .55, weight: 1 }}
            ><Popup><strong>{cluster.city}, {cluster.state}</strong><br />{cluster.count} recorded accidents<br />{cluster.major_count} major · {cluster.fatal_count} fatal-classified</Popup></CircleMarker>)}
          </MapContainer> : <div className="map-loading"><LoadingState label="Calculating coordinate clusters…" /></div>}
          <div className="map-legend"><span><i className="risk-high" /> High concentration</span><span><i className="risk-moderate" /> Moderate</span><span><i className="risk-low" /> Lower</span></div>
        </section>
        <aside className="panel state-rank-panel">
          <div className="chart-card-head"><div><h2>State concentration</h2><p>Records in current selection</p></div></div>
          <div className="state-rank-list">{visibleStates.length ? visibleStates.map(({ name, count }, index) => <div className="state-rank" key={name}><b className="rank-number">{String(index + 1).padStart(2, '0')}</b><div><strong>{name}</strong><span><i style={{ width: `${count / (visibleStates[0]?.count || 1) * 100}%` }} /></span></div><b className="rank-count">{count.toLocaleString()}</b></div>) : dataMatchesFilters ? <p className="muted-copy no-results">No state matches that search.</p> : <LoadingState />}
          </div>
          <div className="map-data-note"><MapPin size={15} /> State totals are not street-level risk; coordinate clusters show dataset-record concentration only.</div>
        </aside>
      </div>
    </div>
  )
}

function hotspotColor(count, max) {
  const share = count / max
  return share > .66 ? '#ef4444' : share > .32 ? '#f59e0b' : '#10b981'
}

const stateCenter = {
  Maharashtra: [19.75, 75.7], Punjab: [31.1, 75.3], 'Tamil Nadu': [11.1, 78.6],
  Karnataka: [15.3, 75.7], Delhi: [28.65, 77.1], Telangana: [17.9, 79.1], 'West Bengal': [22.9, 87.8],
}
const citiesByState = {
  Maharashtra: ['Mumbai', 'Pune'], Punjab: ['Chandigarh'], 'Tamil Nadu': ['Chennai'],
  Karnataka: ['Bangalore'], Delhi: ['Delhi'], Telangana: ['Hyderabad'], 'West Bengal': ['Kolkata'],
}
