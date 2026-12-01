import React from 'react'
import { AlertTriangleIcon, ClockIcon, RefreshIcon, ApplianceIcon } from './Icons'
import './ui.css'

export const StatusBadge = ({ label, tone = 'neutral', pulse = false, className = '' }) => (
  <span className={`cg-badge cg-badge--${tone} ${className}`}>
    {pulse && (
      <span className="cg-badge-dot-wrap" aria-hidden="true">
        <span className="cg-badge-dot-ping" />
        <span className="cg-badge-dot" />
      </span>
    )}
    {!pulse && <span className="cg-badge-dot-static" aria-hidden="true" />}
    <span>{label}</span>
  </span>
)

export const SectionHeader = ({ title, subtitle, badge, actions }) => (
  <header className="cg-section-header">
    <div className="cg-section-header-main">
      <div className="cg-section-title-row">
        <h1 className="cg-section-title">{title}</h1>
        {badge}
      </div>
      {subtitle && <p className="cg-section-subtitle">{subtitle}</p>}
    </div>
    {actions && <div className="cg-section-actions">{actions}</div>}
  </header>
)

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={`cg-btn cg-btn--${variant} cg-btn--${size} ${className}`}
    {...props}
  >
    {loading ? (
      <span className="cg-spinner cg-spinner--sm" aria-hidden="true" />
    ) : (
      icon && <span className="cg-btn-icon">{icon}</span>
    )}
    <span>{children}</span>
  </button>
)

export const StatCard = ({
  title,
  value,
  unit,
  subtitle,
  icon,
  tone = 'default',
  badge,
}) => (
  <div className={`cg-stat-card cg-stat-card--${tone}`}>
    <div className="cg-stat-card-top">
      <span className="cg-stat-label">{title}</span>
      {icon && <span className={`cg-stat-icon cg-stat-icon--${tone}`}>{icon}</span>}
    </div>
    <div className="cg-stat-value-row">
      <span className="cg-stat-value tabular-nums">{value}</span>
      {unit && <span className="cg-stat-unit">{unit}</span>}
    </div>
    {(subtitle || badge) && (
      <div className="cg-stat-footer">
        {subtitle && <span className="cg-stat-subtitle">{subtitle}</span>}
        {badge}
      </div>
    )}
  </div>
)

export const ChartCard = ({ title, subtitle, action, children, className = '' }) => (
  <section className={`cg-card cg-chart-card ${className}`}>
    <div className="cg-card-header">
      <div>
        <h2 className="cg-card-title">{title}</h2>
        {subtitle && <p className="cg-card-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="cg-card-action">{action}</div>}
    </div>
    <div className="cg-card-body">{children}</div>
  </section>
)

export const getAlertSeverity = (alert) => {
  const wasted = Number(alert?.energy_wasted_kwh ?? 0)
  const duration = Number(alert?.duration_seconds ?? 0)
  if (wasted >= 0.01 || duration >= 180) {
    return { label: 'Critical', tone: 'danger' }
  }
  return { label: 'Warning', tone: 'warning' }
}

export const AlertCard = ({ alert, compact = false }) => {
  const severity = getAlertSeverity(alert)
  const formattedTime = alert?.timestamp
    ? new Date(alert.timestamp).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: compact ? undefined : '2-digit',
      })
    : 'Unknown time'

  return (
    <article className={`cg-alert-card cg-alert-card--${severity.tone} ${compact ? 'cg-alert-card--compact' : ''}`}>
      <div className="cg-alert-card-left">
        <div className={`cg-alert-icon cg-alert-icon--${severity.tone}`}>
          <ApplianceIcon name={alert?.appliance} size={18} />
        </div>
        <div className="cg-alert-content">
          <div className="cg-alert-top">
            <span className="cg-alert-appliance">{alert?.appliance || 'Appliance'}</span>
            <StatusBadge label={severity.label} tone={severity.tone} />
            {alert?.classroom && <span className="cg-alert-classroom">{alert.classroom}</span>}
          </div>
          <p className="cg-alert-explanation">
            {alert?.explanation || `${alert?.appliance} left ${alert?.status || 'ON'} with ${alert?.occupancy ?? 0} occupants`}
          </p>
          <div className="cg-alert-meta tabular-nums">
            <span className="cg-alert-meta-item">
              <ClockIcon size={13} />
              {formattedTime}
            </span>
            <span>Occupancy: {alert?.occupancy ?? 0}</span>
            <span>Duration: {alert?.duration_seconds ?? 0}s</span>
          </div>
        </div>
      </div>
      <div className="cg-alert-metrics tabular-nums">
        <div className="cg-alert-metric">
          <span className="cg-alert-metric-label">Wasted</span>
          <span className="cg-alert-metric-val">{Number(alert?.energy_wasted_kwh ?? 0).toFixed(4)} kWh</span>
        </div>
        <div className="cg-alert-metric">
          <span className="cg-alert-metric-label">Cost</span>
          <span className="cg-alert-metric-val cg-alert-metric-cost">₹{Number(alert?.cost ?? 0).toFixed(2)}</span>
        </div>
      </div>
    </article>
  )
}

export const LoadingState = ({ label = 'Loading data...' }) => (
  <div className="cg-state-box">
    <span className="cg-spinner" aria-hidden="true" />
    <p className="cg-state-title">{label}</p>
  </div>
)

export const EmptyState = ({ icon, title, description, action }) => (
  <div className="cg-state-box">
    <div className="cg-state-icon">{icon || <AlertTriangleIcon size={22} />}</div>
    <p className="cg-state-title">{title}</p>
    {description && <p className="cg-state-desc">{description}</p>}
    {action && <div className="cg-state-action">{action}</div>}
  </div>
)

export const ErrorState = ({ message, onRetry }) => (
  <div className="cg-state-box cg-state-box--error">
    <div className="cg-state-icon cg-state-icon--error">
      <AlertTriangleIcon size={22} />
    </div>
    <p className="cg-state-title">Unable to connect to backend</p>
    <p className="cg-state-desc">{message || 'Please ensure the FastAPI server is running on port 8000.'}</p>
    {onRetry && (
      <div className="cg-state-action">
        <Button variant="secondary" size="sm" icon={<RefreshIcon size={14} />} onClick={onRetry}>
          Retry Connection
        </Button>
      </div>
    )}
  </div>
)
