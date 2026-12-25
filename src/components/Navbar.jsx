import { Menu, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Navbar({ theme, onToggleTheme, onMenu }) {
  return (
    <header className="topbar">
      <button className="menu-toggle icon-action" onClick={onMenu} aria-label="Open navigation"><Menu size={19} /></button>
      <Link className="mobile-brand" to="/">RoadSafe <b>AI</b></Link>
      <div className="breadcrumb"><span>India</span><i>/</i><strong>Road accident intelligence</strong></div>
      <div className="topbar-actions">
        <span className="live-status"><i /> Dataset connected</span>
        <button className="icon-action theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  )
}
