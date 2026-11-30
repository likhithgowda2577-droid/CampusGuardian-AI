import React, { useEffect, useState } from 'react'
import './Settings.css'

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
    appliance_confidence: ''
  })
  const [message, setMessage] = useState('')

  const fetchSettings = async () => {
    const res = await fetch('/api/settings')
    const json = await res.json()
    setForm({
      classroom_name: json.classroom_name || '',
      electricity_tariff: json.electricity_tariff || '',
      power_light: json.power_light || '',
      power_fan: json.power_fan || '',
      power_monitor: json.power_monitor || '',
      alert_delay: json.alert_delay || '',
      camera_index: json.camera_index || '',
      person_confidence: json.person_confidence || '',
      appliance_confidence: json.appliance_confidence || ''
    })
  }

  useEffect(() => {
    fetchSettings()
  }, [])

  const handleChange = e => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    const payload = {}
    for (const key in form) {
      const v = form[key]
      if (v !== '' && v !== null) payload[key] = Number(v) || v
    }
    const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    if (res.ok) setMessage('Settings saved')
    else setMessage('Error saving settings')
  }

  return (
    <div className="settings">
      <h1>Settings</h1>
      {message && <p>{message}</p>}
      <form onSubmit={handleSubmit} className="settings-form">
        <label>Classroom Name
          <input name="classroom_name" value={form.classroom_name} onChange={handleChange} />
        </label>
        <label>Electricity Tariff (₹/kWh)
          <input name="electricity_tariff" type="number" step="0.01" value={form.electricity_tariff} onChange={handleChange} />
        </label>
        <label>Light Power (W)
          <input name="power_light" type="number" value={form.power_light} onChange={handleChange} />
        </label>
        <label>Fan Power (W)
          <input name="power_fan" type="number" value={form.power_fan} onChange={handleChange} />
        </label>
        <label>Monitor Power (W)
          <input name="power_monitor" type="number" value={form.power_monitor} onChange={handleChange} />
        </label>
        <label>Alert Delay (s)
          <input name="alert_delay" type="number" value={form.alert_delay} onChange={handleChange} />
        </label>
        <label>Camera Index
          <input name="camera_index" type="number" value={form.camera_index} onChange={handleChange} />
        </label>
        <label>Person Confidence (0‑1)
          <input name="person_confidence" type="number" step="0.01" value={form.person_confidence} onChange={handleChange} />
        </label>
        <label>Appliance Confidence (0‑1)
          <input name="appliance_confidence" type="number" step="0.01" value={form.appliance_confidence} onChange={handleChange} />
        </label>
        <button type="submit">Save</button>
      </form>
    </div>
  )
}

export default Settings
