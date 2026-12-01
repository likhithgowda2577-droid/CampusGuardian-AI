import React, { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import { MenuIcon, ShieldLogoIcon } from './components/Icons'
import Dashboard from './pages/Dashboard'
import LiveMonitoring from './pages/LiveMonitoring'
import EnergyAnalytics from './pages/EnergyAnalytics'
import Alerts from './pages/Alerts'
import Settings from './pages/Settings'
import './App.css'

const App = () => {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <Router>
      <div className={`app-shell ${collapsed ? 'app-shell--collapsed' : ''}`}>
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        {mobileOpen && (
          <div
            className="app-backdrop"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}

        <div className="app-main-wrap">
          <header className="mobile-topbar">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon size={20} />
            </button>
            <div className="mobile-brand">
              <span className="mobile-brand-icon">
                <ShieldLogoIcon size={18} />
              </span>
              <span className="mobile-brand-name">CampusGuardian AI</span>
            </div>
          </header>

          <main className="app-main">
            <div className="app-content">
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/live" element={<LiveMonitoring />} />
                <Route path="/analytics" element={<EnergyAnalytics />} />
                <Route path="/alerts" element={<Alerts />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </div>
          </main>
        </div>
      </div>
    </Router>
  )
}

export default App
