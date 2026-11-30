import React, { useEffect, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import './EnergyAnalytics.css'

const EnergyAnalytics = () => {
  const [stats, setStats] = useState({ total_energy_kwh: 0, total_wasted_kwh: 0, total_cost: 0, total_wasted_cost: 0 })
  const [history, setHistory] = useState([])

  const fetchStats = async () => {
    const res = await fetch('/api/energy')
    const json = await res.json()
    setStats(json)
  }

  const fetchHistory = async () => {
    const res = await fetch('/api/dashboard') // reuse latest payload for simple chart (not historical)
    const json = await res.json()
    // For demo, push a point every second – we don't have historic data, so just mock one point
    setHistory(prev => [...prev, { time: new Date().toLocaleTimeString(), energy: json.energy?.energy_kwh ?? 0 }])
  }

  useEffect(() => {
    fetchStats()
    const interval = setInterval(() => {
      fetchHistory()
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="energy-analytics">
      <h1>Energy Analytics</h1>
      <div className="summary">
        <p>Total Energy (kWh): {stats.total_energy_kwh}</p>
        <p>Total Wasted (kWh): {stats.total_wasted_kwh}</p>
        <p>Total Cost (₹): {stats.total_cost}</p>
        <p>Total Wasted Cost (₹): {stats.total_wasted_cost}</p>
      </div>
      <h2>Recent Energy (kWh) over Time</h2>
      <LineChart width={600} height={300} data={history}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis />
        <Tooltip />
        <Line type="monotone" dataKey="energy" stroke="#8884d8" />
      </LineChart>
    </div>
  )
}

export default EnergyAnalytics
