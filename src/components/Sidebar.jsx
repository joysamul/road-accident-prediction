import { NavLink } from 'react-router-dom'
import { Activity, BarChart3, CloudSun, FileText, House, Info, MapPinned, Shield, Target } from 'lucide-react'

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/prediction', label: 'Severity prediction', icon: Target },
  { to: '/hotspots', label: 'Hotspot map', icon: MapPinned },
  { to: '/weather', label: 'Weather analysis', icon: CloudSun },
  { to: '/model-performance', label: 'Model performance', icon: Activity },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/about', label: 'About & methodology', icon: Info },
]

export default function Sidebar({ open, onNavigate }) {
  return (
    <>
      {open && <button className="mobile-scrim" aria-label="Close menu" onClick={onNavigate} />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <NavLink to="/" className="brand" onClick={onNavigate}>
          <span className="brand-mark"><Shield size={21} strokeWidth={2.4} /></span>
          <span className="brand-copy"><strong>RoadSafe</strong><b>AI</b><small>ROAD INTELLIGENCE</small></span>
        </NavLink>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onNavigate}
              className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}
            >
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="system-indicator"><span /><div><b>Analytics ready</b><small>Dataset connected</small></div></div>
          <div className="sidebar-footnote">India road-safety research demo<br />Built on openly inspectable data</div>
        </div>
      </aside>
    </>
  )
}
