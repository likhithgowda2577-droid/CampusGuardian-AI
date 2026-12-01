import React from 'react'

const defaultProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

export const ShieldLogoIcon = ({ size = 22, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M12 2.5 4.5 5.8v5.7c0 5.1 3.2 9.4 7.5 10.9 4.3-1.5 7.5-5.8 7.5-10.9V5.8L12 2.5Z" />
    <path d="m13 8.5-3 4h3.5l-2.5 4" />
  </svg>
)

export const DashboardIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <rect x="3" y="3" width="8" height="9" rx="2" />
    <rect x="13" y="3" width="8" height="5" rx="2" />
    <rect x="13" y="10" width="8" height="11" rx="2" />
    <rect x="3" y="14" width="8" height="7" rx="2" />
  </svg>
)

export const VideoIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <rect x="2.5" y="6" width="13.5" height="12" rx="2.5" />
    <path d="m16 10 5.5-3v10L16 14v-4Z" />
  </svg>
)

export const ZapIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />
  </svg>
)

export const BellIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5" />
    <path d="M10.3 20a1.94 1.94 0 0 0 3.4 0" />
  </svg>
)

export const SettingsIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
)

export const UsersIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

export const LightbulbIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
    <path d="M9 18h6" />
    <path d="M10 22h4" />
  </svg>
)

export const FanIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M12 12c-2.5-3-1-7 2-7 3 0 3.5 3 1 5" />
    <path d="M12 12c3 2.5 7 1 7-2 0-3-3-3.5-5-1" />
    <path d="M12 12c2.5 3 1 7-2 7-3 0-3.5-3-1-5" />
    <path d="M12 12c-3-2.5-7-1-7 2 0 3 3 3.5 5 1" />
    <circle cx="12" cy="12" r="1.5" />
  </svg>
)

export const MonitorIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <rect x="2" y="3.5" width="20" height="13.5" rx="2" />
    <path d="M8 21h8" />
    <path d="M12 17v4" />
  </svg>
)

export const AlertTriangleIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="m10.29 3.86-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.71-3.14l-8-14a2 2 0 0 0-3.42 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </svg>
)

export const ActivityIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
  </svg>
)

export const PlayIcon = ({ size = 16, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
  </svg>
)

export const SquareIcon = ({ size = 14, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor" stroke="none" />
  </svg>
)

export const RefreshIcon = ({ size = 16, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </svg>
)

export const CheckCircleIcon = ({ size = 18, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <circle cx="12" cy="12" r="9.5" />
    <path d="m8.5 12.5 2.5 2.5 5-5.5" />
  </svg>
)

export const ClockIcon = ({ size = 16, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 7v5l3 2" />
  </svg>
)

export const ChevronLeftIcon = ({ size = 16, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="m15 18-6-6 6-6" />
  </svg>
)

export const ChevronRightIcon = ({ size = 16, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="m9 18 6-6-6-6" />
  </svg>
)

export const MenuIcon = ({ size = 20, className = '' }) => (
  <svg {...defaultProps} width={size} height={size} className={className}>
    <path d="M4 6h16" />
    <path d="M4 12h16" />
    <path d="M4 18h16" />
  </svg>
)

export const ApplianceIcon = ({ name, size = 18, className = '' }) => {
  const lower = (name || '').toLowerCase()
  if (lower.includes('light')) return <LightbulbIcon size={size} className={className} />
  if (lower.includes('fan')) return <FanIcon size={size} className={className} />
  if (lower.includes('monitor')) return <MonitorIcon size={size} className={className} />
  return <ZapIcon size={size} className={className} />
}
