import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { api } from './services/api'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import Footer from './components/Footer'
import './App.css'

const Home = lazy(() => import('./pages/Home'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Prediction = lazy(() => import('./pages/Prediction'))
const Hotspots = lazy(() => import('./pages/Hotspots'))
const Weather = lazy(() => import('./pages/Weather'))
const ModelPerformance = lazy(() => import('./pages/ModelPerformance'))
const Reports = lazy(() => import('./pages/Reports'))
const About = lazy(() => import('./pages/About'))

class AppErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fatal-error">
          <h1>RoadSafe AI could not load this page</h1>
          <p>{this.state.error.message}</p>
          <button className="button-secondary" onClick={() => window.location.reload()}>Reload application</button>
        </div>
      )
    }
    return this.props.children
  }
}

function AppLayout() {
  const [theme, setTheme] = useState(() => localStorage.getItem('roadsafe-theme') || 'dark')
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('roadsafe-theme', theme)
  }, [theme])

  return (
    <div className={`app-shell theme-${theme}`}>
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <div className="app-main">
        <Navbar
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          onMenu={() => setMenuOpen((open) => !open)}
        />
        <motion.main
          className="route-content"
          key={location.pathname}
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Suspense fallback={<div className="page-wrap"><div className="loading-state">Loading page…</div></div>}>
            <Outlet />
          </Suspense>
        </motion.main>
        <Footer />
      </div>
    </div>
  )
}

function AppRoutes() {
  const [metadata, setMetadata] = useState(null)
  const [metadataError, setMetadataError] = useState('')

  useEffect(() => {
    api.metadata()
      .then(setMetadata)
      .catch((error) => setMetadataError(error.message || 'Unable to load dataset metadata.'))
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Home metadata={metadata} metadataError={metadataError} />} />
          <Route path="/dashboard" element={<Dashboard metadata={metadata} metadataError={metadataError} />} />
          <Route path="/prediction" element={<Prediction metadata={metadata} />} />
          <Route path="/hotspots" element={<Hotspots metadata={metadata} />} />
          <Route path="/weather" element={<Weather metadata={metadata} />} />
          <Route path="/model-performance" element={<ModelPerformance />} />
          <Route path="/reports" element={<Reports metadata={metadata} />} />
          <Route path="/about" element={<About metadata={metadata} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return <AppErrorBoundary><AppRoutes /></AppErrorBoundary>
}
