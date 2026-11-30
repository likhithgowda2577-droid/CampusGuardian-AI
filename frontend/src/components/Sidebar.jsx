import React from 'react'
import { NavLink } from 'react-router-dom'
import './Sidebar.css'

const Sidebar = () => {
  const links = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/live', label: 'Live Monitoring' },
    { to: '/analytics', label: 'Energy Analytics' },
    { to: '/alerts', label: 'Alerts' },
    { to: '/settings', label: 'Settings' },
  ]
  return (
    <nav className="sidebar">
      <h2 className="sidebar-title">CampusGuardian</h2>
      <ul className="sidebar-list">
        {links.map(l => (
          <li key={l.to}>
            <NavLink to={l.to} className={({ isActive }) => isActive ? 'active' : ''}>
              {l.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default Sidebar
