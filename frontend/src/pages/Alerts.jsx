import React, { useEffect, useState } from 'react'
import './Alerts.css'

const Alerts = () => {
  const [alerts, setAlerts] = useState([])

  const fetchAlerts = async () => {
    const res = await fetch('/api/alerts')
    const json = await res.json()
    setAlerts(json)
  }

  useEffect(() => {
    fetchAlerts()
    const ws = new WebSocket(`ws://${window.location.host}/ws/updates`)
    ws.onmessage = () => fetchAlerts() // refresh on any new alert
    return () => ws.close()
  }, [])

  return (
    <div className="alerts">
      <h1>Alerts</h1>
      {alerts.length === 0 ? (
        <p>No alerts.</p>
      ) : (
        <table className="alert-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Appliance</th>
              <th>Status</th>
              <th>Duration (s)</th>
              <th>Energy Wasted (kWh)</th>
              <th>Cost (₹)</th>
              <th>Explanation</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map(a => (
              <tr key={a.id}>
                <td>{new Date(a.timestamp).toLocaleString()}</td>
                <td>{a.appliance}</td>
                <td>{a.status}</td>
                <td>{a.duration_seconds}</td>
                <td>{a.energy_wasted_kwh}</td>
                <td>{a.cost}</td>
                <td>{a.explanation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default Alerts
