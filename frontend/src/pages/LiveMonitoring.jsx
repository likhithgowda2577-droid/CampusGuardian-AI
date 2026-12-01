import React, { useEffect, useState, useCallback } from 'react'
import { apiUrl, wsUrl } from '../utils/api'
import { SectionHeader, StatusBadge, Button, EmptyState } from '../components/ui'
import {
  VideoIcon,
  PlayIcon,
  SquareIcon,
  UsersIcon,
  LightbulbIcon,
  FanIcon,
  MonitorIcon,
  AlertTriangleIcon,
  RefreshIcon,
  ZapIcon,
} from '../components/Icons'
import './LiveMonitoring.css'

const CameraFeedCard = ({ camera, onConnect, onDisconnect, onRemove, pendingId }) => {
  const [liveData, setLiveData] = useState(camera)
  const [streamKey, setStreamKey] = useState(0)
  const [wsConnected, setWsConnected] = useState(false)

  useEffect(() => {
    setLiveData(camera)
  }, [camera])

  useEffect(() => {
    const ws = new WebSocket(wsUrl(`/ws/cameras/${camera.camera_id}`))

    ws.onopen = () => setWsConnected(true)
    ws.onclose = () => setWsConnected(false)
    ws.onerror = () => setWsConnected(false)

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        setLiveData((prev) => ({ ...prev, ...payload }))
      } catch {
        // Ignore malformed messages
      }
    }

    return () => ws.close()
  }, [camera.camera_id])

  const connected = Boolean(liveData.connected)
  const occupancy = Number(liveData.occupancy ?? 0)
  const appliances = liveData.appliances ?? {}
  const energy = liveData.energy ?? {}

  const lightStatus = appliances?.Light?.status ?? 'N/A'
  const fanStatus = appliances?.Fan?.status ?? 'N/A'
  const monitorStatus = appliances?.Monitor?.status ?? 'N/A'

  const totalPower = Number(energy?.total_power_watts ?? 0)
  const totalEnergy = Number(liveData.total_energy_kwh ?? energy?.energy_kwh ?? 0)
  const totalWasted = Number(liveData.total_wasted_kwh ?? energy?.wasted_energy_kwh ?? 0)

  const anyOn = lightStatus === 'ON' || fanStatus === 'ON' || monitorStatus === 'ON'
  const isWasting = Number(energy?.wasted_energy_kwh ?? 0) > 0 || (connected && occupancy === 0 && anyOn)

  const isBusy = pendingId === camera.camera_id

  const handleConnectClick = async () => {
    const ok = await onConnect(camera.camera_id)
    if (ok) {
      setStreamKey((prev) => prev + 1)
    }
  }

  return (
    <article className={`cam-card ${isWasting ? 'cam-card--wasting' : ''}`}>
      <div className="cam-card-header">
        <div className="cam-card-title-group">
          <h3 className="cam-card-title">{liveData.classroom_name}</h3>
          <span className="cam-card-device">
            {liveData.device_name || `Camera ${liveData.camera_index}`} • Index {liveData.camera_index}
          </span>
        </div>
        <div className="cam-card-badges">
          <StatusBadge
            label={connected ? 'Connected' : 'Disconnected'}
            tone={connected ? 'success' : 'neutral'}
            pulse={connected}
          />
          {wsConnected && (
            <StatusBadge label="WS" tone="info" />
          )}
        </div>
      </div>

      <div className="cam-video-stage">
        {connected ? (
          <img
            key={streamKey}
            src={apiUrl(`/api/cameras/${camera.camera_id}/video`)}
            alt={`${liveData.classroom_name} live feed`}
            className="cam-video-img"
            onError={() => {
              setLiveData((prev) => ({ ...prev, connected: false }))
            }}
          />
        ) : (
          <div className="cam-standby">
            <VideoIcon size={26} />
            <span>Camera Disconnected</span>
          </div>
        )}
      </div>

      <div className="cam-metrics-row tabular-nums">
        <div className="cam-metric-chip">
          <UsersIcon size={15} />
          <span className="cam-metric-label">Occupancy</span>
          <strong className="cam-metric-val">{occupancy}</strong>
        </div>
        <div className="cam-metric-chip">
          <ZapIcon size={15} />
          <span className="cam-metric-label">Consumed</span>
          <strong className="cam-metric-val">{totalEnergy.toFixed(4)} kWh</strong>
        </div>
        <div className={`cam-metric-chip ${isWasting ? 'cam-metric-chip--danger' : ''}`}>
          <AlertTriangleIcon size={15} />
          <span className="cam-metric-label">Wasted</span>
          <strong className="cam-metric-val">{totalWasted.toFixed(4)} kWh</strong>
        </div>
      </div>

      <div className="cam-appliances-row">
        <div className="cam-app-pill">
          <LightbulbIcon size={14} />
          <span>Light</span>
          <StatusBadge
            label={lightStatus}
            tone={lightStatus === 'ON' ? (occupancy === 0 && connected ? 'danger' : 'success') : 'neutral'}
          />
        </div>
        <div className="cam-app-pill">
          <FanIcon size={14} />
          <span>Fan</span>
          <StatusBadge
            label={fanStatus}
            tone={fanStatus === 'ON' ? (occupancy === 0 && connected ? 'danger' : 'success') : 'neutral'}
          />
        </div>
        <div className="cam-app-pill">
          <MonitorIcon size={14} />
          <span>Monitor</span>
          <StatusBadge
            label={monitorStatus}
            tone={monitorStatus === 'ON' ? (occupancy === 0 && connected ? 'danger' : 'success') : 'neutral'}
          />
        </div>
      </div>

      <div className="cam-card-footer">
        <span className="cam-power-meta tabular-nums">
          Load: <strong>{totalPower.toFixed(0)} W</strong>
        </span>
        <div className="cam-card-actions">
          <Button
            variant="primary"
            size="sm"
            icon={<PlayIcon size={12} />}
            onClick={handleConnectClick}
            disabled={connected || isBusy}
            loading={isBusy && !connected}
          >
            Connect
          </Button>
          <Button
            variant="danger"
            size="sm"
            icon={<SquareIcon size={11} />}
            onClick={() => onDisconnect(camera.camera_id)}
            disabled={!connected || isBusy}
            loading={isBusy && connected}
          >
            Disconnect
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRemove(camera.camera_id)}
            disabled={isBusy}
          >
            Remove
          </Button>
        </div>
      </div>
    </article>
  )
}

