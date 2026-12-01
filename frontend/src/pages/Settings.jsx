import React, { useEffect, useState, useCallback } from 'react'
import { apiUrl } from '../utils/api'
import {
  SectionHeader,
  StatusBadge,
  Button,
  LoadingState,
  ErrorState,
} from '../components/ui'
import {
  VideoIcon,
  ZapIcon,
  BellIcon,
  SettingsIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ShieldLogoIcon,
} from '../components/Icons'
import './Settings.css'

const NUMERIC_FIELDS = new Set([
  'electricity_tariff',
  'power_light',
  'power_fan',
  'power_monitor',
  'alert_delay',
  'camera_index',
  'person_confidence',
  'appliance_confidence',
])

const Settings = () => {
  const [form, setForm] = useState({
    classroom_name: '',
    electricity_tariff: '',
    power_light: '',
    power_fan: '',
    power_monitor: '',
    alert_delay: '',
    camera_index: '',
    person_confidence: '',
    appliance_confidence: '',
  })
  const [appInfo, setAppInfo] = useState({
    health: 'checking',
    demoMode: null,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState(null) // { type: 'success' | 'error', text: string }

  const fetchSettings = useCallback(async () => {
    try {
      const [settingsRes, healthRes, dashRes] = await Promise.all([
        fetch(apiUrl('/api/settings')),
        fetch(apiUrl('/api/health')),
        fetch(apiUrl('/api/dashboard')),
      ])

      if (!settingsRes.ok) {
        throw new Error(`Backend returned ${settingsRes.status}`)
      }

      const json = await settingsRes.json()
      setForm({
        classroom_name: json.classroom_name ?? '',
        electricity_tariff: json.electricity_tariff ?? '',
        power_light: json.power_light ?? '',
        power_fan: json.power_fan ?? '',
        power_monitor: json.power_monitor ?? '',
        alert_delay: json.alert_delay ?? '',
        camera_index: json.camera_index ?? '',
        person_confidence: json.person_confidence ?? '',
        appliance_confidence: json.appliance_confidence ?? '',
      })

      const healthOk = healthRes.ok
      let demoMode = null
      if (dashRes.ok) {
        const dashJson = await dashRes.json()
        demoMode = Boolean(dashJson.demo_mode)
      }
      setAppInfo({
        health: healthOk ? 'online' : 'degraded',
        demoMode,
      })

      setLoadError('')
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)

    const payload = {}
    for (const [key, val] of Object.entries(form)) {
      if (val === '' || val === null || val === undefined) continue
      if (NUMERIC_FIELDS.has(key)) {
        const parsed = Number(val)
        if (!Number.isNaN(parsed)) payload[key] = parsed
      } else {
        payload[key] = val
      }
    }

    try {
      const res = await fetch(apiUrl('/api/settings'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        throw new Error('Failed to save settings')
      }

      setFeedback({ type: 'success', text: 'Configuration saved and applied to active session.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Error saving settings.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading && !form.classroom_name && form.camera_index === '') {
    return (
      <div className="settings-page page-enter">
        <LoadingState label="Loading system configuration..." />
      </div>
    )
  }

  if (loadError && !form.classroom_name && form.camera_index === '') {
    return (
      <div className="settings-page page-enter">
        <ErrorState message={loadError} onRetry={fetchSettings} />
      </div>
    )
  }

  return (
    <div className="settings-page page-enter">
      <SectionHeader
        title="Settings"
        subtitle="Configure camera indexing, appliance power ratings, electricity tariff, and detection thresholds"
      />

      {feedback && (
        <div
          className={`settings-banner ${
            feedback.type === 'success' ? 'settings-banner--success' : 'settings-banner--error'
          }`}
          role="status"
        >
          {feedback.type === 'success' ? (
            <CheckCircleIcon size={17} />
          ) : (
            <AlertTriangleIcon size={17} />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="settings-form">
        <div className="settings-grid">
          {/* Camera Configuration */}
          <section className="settings-card">
            <div className="settings-card-header">
              <span className="settings-card-icon settings-card-icon--blue">
                <VideoIcon size={17} />
              </span>
              <div>
                <h2 className="settings-card-title">Camera Configuration</h2>
                <p className="settings-card-sub">Classroom label and OpenCV capture device index</p>
              </div>
            </div>
            <div className="settings-fields">
              <label className="settings-field">
                <span>Classroom Name</span>
                <input
                  name="classroom_name"
                  value={form.classroom_name}
                  onChange={handleChange}
                  placeholder="Default Classroom"
                />
              </label>
              <label className="settings-field">
                <span>Camera Index</span>
                <input
                  name="camera_index"
                  type="number"
                  min="0"
                  step="1"
                  value={form.camera_index}
                  onChange={handleChange}
                />
              </label>
            </div>
          </section>

          {/* Energy Configuration */}
          <section className="settings-card">
            <div className="settings-card-header">
              <span className="settings-card-icon settings-card-icon--emerald">
                <ZapIcon size={17} />
              </span>
              <div>
                <h2 className="settings-card-title">Energy Configuration</h2>
                <p className="settings-card-sub">Rated power draw (Watts) used for wastage calculation</p>
              </div>
            </div>
            <div className="settings-fields settings-fields--3col">
              <label className="settings-field">
                <span>Light Power (W)</span>
                <input
                  name="power_light"
                  type="number"
                  min="0"
                  step="1"
                  value={form.power_light}
                  onChange={handleChange}
                />
              </label>
              <label className="settings-field">
                <span>Fan Power (W)</span>
                <input
                  name="power_fan"
                  type="number"
                  min="0"
                  step="1"
                  value={form.power_fan}
                  onChange={handleChange}
                />
              </label>
              <label className="settings-field">
                <span>Monitor Power (W)</span>
                <input
                  name="power_monitor"
                  type="number"
                  min="0"
                  step="1"
                  value={form.power_monitor}
                  onChange={handleChange}
                />
              </label>
            </div>
          </section>

          {/* Electricity Tariff & Alert Delay */}
          <section className="settings-card">
            <div className="settings-card-header">
              <span className="settings-card-icon settings-card-icon--amber">
                <BellIcon size={17} />
              </span>
              <div>
                <h2 className="settings-card-title">Electricity Tariff & Alerts</h2>
                <p className="settings-card-sub">Billing rate per kWh and empty-room alert threshold</p>
              </div>
            </div>
            <div className="settings-fields settings-fields--2col">
              <label className="settings-field">
                <span>Electricity Tariff (₹/kWh)</span>
                <input
                  name="electricity_tariff"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.electricity_tariff}
                  onChange={handleChange}
                />
              </label>
              <label className="settings-field">
                <span>Alert Delay (seconds)</span>
                <input
                  name="alert_delay"
                  type="number"
                  min="1"
                  step="1"
                  value={form.alert_delay}
                  onChange={handleChange}
                />
              </label>
            </div>
          </section>

          {/* Detection Configuration */}
          <section className="settings-card">
            <div className="settings-card-header">
              <span className="settings-card-icon settings-card-icon--blue">
                <SettingsIcon size={17} />
              </span>
              <div>
                <h2 className="settings-card-title">Detection Configuration</h2>
                <p className="settings-card-sub">Confidence thresholds (0.00 – 1.00) for AI models</p>
              </div>
            </div>
            <div className="settings-fields settings-fields--2col">
              <label className="settings-field">
                <span>Person Confidence</span>
                <input
                  name="person_confidence"
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.person_confidence}
                  onChange={handleChange}
                />
              </label>
              <label className="settings-field">
                <span>Appliance Confidence</span>
                <input
                  name="appliance_confidence"
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.appliance_confidence}
                  onChange={handleChange}
                />
              </label>
            </div>
          </section>
        </div>

        <div className="settings-actions">
          <Button type="submit" variant="primary" loading={saving}>
            Save Configuration
          </Button>
        </div>
      </form>

      {/* Application Information */}
      <section className="settings-card settings-info-card">
        <div className="settings-card-header">
          <span className="settings-card-icon settings-card-icon--emerald">
            <ShieldLogoIcon size={17} />
          </span>
          <div>
            <h2 className="settings-card-title">Application Information</h2>
            <p className="settings-card-sub">Runtime diagnostics from backend services</p>
          </div>
        </div>
        <div className="settings-info-grid">
          <div className="settings-info-item">
            <span className="settings-info-label">Platform</span>
            <span className="settings-info-val">CampusGuardian AI</span>
          </div>
          <div className="settings-info-item">
            <span className="settings-info-label">Backend API</span>
            <StatusBadge
              label={appInfo.health === 'online' ? 'Connected' : 'Check Server'}
              tone={appInfo.health === 'online' ? 'success' : 'warning'}
            />
          </div>
          <div className="settings-info-item">
            <span className="settings-info-label">Person Detection</span>
            <StatusBadge label="YOLOv8 Real-Time" tone="info" />
          </div>
          <div className="settings-info-item">
            <span className="settings-info-label">Appliance Detection</span>
            <StatusBadge
              label={appInfo.demoMode ? 'Demo Mode' : 'Roboflow Inference'}
              tone={appInfo.demoMode ? 'info' : 'success'}
            />
          </div>
        </div>
      </section>
    </div>
  )
}

export default Settings
