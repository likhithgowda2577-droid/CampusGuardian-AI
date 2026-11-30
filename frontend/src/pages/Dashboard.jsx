import React, { useEffect, useState } from 'react'
import './Dashboard.css'

const Dashboard = () => {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const fetchData = async () => {
    try {
      const res = await fetch('http://127.0.0.1:8000/api/dashboard')

      if (!res.ok) {
        throw new Error(`Backend returned ${res.status}`)
      }

      const json = await res.json()
      setData(json)
      setError(null)
    } catch (err) {
      console.error('Dashboard fetch error:', err)
      setError(err.message)
    }
  }

  useEffect(() => {
    fetchData()

    const ws = new WebSocket('ws://127.0.0.1:8000/ws/updates')

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        setData(payload)
      } catch (err) {
        console.error('WebSocket data error:', err)
      }
    }

    ws.onerror = (err) => {
      console.error('WebSocket connection error:', err)
    }

    return () => ws.close()
  }, [])

  if (error && !data) {
    return <div className="dashboard">Backend connection error: {error}</div>
  }

  if (!data) {
    return <div className="dashboard">Loading dashboard...</div>
  }

  const occupancy = data.occupancy ?? 0
  const appliances = data.appliances ?? {}
  const energy = data.energy ?? {}

  return (
    <div className="dashboard">
      <h1>CampusGuardian AI Dashboard</h1>

      <div className="cards">
        <div className="card">
          Occupancy: {occupancy}
        </div>

        <div className="card">
          Lights: {appliances.Light?.status ?? 'N/A'}
        </div>

        <div className="card">
          Fans: {appliances.Fan?.status ?? 'N/A'}
        </div>

        <div className="card">
          Monitors: {appliances.Monitor?.status ?? 'N/A'}
        </div>

        <div className="card">
          Energy Wasted: {energy.wasted_energy_kwh ?? 0} kWh
        </div>

        <div className="card">
          Cost: ₹{energy.wasted_cost ?? 0}
        </div>
      </div>
    </div>
  )
}

export default Dashboard