const LiveMonitoring = () => {
  const [cameras, setCameras] = useState([])
  const [discovered, setDiscovered] = useState([])
  const [selectedIndex, setSelectedIndex] = useState('')
  const [classroomName, setClassroomName] = useState('')
  const [discovering, setDiscovering] = useState(false)
  const [adding, setAdding] = useState(false)
  const [pendingId, setPendingId] = useState(null)
  const [error, setError] = useState('')

  const fetchCameras = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/cameras'))
      if (!res.ok) throw new Error(`Backend returned ${res.status}`)
      const json = await res.json()
      setCameras(Array.isArray(json.cameras) ? json.cameras : [])
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const discoverCameras = useCallback(async () => {
    setDiscovering(true)
    setError('')
    try {
      const res = await fetch(apiUrl('/api/cameras/discover'))
      if (!res.ok) throw new Error('Unable to discover cameras')
      const json = await res.json()
      const list = Array.isArray(json.cameras) ? json.cameras : []
      setDiscovered(list)
      const firstFree = list.find((c) => !c.assigned) || list[0]
      if (firstFree !== undefined) {
        setSelectedIndex(String(firstFree.index))
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setDiscovering(false)
    }
  }, [])

  useEffect(() => {
    fetchCameras()
    discoverCameras()
  }, [fetchCameras, discoverCameras])

  const handleAddCamera = async (e) => {
    e.preventDefault()
    if (selectedIndex === '') {
      setError('Please detect and select an available camera device first.')
      return
    }
    const trimmedName = classroomName.trim()
    if (!trimmedName) {
      setError('Please enter a classroom name (e.g., Classroom 101).')
      return
    }

    const chosen = discovered.find((d) => String(d.index) === String(selectedIndex))
    setAdding(true)
    setError('')

    try {
      const res = await fetch(apiUrl('/api/cameras'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          camera_index: Number(selectedIndex),
          classroom_name: trimmedName,
          device_name: chosen?.name || `Camera ${selectedIndex}`,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.detail || 'Failed to add camera')
      }
      setClassroomName('')
      await Promise.all([fetchCameras(), discoverCameras()])
    } catch (err) {
      setError(err.message)
    } finally {
      setAdding(false)
    }
  }

  const handleConnect = async (cameraId) => {
    setPendingId(cameraId)
    setError('')
    try {
      const res = await fetch(apiUrl(`/api/cameras/${cameraId}/connect`), {
        method: 'POST',
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.detail || 'Unable to connect camera')
      }
      await fetchCameras()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setPendingId(null)
    }
  }

  const handleDisconnect = async (cameraId) => {
    setPendingId(cameraId)
    setError('')
    try {
      const res = await fetch(apiUrl(`/api/cameras/${cameraId}/disconnect`), {
        method: 'POST',
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json.detail || 'Unable to disconnect camera')
      }
      await fetchCameras()
    } catch (err) {
      setError(err.message)
    } finally {
      setPendingId(null)
    }
  }

  const handleRemove = async (cameraId) => {
    setPendingId(cameraId)
    setError('')
    try {
      const res = await fetch(apiUrl(`/api/cameras/${cameraId}`), {
        method: 'DELETE',
      })
      if (!res.ok) {
        throw new Error('Unable to remove camera')
      }
      await Promise.all([fetchCameras(), discoverCameras()])
    } catch (err) {
      setError(err.message)
    } finally {
      setPendingId(null)
    }
  }

  const connectedCount = cameras.filter((c) => c.connected).length

  return (
    <div className="live-page page-enter">
      <SectionHeader
        title="Live Multi-Camera Monitoring"
        subtitle="Manage up to three simultaneous USB & integrated cameras with independent YOLOv8 & energy pipelines"
        badge={
          <div className="live-badges">
            <StatusBadge
              label={`${connectedCount} / ${cameras.length} Active`}
              tone={connectedCount > 0 ? 'success' : 'neutral'}
              pulse={connectedCount > 0}
            />
            <StatusBadge
              label={`${discovered.length} Devices Detected`}
              tone="info"
            />
          </div>
        }
      />

      {/* Camera Management Interface */}
      <section className="cam-mgmt-card" aria-label="Camera Management">
        <div className="cam-mgmt-header">
          <div>
            <h2 className="cam-mgmt-title">Camera Management</h2>
            <p className="cam-mgmt-sub">
              Detect connected webcams, assign each device to a classroom, and control streams independently.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshIcon size={14} />}
            onClick={discoverCameras}
            loading={discovering}
          >
            Detect Available Cameras
          </Button>
        </div>

        <form className="cam-mgmt-form" onSubmit={handleAddCamera}>
          <label className="cam-mgmt-field">
            <span>Available Camera</span>
            <select
              value={selectedIndex}
              onChange={(e) => setSelectedIndex(e.target.value)}
            >
              {discovered.length === 0 ? (
                <option value="">No cameras detected yet</option>
              ) : (
                discovered.map((dev) => (
                  <option
                    key={dev.index}
                    value={dev.index}
                    disabled={dev.assigned}
                  >
                    {dev.name}
                    {dev.assigned ? ` — Assigned to ${dev.assigned_to}` : ''}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="cam-mgmt-field">
            <span>Classroom Name</span>
            <input
              type="text"
              value={classroomName}
              onChange={(e) => setClassroomName(e.target.value)}
              placeholder="e.g., Classroom 101, Computer Lab"
            />
          </label>

          <div className="cam-mgmt-submit">
            <Button
              type="submit"
              variant="primary"
              loading={adding}
              disabled={discovered.length === 0}
            >
              Add Camera
            </Button>
          </div>
        </form>
      </section>

      {error && (
        <div className="live-error-banner" role="alert">
          <AlertTriangleIcon size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Multi-Camera Responsive Grid */}
      {cameras.length === 0 ? (
        <EmptyState
          icon={<VideoIcon size={24} />}
          title="No cameras configured yet"
          description="Select a detected camera above, enter a classroom name (such as Classroom 101), and click Add Camera to begin monitoring."
        />
      ) : (
        <section className="cam-grid" aria-label="Camera Feeds">
          {cameras.map((cam) => (
            <CameraFeedCard
              key={cam.camera_id}
              camera={cam}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              onRemove={handleRemove}
              pendingId={pendingId}
            />
          ))}
        </section>
      )}
    </div>
  )
}

export default LiveMonitoring
