import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import LiveMonitoring from './pages/LiveMonitoring'
import EnergyAnalytics from './pages/EnergyAnalytics'
import Alerts from './pages/Alerts'
import Settings from './pages/Settings'
import './App.css'

const App = () => {
  return (
    <Router>
      <div className="app-container" style={{ display: 'flex', height: '100vh' }}>
        <Sidebar />
        <main style={{ flexGrow: 1, padding: '1rem', overflowY: 'auto' }}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/live" element={<LiveMonitoring />} />
            <Route path="/analytics" element={<EnergyAnalytics />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App
