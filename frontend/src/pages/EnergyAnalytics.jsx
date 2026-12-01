import React, { useEffect, useState, useCallback } from 'react'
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
  Button,
  LoadingState,
  ErrorState,
} from '../components/ui'
import {
  ZapIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  RefreshIcon,
  ApplianceIcon,
} from '../components/Icons'
import './EnergyAnalytics.css'

const MAX_POINTS = 30

const AnalyticsTooltip = ({ active, payload, label }) => {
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

const EnergyAnalytics = () => {
  const [stats, setStats] = useState(null)
  const [liveEnergy, setLiveEnergy] = useState({})
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const pushSample = useCallback((dashJson) => {
    const energy = dashJson?.energy ?? {}
    setLiveEnergy(energy)
    setHistory((prev) => [
      ...prev.slice(-(MAX_POINTS - 1)),
      {
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        energy: Number(energy.energy_kwh ?? 0),
        wasted: Number(energy.wasted_energy_kwh ?? 0),
      },
    ])
  }, [])

  const fetchAll = useCallback(async () => {
    try {
      const [energyRes, dashRes] = await Promise.all([
        fetch(apiUrl('/api/energy')),
        fetch(apiUrl('/api/dashboard')),
      ])

      if (!energyRes.ok) {
        throw new Error(`Backend returned ${energyRes.status}`)
      }

      const energyJson = await energyRes.json()
      setStats(energyJson)

      if (dashRes.ok) {
        const dashJson = await dashRes.json()
        pushSample(dashJson)
      }

      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [pushSample])

  useEffect(() => {
    fetchAll()

    const ws = new WebSocket(wsUrl('/ws/updates'))
    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        pushSample(payload)
      } catch {
        // Ignore malformed messages
      }
    }

    const interval = setInterval(async () => {
      try {
        const [energyRes, dashRes] = await Promise.all([
          fetch(apiUrl('/api/energy')),
          fetch(apiUrl('/api/dashboard')),
        ])
        if (energyRes.ok) setStats(await energyRes.json())
        if (dashRes.ok) pushSample(await dashRes.json())
      } catch {
        // Keep existing state on transient errors
      }
    }, 5000)

    return () => {
      clearInterval(interval)
      ws.close()
    }
  }, [fetchAll, pushSample])

  if (loading && !stats) {
    return (
      <div className="analytics-page page-enter">
        <LoadingState label="Loading energy analytics..." />
      </div>
    )
  }

  if (error && !stats) {
    return (
      <div className="analytics-page page-enter">
        <ErrorState message={error} onRetry={fetchAll} />
      </div>
    )
  }

  const totalEnergy = Number(stats?.total_energy_kwh ?? 0)
  const totalWasted = Number(stats?.total_wasted_kwh ?? 0)
  const totalCost = Number(stats?.total_cost ?? 0)
  const totalWastedCost = Number(stats?.total_wasted_cost ?? 0)

  const efficiencyPct =
    totalEnergy > 0
      ? Math.max(0, Math.min(100, ((totalEnergy - totalWasted) / totalEnergy) * 100))
      : 100

  const perAppliance = liveEnergy?.per_appliance ?? {}
  const applianceNames = ['Light', 'Fan', 'Monitor']
  const breakdownData = applianceNames.map((name) => {
    const item = perAppliance[name] || {}
    return {
      name,
      status: item.status ?? 'N/A',
      powerWatts: Number(item.power_watts ?? 0),
      activeWatts: item.status === 'ON' ? Number(item.power_watts ?? 0) : 0,
      energyKwh: Number(item.energy_kwh ?? 0),
      wasted: Boolean(item.wasted),
    }
  })

  return (
    <div className="analytics-page page-enter">
      <SectionHeader
        title="Energy Analytics"
        subtitle="Cumulative consumption, wastage breakdown, and real-time efficiency metrics"
        badge={
          <StatusBadge
            label={`${efficiencyPct.toFixed(1)}% Efficiency`}
            tone={efficiencyPct >= 80 ? 'success' : efficiencyPct >= 50 ? 'warning' : 'danger'}
          />
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshIcon size={14} />}
            onClick={fetchAll}
          >
            Refresh
          </Button>
        }
      />

      <section className="analytics-stats-grid">
        <StatCard
          title="Total Energy Consumed"
          value={totalEnergy.toFixed(5)}
          unit="kWh"
          subtitle="Recorded across all sessions"
          icon={<ZapIcon size={18} />}
          tone="blue"
        />

        <StatCard
          title="Total Wasted Energy"
          value={totalWasted.toFixed(5)}
          unit="kWh"
          subtitle="Consumed during zero occupancy"
          icon={<AlertTriangleIcon size={18} />}
          tone={totalWasted > 0 ? 'red' : 'emerald'}
        />

        <StatCard
          title="Estimated Electricity Cost"
          value={`₹${totalCost.toFixed(2)}`}
          subtitle={`Wasted cost: ₹${totalWastedCost.toFixed(2)}`}
          icon={<span className="analytics-rupee">₹</span>}
          tone="amber"
        />

        <StatCard
          title="Energy Efficiency"
          value={`${efficiencyPct.toFixed(1)}%`}
          subtitle={
            efficiencyPct >= 80
              ? 'Strong utilization ratio'
              : 'Wastage impacting efficiency'
          }
          icon={<CheckCircleIcon size={18} />}
          tone={efficiencyPct >= 80 ? 'emerald' : 'amber'}
          badge={
            <StatusBadge
              label={efficiencyPct >= 80 ? 'Healthy' : 'Needs Attention'}
              tone={efficiencyPct >= 80 ? 'success' : 'warning'}
            />
          }
        />
      </section>

      <section className="analytics-charts-grid">
        <ChartCard
          title="Energy Trends Over Time"
          subtitle="Live consumption vs. wasted energy (kWh)"
          action={<StatusBadge label={`${history.length} points`} tone="neutral" />}
        >
          <div className="analytics-chart-box">
            <ResponsiveContainer width="100%" height={290}>
              <AreaChart data={history} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsEnergy" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="analyticsWasted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip content={<AnalyticsTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
                <Area
                  type="monotone"
                  dataKey="energy"
                  name="Consumption (kWh)"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#analyticsEnergy)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="wasted"
                  name="Wasted (kWh)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#analyticsWasted)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Appliance-Wise Power Breakdown"
          subtitle="Active wattage vs. configured power rating"
        >
          <div className="analytics-chart-box">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={breakdownData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip content={<AnalyticsTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
                <Bar
                  dataKey="activeWatts"
                  name="Active Draw (W)"
                  fill="#3b82f6"
                  radius={[6, 6, 0, 0]}
                  barSize={26}
                />
                <Bar
                  dataKey="powerWatts"
                  name="Rated Power (W)"
                  fill="#334155"
                  radius={[6, 6, 0, 0]}
                  barSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </section>

      <ChartCard
        title="Appliance Energy Breakdown"
        subtitle="Current per-appliance status, rated wattage, and wastage flag"
      >
        <div className="analytics-table-wrap">
          <table className="analytics-table">
            <thead>
              <tr>
                <th>Appliance</th>
                <th>Status</th>
                <th>Rated Power</th>
                <th>Current Draw</th>
                <th>Interval Energy</th>
                <th>Wastage State</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {breakdownData.map((row) => (
                <tr key={row.name}>
                  <td>
                    <div className="analytics-app-cell">
                      <span className="analytics-app-icon">
                        <ApplianceIcon name={row.name} size={16} />
                      </span>
                      <span>{row.name}</span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge
                      label={row.status}
                      tone={row.status === 'ON' ? 'success' : 'neutral'}
                    />
                  </td>
                  <td>{row.powerWatts} W</td>
                  <td>{row.activeWatts} W</td>
                  <td>{row.energyKwh.toFixed(6)} kWh</td>
                  <td>
                    <StatusBadge
                      label={row.wasted ? 'Wasting' : 'Normal'}
                      tone={row.wasted ? 'danger' : 'success'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  )
}

export default EnergyAnalytics
