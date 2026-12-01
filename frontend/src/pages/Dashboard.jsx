import React, { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { apiUrl, wsUrl } from '../utils/api'
import {
  SectionHeader,
  StatCard,
  StatusBadge,
  ChartCard,
  AlertCard,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../components/ui'
import {
  UsersIcon,
  ZapIcon,
  AlertTriangleIcon,
  ActivityIcon,
  BellIcon,
  ApplianceIcon,
  CheckCircleIcon,
} from '../components/Icons'
import './Dashboard.css'

const MAX_TREND_POINTS = 24

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="cg-tooltip">
      <div className="cg-tooltip-label">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="cg-tooltip-row">
          <span className="cg-tooltip-dot" style={{ background: entry.color }} />
          <span className="cg-tooltip-name">{entry.name}:</span>
          <span className="cg-tooltip-val tabular-nums">{entry.value}</span>
        </div>
      ))}
    </div>
  )
}

const Dashboard = () => {
  const [data, setData] = useState(null)
  const [totals, setTotals] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [trend, setTrend] = useState([])
  const [wsConnected, setWsConnected] = useState(false)
  const [error, setError] = useState(null)

  const appendTrendPoint = useCallback((payload) => {
    const energy = payload?.energy ?? {}
    const point = {
      time: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      consumption: Number(energy.energy_kwh ?? 0),
      wasted: Number(energy.wasted_energy_kwh ?? 0),
      occupancy: Number(payload?.occupancy ?? 0),
    }
    setTrend((prev) => [...prev.slice(-(MAX_TREND_POINTS - 1)), point])
  }, [])

  const fetchAll = useCallback(async () => {
    try {
      const [dashRes, energyRes, alertsRes] = await Promise.all([
        fetch(apiUrl('/api/dashboard')),
        fetch(apiUrl('/api/energy')),
        fetch(apiUrl('/api/alerts')),
      ])

      if (!dashRes.ok) {
        throw new Error(`Backend returned ${dashRes.status}`)
      }

      const dashJson = await dashRes.json()
      setData(dashJson)
      appendTrendPoint(dashJson)

      if (energyRes.ok) {
        setTotals(await energyRes.json())
      }
      if (alertsRes.ok) {
        const alertsJson = await alertsRes.json()
        setAlerts(Array.isArray(alertsJson) ? alertsJson : [])
      }

      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [appendTrendPoint])

  useEffect(() => {
    fetchAll()

    const ws = new WebSocket(wsUrl('/ws/updates'))

    ws.onopen = () => setWsConnected(true)
    ws.onclose = () => setWsConnected(false)
    ws.onerror = () => setWsConnected(false)

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        setData(payload)
        appendTrendPoint(payload)
        setError(null)
      } catch (err) {
        console.error('WebSocket parse error:', err)
      }
    }

    const periodicRefresh = setInterval(async () => {
      try {
        const [energyRes, alertsRes] = await Promise.all([
          fetch(apiUrl('/api/energy')),
          fetch(apiUrl('/api/alerts')),
        ])
        if (energyRes.ok) setTotals(await energyRes.json())
        if (alertsRes.ok) {
          const alertsJson = await alertsRes.json()
          setAlerts(Array.isArray(alertsJson) ? alertsJson : [])
        }
      } catch {
        // Ignore transient background refresh errors
      }
    }, 10000)

    return () => {
      clearInterval(periodicRefresh)
      ws.close()
    }
  }, [fetchAll, appendTrendPoint])

  if (error && !data) {
    return (
      <div className="dashboard page-enter">
        <ErrorState message={error} onRetry={fetchAll} />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="dashboard page-enter">
        <LoadingState label="Connecting to CampusGuardian AI telemetry..." />
      </div>
    )
  }

  const occupancy = data.occupancy ?? 0
  const appliances = data.appliances ?? {}
  const energy = data.energy ?? {}
  const perAppliance = energy.per_appliance ?? {}
  const demoMode = Boolean(data.demo_mode)

  const applianceNames = ['Light', 'Fan', 'Monitor']
  const applianceList = applianceNames.map((name) => {
    const info = appliances[name] || {}
    const per = perAppliance[name] || {}
    const status = info.status ?? per.status ?? 'N/A'
    return {
      name,
      status,
      isOn: status === 'ON',
      powerWatts: Number(per.power_watts ?? 0),
      energyKwh: Number(per.energy_kwh ?? 0),
      wasted: Boolean(per.wasted),
    }
  })

  const activeAppliancesCount = applianceList.filter((a) => a.isOn).length
  const totalPowerWatts = Number(energy.total_power_watts ?? 0)
  const wastedKwh = Number(energy.wasted_energy_kwh ?? 0)
  const energyKwh = Number(energy.energy_kwh ?? 0)
  const estimatedCost = Number(totals?.total_cost ?? energy.cost ?? 0)
  const wastedCost = Number(totals?.total_wasted_cost ?? energy.wasted_cost ?? 0)
  const isWasting = wastedKwh > 0 || (occupancy === 0 && activeAppliancesCount > 0)

  const applianceChartData = applianceList.map((item) => ({
    name: item.name,
    power: item.isOn ? item.powerWatts : 0,
    rated: item.powerWatts,
  }))

  const recentAlerts = alerts.slice(0, 4)

  return (
    <div className="dashboard page-enter">
      <SectionHeader
        title="Campus Energy Overview"
        subtitle="Real-time occupancy intelligence, appliance load, and energy wastage telemetry"
        badge={
          <div className="dash-badges">
            <StatusBadge
              label={wsConnected ? 'Monitoring Active' : 'Polling Standby'}
              tone={wsConnected ? 'success' : 'neutral'}
              pulse={wsConnected}
            />
            <StatusBadge
              label={demoMode ? 'Demo Mode (Appliances)' : 'AI Inference Active'}
              tone={demoMode ? 'info' : 'success'}
            />
          </div>
        }
        actions={
          <Link to="/live" className="dash-live-link">
            Open Live Feed →
          </Link>
        }
      />

      {/* 5 Summary Stat Cards */}
      <section className="dash-stats-grid" aria-label="Key Metrics">
        <StatCard
          title="Total Occupancy"
          value={occupancy}
          unit={occupancy === 1 ? 'person' : 'people'}
          subtitle="YOLOv8 real-time detection"
          icon={<UsersIcon size={18} />}
          tone={occupancy > 0 ? 'blue' : 'default'}
        />

        <StatCard
          title="Active Appliances"
          value={`${activeAppliancesCount} / ${applianceNames.length}`}
          unit="ON"
          subtitle={`${totalPowerWatts.toFixed(0)} W active load`}
          icon={<ActivityIcon size={18} />}
          tone={activeAppliancesCount > 0 ? 'emerald' : 'default'}
        />

        <StatCard
          title="Energy Consumption"
          value={Number(totals?.total_energy_kwh ?? energyKwh).toFixed(4)}
          unit="kWh"
          subtitle={`Current rate: ${energyKwh.toFixed(5)} kWh/s`}
          icon={<ZapIcon size={18} />}
          tone="blue"
        />

        <StatCard
          title="Wasted Energy"
          value={Number(totals?.total_wasted_kwh ?? wastedKwh).toFixed(4)}
          unit="kWh"
          subtitle={isWasting ? 'Unoccupied room load detected' : 'No active wastage'}
          icon={<AlertTriangleIcon size={18} />}
          tone={isWasting ? 'red' : 'emerald'}
          badge={
            <StatusBadge
              label={isWasting ? 'Wasting' : 'Optimal'}
              tone={isWasting ? 'danger' : 'success'}
            />
          }
        />

        <StatCard
          title="Estimated Cost"
          value={`₹${estimatedCost.toFixed(2)}`}
          subtitle={`Wasted cost: ₹${wastedCost.toFixed(2)}`}
          icon={<span className="dash-rupee-icon">₹</span>}
          tone="amber"
        />
      </section>

      {/* Main Analytics Charts */}
      <section className="dash-charts-grid">
        <ChartCard
          title="Energy Consumption & Wastage Trend"
          subtitle="Live telemetry stream (kWh per interval)"
          action={
            <StatusBadge
              label={`${trend.length} samples`}
              tone="neutral"
            />
          }
        >
          <div className="dash-chart-wrap">
            <ResponsiveContainer width="100%" height={270}>
              <AreaChart data={trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradConsumption" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradWasted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
                <Area
                  type="monotone"
                  dataKey="consumption"
                  name="Consumption (kWh)"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#gradConsumption)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="wasted"
                  name="Wasted (kWh)"
                  stroke="#ef4444"
                  strokeWidth={2}
                  fill="url(#gradWasted)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Appliance-Wise Load"
          subtitle="Active power draw vs configured rating (Watts)"
        >
          <div className="dash-chart-wrap">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={applianceChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
                <Bar
                  dataKey="power"
                  name="Active Power (W)"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  barSize={28}
                />
                <Bar
                  dataKey="rated"
                  name="Rated Power (W)"
                  fill="#334155"
                  radius={[6, 6, 0, 0]}
                  barSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </section>

      {/* Bottom Grid: Appliance & Occupancy Status + Recent Alerts */}
      <section className="dash-bottom-grid">
        <ChartCard
          title="Occupancy & Appliance Status"
          subtitle="Current room state and individual device telemetry"
          action={
            <StatusBadge
              label={occupancy > 0 ? `${occupancy} Present` : 'Room Empty'}
              tone={occupancy > 0 ? 'info' : 'warning'}
            />
          }
        >
          <div className="dash-appliances-list">
            {applianceList.map((item) => (
              <div
                key={item.name}
                className={`dash-appliance-row ${item.wasted ? 'dash-appliance-row--wasted' : ''}`}
              >
                <div className="dash-appliance-left">
                  <div
                    className={`dash-appliance-icon ${
                      item.isOn ? 'dash-appliance-icon--on' : ''
                    }`}
                  >
                    <ApplianceIcon name={item.name} size={18} />
                  </div>
                  <div>
                    <div className="dash-appliance-name">{item.name}</div>
                    <div className="dash-appliance-meta tabular-nums">
                      {item.powerWatts > 0 ? `${item.powerWatts} W rating` : 'Configured device'}
                      {item.wasted ? ' • Wastage active' : ''}
                    </div>
                  </div>
                </div>
                <StatusBadge
                  label={item.status}
                  tone={item.wasted ? 'danger' : item.isOn ? 'success' : 'neutral'}
                />
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Recent Alerts"
          subtitle="Latest energy wastage events recorded by the backend"
          action={
            <Link to="/alerts" className="dash-view-all">
              View All ({alerts.length})
            </Link>
          }
        >
          {recentAlerts.length === 0 ? (
            <EmptyState
              icon={<CheckCircleIcon size={22} />}
              title="No active wastage alerts"
              description="Everything looks efficient. Alerts appear automatically when appliances remain ON in an empty room."
            />
          ) : (
            <div className="dash-alerts-list">
              {recentAlerts.map((alert) => (
                <AlertCard key={alert.id} alert={alert} compact />
              ))}
            </div>
          )}
        </ChartCard>
      </section>
    </div>
  )
}

export default Dashboard
