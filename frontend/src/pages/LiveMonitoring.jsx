import React, { useEffect, useState, useCallback } from 'react'
import { apiUrl, wsUrl } from '../utils/api'
import { SectionHeader, StatusBadge, Button } from '../components/ui'
import {
  VideoIcon,
  PlayIcon,
  SquareIcon,
  UsersIcon,
  LightbulbIcon,
  FanIcon,
  MonitorIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ZapIcon,
} from '../components/Icons'
import './LiveMonitoring.css'

const LiveMonitoring = () => {
  const [data, setData] = useState({
    occupancy: 0,
    appliances: {},
    energy: {},
    demo_mode: true,
  })
  const [cameraRunning, setCameraRunning] = useState(false)
  const [wsConnected, setWsConnected] = useState(false)
  const [pendingAction, setPendingAction] = useState(null) // 'start' | 'stop' | null
  const [streamKey, setStreamKey] = useState(0)
  const [error, setError] = useState('')

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/dashboard'))
      if (!res.ok) {
        throw new Error(`Backend returned ${res.status}`)
      }
      const json = await res.json()
      setData({
        occupancy: json.occupancy ?? 0,
        appliances: json.appliances ?? {},
        energy: json.energy ?? {},
        demo_mode: Boolean(json.demo_mode),
      })
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const startCamera = async () => {
    setPendingAction('start')
    setError('')
    try {
      const res = await fetch(apiUrl('/api/camera/start'), {
        method: 'POST',
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.detail || 'Unable to start camera')
      }
      setCameraRunning(true)
      setStreamKey((prev) => prev + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setPendingAction(null)
    }
  }

  const stopCamera = async () => {
    setPendingAction('stop')
    setError('')
    try {
      const res = await fetch(apiUrl('/api/camera/stop'), {
        method: 'POST',
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.detail || 'Unable to stop camera')
      }
      setCameraRunning(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setPendingAction(null)
    }
  }

  useEffect(() => {
    fetchData()

    const ws = new WebSocket(wsUrl('/ws/updates'))

    ws.onopen = () => setWsConnected(true)
    ws.onclose = () => setWsConnected(false)
    ws.onerror = () => setWsConnected(false)

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        setData({
          occupancy: payload.occupancy ?? 0,
          appliances: payload.appliances ?? {},
          energy: payload.energy ?? {},
          demo_mode: Boolean(payload.demo_mode),
        })
      } catch (err) {
        console.error('Invalid WebSocket data:', err)
      }
    }

    return () => {
      ws.close()
    }
  }, [fetchData])

  const { occupancy, appliances, energy, demo_mode } = data
  const lightStatus = appliances?.Light?.status ?? 'N/A'
  const fanStatus = appliances?.Fan?.status ?? 'N/A'
  const monitorStatus = appliances?.Monitor?.status ?? 'N/A'
  const wastedEnergy = Number(energy?.wasted_energy_kwh ?? 0)
  const wastedCost = Number(energy?.wasted_cost ?? 0)
  const totalPower = Number(energy?.total_power_watts ?? 0)

  const anyApplianceOn =
    lightStatus === 'ON' || fanStatus === 'ON' || monitorStatus === 'ON'
  const isWasting = wastedEnergy > 0 || (occupancy === 0 && anyApplianceOn)

  const applianceCards = [
    {
      label: 'Light',
      status: lightStatus,
      icon: <LightbulbIcon size={18} />,
    },
    {
      label: 'Fan',
      status: fanStatus,
      icon: <FanIcon size={18} />,
    },
    {
      label: 'Monitor',
      status: monitorStatus,
      icon: <MonitorIcon size={18} />,
    },
  ]

  return (
    <div className="live-page page-enter">
      <SectionHeader
        title="Live Monitoring"
        subtitle="Real-time YOLOv8 person detection and MJPEG camera stream"
        badge={
          <div className="live-badges">
            <StatusBadge
              label={cameraRunning ? 'Camera Live' : 'Camera Standby'}
              tone={cameraRunning ? 'success' : 'neutral'}
              pulse={cameraRunning}
            />
            <StatusBadge
              label={wsConnected ? 'WebSocket Connected' : 'WebSocket Offline'}
              tone={wsConnected ? 'info' : 'warning'}
            />
            <StatusBadge
              label={demo_mode ? 'Demo Appliances' : 'AI Appliances'}
              tone="neutral"
            />
          </div>
        }
        actions={
          <div className="live-controls">
            <Button
              variant="primary"
              icon={<PlayIcon size={14} />}
              onClick={startCamera}
              disabled={cameraRunning}
              loading={pendingAction === 'start'}
            >
              Start Camera
            </Button>
            <Button
              variant="danger"
              icon={<SquareIcon size={13} />}
              onClick={stopCamera}
              disabled={!cameraRunning}
              loading={pendingAction === 'stop'}
            >
              Stop Camera
            </Button>
          </div>
        }
      />

      {error && (
        <div className="live-error-banner" role="alert">
          <AlertTriangleIcon size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="live-layout">
        {/* Primary Visual Focus: Camera Feed */}
        <section className="live-feed-card">
          <div className="live-feed-topbar">
            <div className="live-feed-title-wrap">
              <VideoIcon size={16} />
              <span className="live-feed-title">Primary Classroom Feed</span>
            </div>
            <span className="live-feed-meta tabular-nums">
              {cameraRunning ? 'MJPEG Stream • Active' : 'Stream Idle'}
            </span>
          </div>

          <div className="live-video-stage">
            {cameraRunning ? (
              <img
                key={streamKey}
                src={apiUrl('/video')}
                alt="Live camera feed"
                className="live-video-img"
                onError={() => {
                  setCameraRunning(false)
                }}
              />
            ) : (
              <div className="live-standby">
                <div className="live-standby-icon">
                  <VideoIcon size={28} />
                </div>
                <p className="live-standby-title">Camera Stream is Stopped</p>
                <p className="live-standby-desc">
                  Click <strong>Start Camera</strong> above to initialize the webcam and begin real-time YOLOv8 occupancy detection.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Compact Telemetry Rail */}
        <aside className="live-telemetry-rail" aria-label="Live Telemetry">
          {/* Occupancy Card */}
          <div className="live-info-card">
            <div className="live-info-top">
              <span className="live-info-label">Occupancy Count</span>
              <span className="live-info-icon live-info-icon--blue">
                <UsersIcon size={17} />
              </span>
            </div>
            <div className="live-info-value-row">
              <span className="live-info-value tabular-nums">{occupancy}</span>
              <span className="live-info-unit">
                {occupancy === 1 ? 'person detected' : 'people detected'}
              </span>
            </div>
          </div>

          {/* Energy Wastage Indicator */}
          <div
            className={`live-info-card ${
              isWasting ? 'live-info-card--alert' : 'live-info-card--optimal'
            }`}
          >
            <div className="live-info-top">
              <span className="live-info-label">Energy Wastage</span>
              <span
                className={`live-info-icon ${
                  isWasting ? 'live-info-icon--red' : 'live-info-icon--emerald'
                }`}
              >
                {isWasting ? <AlertTriangleIcon size={17} /> : <CheckCircleIcon size={17} />}
              </span>
            </div>
            <div className="live-wastage-status">
              <StatusBadge
                label={isWasting ? 'Wastage Detected' : 'No Active Wastage'}
                tone={isWasting ? 'danger' : 'success'}
                pulse={isWasting}
              />
            </div>
            <div className="live-wastage-metrics tabular-nums">
              <span>{wastedEnergy.toFixed(5)} kWh</span>
              <span>•</span>
              <span>₹{wastedCost.toFixed(2)}</span>
            </div>
          </div>

          {/* Active Power Draw */}
          <div className="live-info-card">
            <div className="live-info-top">
              <span className="live-info-label">Active Power Load</span>
              <span className="live-info-icon live-info-icon--amber">
                <ZapIcon size={17} />
              </span>
            </div>
            <div className="live-info-value-row">
              <span className="live-info-value tabular-nums">{totalPower.toFixed(0)}</span>
              <span className="live-info-unit">Watts</span>
            </div>
          </div>

          {/* Compact Appliance Cards */}
          <div className="live-appliances-card">
            <div className="live-appliances-heading">Appliance States</div>
            <div className="live-appliance-items">
              {applianceCards.map((item) => {
                const isOn = item.status === 'ON'
                return (
                  <div key={item.label} className="live-appliance-item">
                    <div className="live-appliance-left">
                      <span
                        className={`live-appliance-icon ${
                          isOn ? 'live-appliance-icon--on' : ''
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span className="live-appliance-name">{item.label}</span>
                    </div>
                    <StatusBadge
                      label={item.status}
                      tone={
                        isOn && occupancy === 0
                          ? 'danger'
                          : isOn
                          ? 'success'
                          : 'neutral'
                      }
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default LiveMonitoring
