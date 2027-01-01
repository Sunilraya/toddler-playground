import { useState, useEffect, useCallback, useMemo } from 'react'

async function adminFetch(url, options = {}) {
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

function formatDateTime(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

const COUPON_TYPE_OPTIONS = [
  { id: 'days_30', label: '+30 Days Free', icon: '📅' },
  { id: 'days_365', label: '+1 Year Free', icon: '🗓️' },
  { id: 'lifetime', label: 'All-Time Lifetime', icon: '🌟' },
]

export default function AdminPortal({ onBackHome }) {
  const [checkingSession, setCheckingSession] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [configured, setConfigured] = useState(true)
  const [adminPassword, setAdminPassword] = useState('')
  const [showAdminPassword, setShowAdminPassword] = useState(false)
  const [copiedCode, setCopiedCode] = useState('')

  const [tab, setTab] = useState('payments') // payments | coupons | users | audit
  const [paymentFilter, setPaymentFilter] = useState('pending') // pending | all
  const [userSearch, setUserSearch] = useState('')

  const [overview, setOverview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [noticeMsg, setNoticeMsg] = useState('')

  // Direct email activation form
  const [directEmail, setDirectEmail] = useState('')
  const [directGrantType, setDirectGrantType] = useState('30') // '30' | '365' | 'lifetime'
  const [directNote, setDirectNote] = useState('')

  // Coupon creation form
  const [couponBenefitType, setCouponBenefitType] = useState('days_30')
  const [couponCodeInput, setCouponCodeInput] = useState('')
  const [couponLabel, setCouponLabel] = useState('')
  const [couponMaxUses, setCouponMaxUses] = useState('')
  const [newlyCreatedCoupon, setNewlyCreatedCoupon] = useState(null)

  const loadOverview = useCallback(async () => {
    const data = await adminFetch('/api/admin/overview')
    setOverview(data)
    return data
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
    let active = true
    ;(async () => {
      try {
        const session = await adminFetch('/api/admin/session')
        if (!active) return
        setConfigured(session.configured !== false)
        if (session.isAdmin) {
          setIsAdmin(true)
          await loadOverview()
        }
      } catch (err) {
        if (active) setErrorMsg(err.message)
      } finally {
        if (active) setCheckingSession(false)
      }
    })()
    return () => {
      active = false
    }
  }, [loadOverview])

  const handleAdminLogin = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      await adminFetch('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password: adminPassword }),
      })
      setAdminPassword('')
      setIsAdmin(true)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err.message || 'Admin login failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleAdminLogout = async () => {
    setBusy(true)
    try {
      await adminFetch('/api/admin/logout', { method: 'POST' })
      setIsAdmin(false)
      setOverview(null)
    } finally {
      setBusy(false)
    }
  }

  const handleRefresh = async () => {
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      await loadOverview()
      setNoticeMsg('Refreshed from database.')
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleApprovePayment = async (paymentId) => {
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      const res = await adminFetch('/api/admin/payments/approve', {
        method: 'POST',
        body: JSON.stringify({ paymentId, durationDays: 30 }),
      })
      await loadOverview()
      setNoticeMsg(`Approved payment #${paymentId} — ${res.user?.email} active for 30 days!`)
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleRejectPayment = async (paymentId) => {
    const reason = window.prompt(
      'Optional rejection note shown to user:',
      'UTR could not be matched in Kotak company statement'
    )
    if (reason === null) return
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      await adminFetch('/api/admin/payments/reject', {
        method: 'POST',
        body: JSON.stringify({ paymentId, adminNote: reason }),
      })
      await loadOverview()
      setNoticeMsg(`Rejected payment #${paymentId}.`)
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleDirectActivate = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      const isLifetime = directGrantType === 'lifetime'
      const durationDays = isLifetime ? 30 : Number(directGrantType) || 30
      const res = await adminFetch('/api/admin/users/activate', {
        method: 'POST',
        body: JSON.stringify({
          email: directEmail,
          durationDays,
          isLifetime,
          note: directNote,
        }),
      })
      await loadOverview()
      setDirectEmail('')
      setDirectNote('')
      if (res.mode === 'preapproved_email') {
        setNoticeMsg(
          res.isLifetime
            ? `Pre-approved ${res.email} for Lifetime Access (activates automatically on signup).`
            : `Pre-approved ${res.email} for +${res.durationDays} days (activates automatically on signup).`
        )
      } else {
        setNoticeMsg(
          res.user?.isLifetime
            ? `Activated ${res.user.email} for All-Time Lifetime Access!`
            : `Activated ${res.user?.email} (${res.user?.daysRemaining} days remaining).`
        )
      }
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleQuickGrant = async (email, days, isLifetime = false) => {
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      const res = await adminFetch('/api/admin/users/activate', {
        method: 'POST',
        body: JSON.stringify({
          email,
          durationDays: days,
          isLifetime,
          note: isLifetime ? 'Admin Lifetime Grant' : `Quick admin +${days}d grant`,
        }),
      })
      await loadOverview()
      setNoticeMsg(
        isLifetime
          ? `Granted All-Time Lifetime Access to ${email}.`
          : `Extended ${res.user?.email || email} by +${days} days.`
      )
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleDeactivateEmail = async (email) => {
    if (!window.confirm(`Revoke access for ${email}?`)) return
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      await adminFetch('/api/admin/users/deactivate', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      await loadOverview()
      setNoticeMsg(`Access revoked for ${email}.`)
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleCreateCoupon = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setNoticeMsg('')
    setNewlyCreatedCoupon(null)
    setBusy(true)
    try {
      const res = await adminFetch('/api/admin/coupons/create', {
        method: 'POST',
        body: JSON.stringify({
          benefitType: couponBenefitType,
          customCode: couponCodeInput.trim() || undefined,
          label: couponLabel.trim() || undefined,
          maxUses: couponMaxUses.trim() === '' ? null : Number(couponMaxUses),
        }),
      })
      setNewlyCreatedCoupon(res.coupon)
      setCouponCodeInput('')
      setCouponLabel('')
      setCouponMaxUses('')
      await loadOverview()
      setNoticeMsg(`Coupon "${res.coupon.code}" created!`)
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleToggleCoupon = async (id, nextActive) => {
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      await adminFetch('/api/admin/coupons/toggle', {
        method: 'POST',
        body: JSON.stringify({ id, isActive: nextActive }),
      })
      await loadOverview()
      setNoticeMsg(
        nextActive
          ? 'Coupon enabled for new redemptions.'
          : 'Coupon disabled. (Users who already redeemed it keep their earned access.)'
      )
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copyCouponCode = async (code) => {
    try {
      await navigator.clipboard?.writeText(code)
      setCopiedCode(code)
      setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 2000)
    } catch {
      setNoticeMsg(`Copy manually: ${code}`)
    }
  }

  const filteredPayments = useMemo(() => {
    const list = overview?.payments || []
    if (paymentFilter === 'pending') {
      return list.filter((p) => p.status === 'pending')
    }
    return list
  }, [overview?.payments, paymentFilter])

  const filteredUsers = useMemo(() => {
    const list = overview?.users || []
    const q = userSearch.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (u) => u.email.toLowerCase().includes(q) || (u.name && u.name.toLowerCase().includes(q))
    )
  }, [overview?.users, userSearch])

  if (checkingSession) {
    return (
      <div className="admin-shell">
        <div className="admin-login-card">
          <p>Loading Admin Portal...</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="admin-shell">
        <div className="admin-login-card">
          <div className="admin-login-top">
            <h1>🔐 Admin Portal</h1>
            <p>Career Sprint Labs IT Solutions Pvt Ltd • Payment & Coupon Manager</p>
          </div>

          {!configured && (
            <div className="access-msg error">
              Server <code>ADMIN_PASSWORD</code> is not set in <code>server/.env</code>.
            </div>
          )}
          {errorMsg && <div className="access-msg error">{errorMsg}</div>}

          <form className="access-form" onSubmit={handleAdminLogin}>
            <label className="access-field">
              <span>Admin Password</span>
              <div className="password-input-wrap">
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowAdminPassword((v) => !v)}
                  aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                >
                  {showAdminPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>
            <button type="submit" className="access-submit-btn" disabled={busy || !configured}>
              {busy ? 'Signing In...' : 'Sign In to Admin Portal'}
            </button>
          </form>

          <button type="button" className="admin-back-link" onClick={onBackHome}>
            ← Back to Playground Home
          </button>
        </div>
      </div>
    )
  }

  const stats = overview?.stats || {}

  return (
    <div className="admin-shell">
      <div className="admin-container">
        <header className="admin-header">
          <div>
            <h1>💳 Payment & Coupon Admin</h1>
            <p>Verify ₹99 UPI UTRs, create & disable access coupons, and activate emails</p>
          </div>
          <div className="admin-header-actions">
            <button type="button" className="parent-pill-btn" onClick={handleRefresh} disabled={busy}>
              🔄 Refresh
            </button>
            <button type="button" className="parent-pill-btn" onClick={onBackHome}>
              🏠 Games Home
            </button>
            <button type="button" className="parent-pill-btn danger" onClick={handleAdminLogout}>
              Sign Out
            </button>
          </div>
        </header>

        <section className="admin-stats-grid">
          <div className={`admin-stat-card ${stats.pendingPayments > 0 ? 'highlight' : ''}`}>
            <span>Pending UTRs</span>
            <strong>{stats.pendingPayments ?? 0}</strong>
          </div>
          <div className="admin-stat-card">
            <span>Active + Lifetime Users</span>
            <strong>{stats.activeUsers ?? 0}</strong>
          </div>
          <div className="admin-stat-card">
            <span>Active Coupons</span>
            <strong>{stats.activeCoupons ?? 0}</strong>
          </div>
          <div className="admin-stat-card">
            <span>Approved UPI Total</span>
            <strong>₹{stats.totalApprovedInr ?? 0}</strong>
          </div>
        </section>

        {errorMsg && <div className="access-msg error">{errorMsg}</div>}
        {noticeMsg && <div className="access-msg success">{noticeMsg}</div>}

        <div className="admin-tabs">
          <button
            type="button"
            className={`admin-tab-btn ${tab === 'payments' ? 'active' : ''}`}
            onClick={() => setTab('payments')}
          >
            UPI Requests {stats.pendingPayments > 0 ? `(${stats.pendingPayments})` : ''}
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${tab === 'coupons' ? 'active' : ''}`}
            onClick={() => setTab('coupons')}
          >
            🎟️ Coupons ({(overview?.coupons || []).length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${tab === 'users' ? 'active' : ''}`}
            onClick={() => setTab('users')}
          >
            Activate Email / Users ({stats.totalUsers ?? 0})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${tab === 'audit' ? 'active' : ''}`}
            onClick={() => setTab('audit')}
          >
            Activity Log
          </button>
        </div>

        {tab === 'payments' && (
          <section className="admin-card">
            <div className="admin-card-head">
              <h2>UPI Payment Verifications</h2>
              <div className="parent-pill-row">
                <button
                  type="button"
                  className={`parent-pill-btn ${paymentFilter === 'pending' ? 'active' : ''}`}
                  onClick={() => setPaymentFilter('pending')}
                >
                  Pending Only
                </button>
                <button
                  type="button"
                  className={`parent-pill-btn ${paymentFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setPaymentFilter('all')}
                >
                  All History
                </button>
              </div>
            </div>

            {filteredPayments.length === 0 ? (
              <p className="admin-empty">
                No {paymentFilter === 'pending' ? 'pending ' : ''}UPI verification requests right
                now.
              </p>
            ) : (
              <div className="admin-list">
                {filteredPayments.map((p) => (
                  <article key={p.id} className="admin-row-card">
                    <div className="admin-row-main">
                      <div className="admin-row-title">
                        <strong>{p.userEmail}</strong>
                        <span className={`admin-status-pill status-${p.status}`}>{p.status}</span>
                      </div>
                      <div className="admin-row-meta">
                        <span>
                          UTR: <code className="admin-utr-code">{p.utr}</code>
                        </span>
                        <span>Amount: ₹{p.amountInr}</span>
                        {p.payerName && <span>Payer: {p.payerName}</span>}
                        <span>Submitted: {formatDateTime(p.createdAt)}</span>
                      </div>
                      {p.adminNote && <div className="admin-row-note">Note: {p.adminNote}</div>}
                    </div>

                    {p.status === 'pending' && (
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-approve"
                          onClick={() => handleApprovePayment(p.id)}
                          disabled={busy}
                        >
                          ✓ Approve (+30d)
                        </button>
                        <button
                          type="button"
                          className="admin-btn-reject"
                          onClick={() => handleRejectPayment(p.id)}
                          disabled={busy}
                        >
                          ✕ Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'coupons' && (
          <div className="admin-stack">
            <section className="admin-card">
              <h2>Create New Coupon Code</h2>
              <p className="admin-card-sub">
                Choose the access duration, enter a custom code (or leave blank to auto-generate),
                and optionally cap total redemptions. Each parent email can redeem a coupon once.
              </p>

              <div className="admin-grant-pills">
                {COUPON_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`parent-pill-btn ${couponBenefitType === opt.id ? 'active' : ''}`}
                    onClick={() => setCouponBenefitType(opt.id)}
                  >
                    {opt.icon} {opt.label}
                  </button>
                ))}
              </div>

              <form className="admin-inline-form" onSubmit={handleCreateCoupon}>
                <input
                  type="text"
                  value={couponCodeInput}
                  onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. WELCOME30, blank = auto)"
                />
                <input
                  type="text"
                  value={couponLabel}
                  onChange={(e) => setCouponLabel(e.target.value)}
                  placeholder="Label / Note (e.g. School Promo)"
                />
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={couponMaxUses}
                  onChange={(e) => setCouponMaxUses(e.target.value)}
                  placeholder="Max uses (blank = ∞)"
                  style={{ maxWidth: 165 }}
                />
                <button type="submit" className="admin-btn-approve" disabled={busy}>
                  Create Coupon
                </button>
              </form>

              {newlyCreatedCoupon && (
                <div className="admin-new-code-banner">
                  <div>
                    <small>
                      New {newlyCreatedCoupon.benefitLabel} coupon created — share with users:
                    </small>
                    <code>{newlyCreatedCoupon.code}</code>
                  </div>
                  <button
                    type="button"
                    className="access-copy-btn"
                    onClick={() => copyCouponCode(newlyCreatedCoupon.code)}
                  >
                    {copiedCode === newlyCreatedCoupon.code ? 'Copied ✓' : 'Copy Coupon'}
                  </button>
                </div>
              )}
            </section>

            <section className="admin-card">
              <h2>All Coupons & Redemption Tracking</h2>
              {(overview?.coupons || []).length === 0 ? (
                <p className="admin-empty">No coupons created yet. Create your first coupon above!</p>
              ) : (
                <div className="admin-list">
                  {overview.coupons.map((c) => (
                    <article key={c.id} className="admin-row-card">
                      <div className="admin-row-main">
                        <div className="admin-row-title">
                          <code className="admin-utr-code">{c.code}</code>
                          <strong>{c.label}</strong>
                          <span className="admin-status-pill status-lifetime">{c.benefitLabel}</span>
                          <span
                            className={`admin-status-pill ${c.isActive ? 'status-active' : 'status-rejected'}`}
                          >
                            {c.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <div className="admin-row-meta">
                          <span>
                            Uses: <strong>{c.usesCount}</strong> /{' '}
                            {c.maxUses == null ? 'Unlimited' : c.maxUses}
                          </span>
                          <span>Last used: {formatDateTime(c.lastUsedAt)}</span>
                          <span>Created: {formatDateTime(c.createdAt)}</span>
                        </div>

                        {c.redemptions?.length > 0 && (
                          <div className="admin-coupon-redemptions">
                            <span>Redeemed by:</span>
                            {c.redemptions.map((r) => (
                              <span key={`${c.id}-${r.userEmail}`} className="admin-redemption-pill">
                                {r.userEmail}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="access-copy-btn"
                          onClick={() => copyCouponCode(c.code)}
                        >
                          {copiedCode === c.code ? 'Copied ✓' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          className={c.isActive ? 'admin-btn-reject' : 'admin-btn-approve'}
                          onClick={() => handleToggleCoupon(c.id, !c.isActive)}
                          disabled={busy}
                        >
                          {c.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'users' && (
          <div className="admin-stack">
            <section className="admin-card">
              <h2>Activate Any Email ID Manually</h2>
              <p className="admin-card-sub">
                Works both for registered parents and emails not signed up yet (unlocks automatically
                when they register).
              </p>

              <div className="admin-grant-pills">
                <button
                  type="button"
                  className={`parent-pill-btn ${directGrantType === '30' ? 'active' : ''}`}
                  onClick={() => setDirectGrantType('30')}
                >
                  +30 Days
                </button>
                <button
                  type="button"
                  className={`parent-pill-btn ${directGrantType === '365' ? 'active' : ''}`}
                  onClick={() => setDirectGrantType('365')}
                >
                  +1 Year (365d)
                </button>
                <button
                  type="button"
                  className={`parent-pill-btn ${directGrantType === 'lifetime' ? 'active' : ''}`}
                  onClick={() => setDirectGrantType('lifetime')}
                >
                  🌟 All-Time Lifetime
                </button>
              </div>

              <form className="admin-inline-form" onSubmit={handleDirectActivate}>
                <input
                  type="email"
                  required
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                  placeholder="parent@example.com"
                />
                <input
                  type="text"
                  value={directNote}
                  onChange={(e) => setDirectNote(e.target.value)}
                  placeholder="Note (e.g. Company Kotak UPI verified)"
                />
                <button type="submit" className="admin-btn-approve" disabled={busy}>
                  Activate Email
                </button>
              </form>
            </section>

            {(overview?.preapprovedEmails || []).length > 0 && (
              <section className="admin-card">
                <h2>Pre-Approved Emails (Waiting for User Signup)</h2>
                <div className="admin-list">
                  {overview.preapprovedEmails.map((pre) => (
                    <article key={pre.email} className="admin-row-card">
                      <div className="admin-row-main">
                        <div className="admin-row-title">
                          <strong>{pre.email}</strong>
                          <span className="admin-status-pill status-pending">
                            {pre.isLifetime
                              ? '🌟 Lifetime on signup'
                              : `+${pre.durationDays}d on signup`}
                          </span>
                        </div>
                        <div className="admin-row-meta">
                          {pre.note && <span>Note: {pre.note}</span>}
                          <span>Added: {formatDateTime(pre.createdAt)}</span>
                        </div>
                      </div>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-reject"
                          onClick={() => handleDeactivateEmail(pre.email)}
                          disabled={busy}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section className="admin-card">
              <div className="admin-card-head">
                <h2>Registered Accounts</h2>
                <input
                  type="search"
                  className="admin-search-input"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search email or name..."
                />
              </div>

              {filteredUsers.length === 0 ? (
                <p className="admin-empty">No matching accounts found.</p>
              ) : (
                <div className="admin-list">
                  {filteredUsers.map((u) => (
                    <article key={u.id} className="admin-row-card">
                      <div className="admin-row-main">
                        <div className="admin-row-title">
                          <strong>{u.email}</strong>
                          <span className={`admin-status-pill status-${u.effectiveStatus}`}>
                            {u.effectiveStatus}
                            {u.effectiveStatus === 'active' ? ` (${u.daysRemaining}d left)` : ''}
                          </span>
                        </div>
                        <div className="admin-row-meta">
                          {u.name && <span>Name: {u.name}</span>}
                          {u.expiresAt && !u.isLifetime && (
                            <span>Expires: {formatDateTime(u.expiresAt)}</span>
                          )}
                          <span>Joined: {formatDateTime(u.createdAt)}</span>
                        </div>
                      </div>

                      <div className="admin-row-actions">
                        {!u.isLifetime && (
                          <>
                            <button
                              type="button"
                              className="admin-btn-approve"
                              onClick={() => handleQuickGrant(u.email, 30, false)}
                              disabled={busy}
                            >
                              +30d
                            </button>
                            <button
                              type="button"
                              className="admin-btn-approve"
                              onClick={() => handleQuickGrant(u.email, 365, false)}
                              disabled={busy}
                            >
                              +1yr
                            </button>
                            <button
                              type="button"
                              className="admin-btn-approve"
                              onClick={() => handleQuickGrant(u.email, 30, true)}
                              disabled={busy}
                            >
                              Lifetime
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="admin-btn-reject"
                          onClick={() => handleDeactivateEmail(u.email)}
                          disabled={busy}
                        >
                          Revoke
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'audit' && (
          <section className="admin-card">
            <h2>Recent Activity Log</h2>
            <div className="admin-list">
              {(overview?.auditLogs || []).map((log) => (
                <article key={log.id} className="admin-row-card compact">
                  <div className="admin-row-main">
                    <div className="admin-row-title">
                      <code className="admin-utr-code">{log.action}</code>
                      <strong>{log.target}</strong>
                      <span className="admin-audit-actor">{log.actor}</span>
                    </div>
                    <div className="admin-row-meta">
                      {log.details && <span>{log.details}</span>}
                      <span>{formatDateTime(log.createdAt)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
