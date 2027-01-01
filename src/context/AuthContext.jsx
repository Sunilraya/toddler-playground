import { createContext, useContext, useState, useEffect, useCallback } from 'react'

const DEFAULT_CONFIG = {
  upiId: '9027717308@kotak',
  upiPayeeName: 'Career Sprint Labs IT Solutions Private Limited',
  planPriceInr: 99,
  planDurationDays: 30,
  upiDeepLink:
    'upi://pay?pa=9027717308@kotak&pn=Career%20Sprint%20Labs%20IT%20Solutions%20Private%20Limited&am=99&cu=INR&tn=Kids%20Playground%2030%20Days',
}

const DEFAULT_AUTH = {
  authenticated: false,
  hasFullAccess: false,
  isLifetime: false,
  isDev: false,
  user: null,
  latestPayment: null,
  payments: [],
  redeemedCoupons: [],
}

const AuthContext = createContext(null)

async function apiRequest(url, options = {}) {
  let res
  try {
    res = await fetch(url, {
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      ...options,
    })
  } catch {
    throw new Error('Network error — please check your internet connection and try again.')
  }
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

function mapPayloadToAuthState(data) {
  return {
    authenticated: Boolean(data?.authenticated),
    hasFullAccess: Boolean(data?.hasFullAccess),
    isLifetime: Boolean(data?.isLifetime),
    isDev: Boolean(data?.isDev),
    user: data?.user || null,
    latestPayment: data?.latestPayment || null,
    payments: Array.isArray(data?.payments) ? data.payments : [],
    redeemedCoupons: Array.isArray(data?.redeemedCoupons) ? data.redeemedCoupons : [],
  }
}

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [authState, setAuthState] = useState(DEFAULT_AUTH)

  const refreshAuth = useCallback(async () => {
    try {
      const me = await apiRequest('/api/me')
      setAuthState(mapPayloadToAuthState(me))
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
        setAuthState(mapPayloadToAuthState(me))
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
    setAuthState(mapPayloadToAuthState(data))
    return data
  }, [])

  const register = useCallback(async ({ email, password, name }) => {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    })
    setAuthState(mapPayloadToAuthState(data))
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

  const redeemCoupon = useCallback(async (code) => {
    const data = await apiRequest('/api/coupons/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
    setAuthState(mapPayloadToAuthState(data))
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
        redeemCoupon,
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
