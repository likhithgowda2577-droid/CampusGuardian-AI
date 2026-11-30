import React, { useEffect, useState } from 'react'
import './LiveMonitoring.css'

const API = 'http://127.0.0.1:8000'

const LiveMonitoring = () => {
  const [data, setData] = useState({
    occupancy: 0,
    appliances: {},
    energy: {}
  })

  const [cameraRunning, setCameraRunning] = useState(false)
  const [error, setError] = useState('')

  // Fetch dashboard data
  const fetchData = async () => {
    try {
      const res = await fetch(`${API}/api/dashboard`)

      if (!res.ok) {
        throw new Error(`Backend returned ${res.status}`)
      }

      const json = await res.json()

      setData({
        occupancy: json.occupancy ?? 0,
        appliances: json.appliances ?? {},
        energy: json.energy ?? {}
      })

      setError('')
    } catch (err) {
      console.error('Dashboard fetch error:', err)
      setError(err.message)
    }
  }

  // Start camera
  const startCamera = async () => {
    try {
      const res = await fetch(`${API}/api/camera/start`, {
        method: 'POST'
      })

      if (!res.ok) {
        throw new Error('Unable to start camera')
      }

      setCameraRunning(true)
      setError('')
    } catch (err) {
      console.error(err)
      setError(err.message)
    }
  }

  // Stop camera
  const stopCamera = async () => {
    try {
      const res = await fetch(`${API}/api/camera/stop`, {
        method: 'POST'
      })

      if (!res.ok) {
        throw new Error('Unable to stop camera')
      }

      setCameraRunning(false)
    } catch (err) {
      console.error(err)
      setError(err.message)
    }
  }

  // Initial data and WebSocket connection
  useEffect(() => {
    fetchData()

    const ws = new WebSocket(`${API.replace('http', 'ws')}/ws/updates`)

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)

        setData({
          occupancy: payload.occupancy ?? 0,
          appliances: payload.appliances ?? {},
          energy: payload.energy ?? {}
        })
      } catch (err) {
        console.error('Invalid WebSocket data:', err)
      }
    }

    ws.onerror = (err) => {
      console.error('WebSocket error:', err)
    }

    return () => {
      ws.close()
    }
  }, [])

  const { occupancy, appliances, energy } = data

  return (
    <div className="live-monitoring">

      <h1>Live Monitoring</h1>

      {error && (
        <p className="error-message">
          {error}
        </p>
      )}

      <div className="controls">
        <button
          onClick={startCamera}
          disabled={cameraRunning}
        >
          Start Camera
        </button>

        <button
          onClick={stopCamera}
          disabled={!cameraRunning}
        >
          Stop Camera
        </button>
      </div>

      <div className="video-container">
        {cameraRunning ? (
          <img
            src={`${API}/video`}
            alt="Live camera feed"
            style={{ maxWidth: '100%' }}
          />
        ) : (
          <p>Camera is stopped. Click Start Camera.</p>
        )}
      </div>

      <div className="stats">

        <p>Occupancy: {occupancy}</p>

        <p>
          Light: {appliances?.Light?.status ?? 'N/A'}
        </p>

        <p>
          Fan: {appliances?.Fan?.status ?? 'N/A'}
        </p>

        <p>
          Monitor: {appliances?.Monitor?.status ?? 'N/A'}
        </p>

        <p>
          Energy Wasted: {energy?.wasted_energy_kwh ?? 0} kWh
        </p>

        <p>
          Cost: ₹{energy?.wasted_cost ?? 0}
        </p>

      </div>

    </div>
  )
}

export default LiveMonitoring