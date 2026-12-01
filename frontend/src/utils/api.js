const DEFAULT_API_BASE = 'http://127.0.0.1:8000'

export const API_BASE = import.meta.env.VITE_API_URL || DEFAULT_API_BASE

export const WS_BASE = API_BASE.replace(/^http/, 'ws')

export const apiUrl = (path) => `${API_BASE}${path}`

export const wsUrl = (path) => `${WS_BASE}${path}`
