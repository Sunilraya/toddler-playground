import { createContext, useContext, useState, useEffect, useCallback } from 'react'

const DEFAULT_CONFIG = {
  upiId: 'sunilraya19-1@okicici',
  upiPayeeName: 'Sunil Raya',
  planPriceInr: 99,
  planDurationDays: 30,
  upiDeepLink:
    'upi://pay?pa=sunilraya19-1@okicici&pn=Sunil%20Raya&am=99&cu=INR&tn=Kids%20Playground%2030%20Days',
}

const DEFAULT_AUTH = {
  authenticated: false,
  hasFullAccess: false,
  isDev: false,
  devCodeHint: null,
  user: null,
  latestPayment: null,
  payments: [],
}

const AuthContext = createContext(null)

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
  })
  const contentType = res.headers.get('content-type') || ''
  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`)
  }
  if (!contentType.includes('application/json') || data === null) {
    throw new Error(
      `Backend API unreachable (HTTP ${res.status}). Check that kids-api is running and Nginx proxies /api/ to 127.0.0.1:4000.`
    )
  }
  return data
}

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [authState, setAuthState] = useState(DEFAULT_AUTH)

  const refreshAuth = useCallback(async () => {
    try {
      const me = await apiRequest('/api/me')
      setAuthState({
        authenticated: Boolean(me.authenticated),
        hasFullAccess: Boolean(me.hasFullAccess),
        isDev: Boolean(me.isDev),
        devCodeHint: me.devCodeHint || null,
        user: me.user || null,
        latestPayment: me.latestPayment || null,
        payments: Array.isArray(me.payments) ? me.payments : [],
      })
      return me
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [cfg, me] = await Promise.all([
          apiRequest('/api/config').catch(() => DEFAULT_CONFIG),
          apiRequest('/api/me').catch(() => DEFAULT_AUTH),
        ])
        if (!active) return
        if (cfg?.upiId) setConfig(cfg)
        setAuthState({
          authenticated: Boolean(me.authenticated),
          hasFullAccess: Boolean(me.hasFullAccess),
          isDev: Boolean(me.isDev),
          devCodeHint: me.devCodeHint || null,
          user: me.user || null,
          latestPayment: me.latestPayment || null,
          payments: Array.isArray(me.payments) ? me.payments : [],
        })
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onFocus = () => {
      refreshAuth()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshAuth])

  const login = useCallback(async ({ email, password }) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setAuthState({
      authenticated: Boolean(data.authenticated),
      hasFullAccess: Boolean(data.hasFullAccess),
      isDev: Boolean(data.isDev),
      devCodeHint: data.devCodeHint || null,
      user: data.user || null,
      latestPayment: data.latestPayment || null,
      payments: Array.isArray(data.payments) ? data.payments : [],
    })
    return data
  }, [])

  const register = useCallback(async ({ email, password, name }) => {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    })
    setAuthState({
      authenticated: Boolean(data.authenticated),
      hasFullAccess: Boolean(data.hasFullAccess),
      isDev: Boolean(data.isDev),
      devCodeHint: data.devCodeHint || null,
      user: data.user || null,
      latestPayment: data.latestPayment || null,
      payments: Array.isArray(data.payments) ? data.payments : [],
    })
    return data
  }, [])

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' })
    setAuthState(DEFAULT_AUTH)
  }, [])

  const submitPayment = useCallback(async ({ utr, payerName, payerUpi, notes }) => {
    const data = await apiRequest('/api/payments/submit', {
      method: 'POST',
      body: JSON.stringify({ utr, payerName, payerUpi, notes }),
    })
    setAuthState((prev) => ({
      ...prev,
      latestPayment: data.latestPayment || data.payment || prev.latestPayment,
      payments: Array.isArray(data.payments) ? data.payments : prev.payments,
    }))
    return data
  }, [])

  const redeemDevCode = useCallback(async (code) => {
    const data = await apiRequest('/api/auth/redeem-code', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
    setAuthState({
      authenticated: Boolean(data.authenticated),
      hasFullAccess: Boolean(data.hasFullAccess),
      isDev: Boolean(data.isDev),
      devCodeHint: data.devCodeHint || null,
      user: data.user || null,
      latestPayment: data.latestPayment || null,
      payments: Array.isArray(data.payments) ? data.payments : [],
    })
    return data
  }, [])

  return (
    <AuthContext.Provider
      value={{
        loading,
        config,
        ...authState,
        refreshAuth,
        login,
        register,
        logout,
        submitPayment,
        redeemDevCode,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
