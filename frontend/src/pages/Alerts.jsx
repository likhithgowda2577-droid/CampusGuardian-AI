import React, { useEffect, useState, useCallback } from 'react'
import { apiUrl, wsUrl } from '../utils/api'
import {
  SectionHeader,
  StatCard,
  StatusBadge,
  AlertCard,
  Button,
  LoadingState,
  EmptyState,
  ErrorState,
  getAlertSeverity,
} from '../components/ui'
import {
  BellIcon,
  AlertTriangleIcon,
  ZapIcon,
  RefreshIcon,
  CheckCircleIcon,
} from '../components/Icons'
import './Alerts.css'

const Alerts = () => {
  const [alerts, setAlerts] = useState([])
  const [filter, setFilter] = useState('all') // 'all' | 'critical' | 'warning'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/alerts'))
      if (!res.ok) {
        throw new Error(`Backend returned ${res.status}`)
      }
      const json = await res.json()
      setAlerts(Array.isArray(json) ? json : [])
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAlerts()

    const ws = new WebSocket(wsUrl('/ws/updates'))
    ws.onmessage = () => {
      fetchAlerts()
    }
    return () => ws.close()
  }, [fetchAlerts])

  if (loading && alerts.length === 0) {
    return (
      <div className="alerts-page page-enter">
        <LoadingState label="Loading energy wastage alerts..." />
      </div>
    )
  }

  if (error && alerts.length === 0) {
    return (
      <div className="alerts-page page-enter">
        <ErrorState message={error} onRetry={fetchAlerts} />
      </div>
    )
  }

  const criticalCount = alerts.filter((a) => getAlertSeverity(a).tone === 'danger').length
  const warningCount = alerts.length - criticalCount
  const totalWastedKwh = alerts.reduce((sum, a) => sum + Number(a.energy_wasted_kwh ?? 0), 0)
  const totalWastedCost = alerts.reduce((sum, a) => sum + Number(a.cost ?? 0), 0)

  const filteredAlerts = alerts.filter((a) => {
    if (filter === 'all') return true
    const sev = getAlertSeverity(a)
    if (filter === 'critical') return sev.tone === 'danger'
    if (filter === 'warning') return sev.tone === 'warning'
    return true
  })

  return (
    <div className="alerts-page page-enter">
      <SectionHeader
        title="Energy Wastage Alerts"
        subtitle="Automated alerts triggered when appliances remain active in unoccupied rooms"
        badge={
          <StatusBadge
            label={`${alerts.length} Total`}
            tone={alerts.length > 0 ? 'warning' : 'success'}
          />
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshIcon size={14} />}
            onClick={fetchAlerts}
          >
            Refresh
          </Button>
        }
      />

      <section className="alerts-summary-grid">
        <StatCard
          title="Total Alerts"
          value={alerts.length}
          subtitle="Most recent 100 events"
          icon={<BellIcon size={18} />}
          tone="blue"
        />
        <StatCard
          title="Critical Alerts"
          value={criticalCount}
          subtitle="High duration or high wastage"
          icon={<AlertTriangleIcon size={18} />}
          tone={criticalCount > 0 ? 'red' : 'default'}
        />
        <StatCard
          title="Warning Alerts"
          value={warningCount}
          subtitle="Moderate wastage events"
          icon={<AlertTriangleIcon size={18} />}
          tone={warningCount > 0 ? 'amber' : 'default'}
        />
        <StatCard
          title="Alerted Wastage"
          value={totalWastedKwh.toFixed(4)}
          unit="kWh"
          subtitle={`Total cost: ₹${totalWastedCost.toFixed(2)}`}
          icon={<ZapIcon size={18} />}
          tone="amber"
        />
      </section>

      <div className="alerts-toolbar">
        <div className="alerts-filters" role="tablist" aria-label="Filter alerts by severity">
          <button
            type="button"
            className={`alerts-filter-btn ${filter === 'all' ? 'alerts-filter-btn--active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({alerts.length})
          </button>
          <button
            type="button"
            className={`alerts-filter-btn ${filter === 'critical' ? 'alerts-filter-btn--active' : ''}`}
            onClick={() => setFilter('critical')}
          >
            Critical ({criticalCount})
          </button>
          <button
            type="button"
            className={`alerts-filter-btn ${filter === 'warning' ? 'alerts-filter-btn--active' : ''}`}
            onClick={() => setFilter('warning')}
          >
            Warning ({warningCount})
          </button>
        </div>
      </div>

      {filteredAlerts.length === 0 ? (
        <EmptyState
          icon={<CheckCircleIcon size={22} />}
          title="No alerts match this view"
          description={
            alerts.length === 0
              ? 'No energy wastage alerts have been recorded yet.'
              : 'Try switching the severity filter above to inspect other alerts.'
          }
        />
      ) : (
        <div className="alerts-list">
          {filteredAlerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </div>
  )
}

export default Alerts
