import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  ShieldLogoIcon,
  DashboardIcon,
  VideoIcon,
  ZapIcon,
  BellIcon,
  SettingsIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from './Icons'
import './Sidebar.css'

const Sidebar = ({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) => {
  const links = [
    { to: '/dashboard', label: 'Dashboard', icon: DashboardIcon },
    { to: '/live', label: 'Live Monitoring', icon: VideoIcon },
    { to: '/analytics', label: 'Energy Analytics', icon: ZapIcon },
    { to: '/alerts', label: 'Alerts', icon: BellIcon },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
  ]

  return (
    <aside
      className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''} ${
        mobileOpen ? 'sidebar--mobile-open' : ''
      }`}
      aria-label="Primary Navigation"
    >
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <div className="sidebar-logo" aria-hidden="true">
            <ShieldLogoIcon size={20} />
          </div>
          {!collapsed && (
            <div className="sidebar-brand-text">
              <span className="sidebar-brand-name">CampusGuardian</span>
              <span className="sidebar-brand-sub">AI Energy Platform</span>
            </div>
          )}
        </div>

        <button
          type="button"
          className="sidebar-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRightIcon size={16} /> : <ChevronLeftIcon size={16} />}
        </button>
      </div>

      <div className="sidebar-section-label">{!collapsed ? 'WORKSPACE' : '•••'}</div>

      <nav className="sidebar-nav">
        <ul className="sidebar-list">
          {links.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onCloseMobile}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`
                  }
                >
                  <span className="sidebar-link-icon">
                    <Icon size={18} />
                  </span>
                  {!collapsed && <span className="sidebar-link-label">{item.label}</span>}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-status-card" title="YOLOv8 Real-Time Engine">
          <span className="sidebar-status-dot" aria-hidden="true" />
          {!collapsed && (
            <div className="sidebar-status-text">
              <span className="sidebar-status-title">YOLOv8 Engine</span>
              <span className="sidebar-status-sub">Campus Monitoring</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
