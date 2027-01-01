import { useState, useEffect, useCallback, useMemo } from 'react'

async function adminFetch(url, options = {}) {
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

export default function AdminPortal({ onBackHome }) {
  const [checkingSession, setCheckingSession] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [configured, setConfigured] = useState(true)
  const [adminPassword, setAdminPassword] = useState('')

  const [tab, setTab] = useState('payments') // payments | users | devcodes | audit
  const [paymentFilter, setPaymentFilter] = useState('pending') // pending | all
  const [userSearch, setUserSearch] = useState('')

  const [overview, setOverview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [noticeMsg, setNoticeMsg] = useState('')

  // Direct email activation form
  const [directEmail, setDirectEmail] = useState('')
  const [directDays, setDirectDays] = useState('30')
  const [directNote, setDirectNote] = useState('')

  // Dev code creation form
  const [devLabel, setDevLabel] = useState('QA Tester')
  const [devCustomCode, setDevCustomCode] = useState('')
  const [newlyCreatedCode, setNewlyCreatedCode] = useState('')

  const loadOverview = useCallback(async () => {
    const data = await adminFetch('/api/admin/overview')
    setOverview(data)
    return data
  }, [])

  useEffect(() => {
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
      'UTR could not be matched in UPI statement'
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
      const res = await adminFetch('/api/admin/users/activate', {
        method: 'POST',
        body: JSON.stringify({
          email: directEmail,
          durationDays: Number(directDays) || 30,
          note: directNote,
        }),
      })
      await loadOverview()
      setDirectEmail('')
      setDirectNote('')
      if (res.mode === 'preapproved_email') {
        setNoticeMsg(
          `Pre-approved ${res.email} for ${res.durationDays} days. It will activate the moment they sign up with this email!`
        )
      } else {
        setNoticeMsg(
          `Activated ${res.user?.email} (${res.user?.daysRemaining} days remaining).`
        )
      }
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleQuickExtend = async (email, days = 30) => {
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      const res = await adminFetch('/api/admin/users/activate', {
        method: 'POST',
        body: JSON.stringify({ email, durationDays: days, note: 'Quick admin extension' }),
      })
      await loadOverview()
      setNoticeMsg(`Extended ${res.user?.email || email} by +${days} days.`)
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

  const handleCreateDevCode = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setNoticeMsg('')
    setNewlyCreatedCode('')
    setBusy(true)
    try {
      const res = await adminFetch('/api/admin/dev-codes/create', {
        method: 'POST',
        body: JSON.stringify({
          label: devLabel || 'Developer Testing Code',
          customCode: devCustomCode.trim() || undefined,
        }),
      })
      setNewlyCreatedCode(res.code)
      setDevCustomCode('')
      await loadOverview()
      setNoticeMsg('Developer code created! Copy it now before closing this banner.')
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleToggleDevCode = async (id, nextActive) => {
    setErrorMsg('')
    setNoticeMsg('')
    setBusy(true)
    try {
      await adminFetch('/api/admin/dev-codes/toggle', {
        method: 'POST',
        body: JSON.stringify({ id, isActive: nextActive }),
      })
      await loadOverview()
      setNoticeMsg(nextActive ? 'Developer code enabled.' : 'Developer code disabled.')
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setBusy(false)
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
      (u) =>
        u.email.toLowerCase().includes(q) || (u.name && u.name.toLowerCase().includes(q))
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
            <p>Toddler Learning Playground • Payment Verification & Access Manager</p>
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
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter admin password"
                autoComplete="current-password"
              />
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
            <h1>💳 Payment & Access Admin</h1>
            <p>Verify ₹99 UPI UTRs, activate parent emails for 30 days, and manage dev codes</p>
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
            <span>Active Paid Users</span>
            <strong>{stats.activeUsers ?? 0}</strong>
          </div>
          <div className="admin-stat-card">
            <span>Pre-Approved</span>
            <strong>{stats.preapprovedCount ?? 0}</strong>
          </div>
          <div className="admin-stat-card">
            <span>Approved Total</span>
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
            className={`admin-tab-btn ${tab === 'users' ? 'active' : ''}`}
            onClick={() => setTab('users')}
          >
            Activate Email / Users ({stats.totalUsers ?? 0})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${tab === 'devcodes' ? 'active' : ''}`}
            onClick={() => setTab('devcodes')}
          >
            Developer Codes ({stats.activeDevCodes ?? 0})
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
              <p className="admin-empty">No {paymentFilter === 'pending' ? 'pending ' : ''}UPI verification requests right now.</p>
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

        {tab === 'users' && (
          <div className="admin-stack">
            <section className="admin-card">
              <h2>Activate Any Email ID Manually (30 Days)</h2>
              <p className="admin-card-sub">
                Works both for registered parents and emails not signed up yet (automatically unlocks when they register).
              </p>
              <form className="admin-inline-form" onSubmit={handleDirectActivate}>
                <input
                  type="email"
                  required
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                  placeholder="parent@example.com"
                />
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={directDays}
                  onChange={(e) => setDirectDays(e.target.value)}
                  style={{ maxWidth: 110 }}
                  aria-label="Days"
                />
                <input
                  type="text"
                  value={directNote}
                  onChange={(e) => setDirectNote(e.target.value)}
                  placeholder="Note (e.g. GPay UTR verified)"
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
                            +{pre.durationDays}d on signup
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
                          {u.isDev && <span className="admin-status-pill status-dev">DEV</span>}
                        </div>
                        <div className="admin-row-meta">
                          {u.name && <span>Name: {u.name}</span>}
                          {u.expiresAt && <span>Expires: {formatDateTime(u.expiresAt)}</span>}
                          <span>Joined: {formatDateTime(u.createdAt)}</span>
                        </div>
                      </div>

                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-approve"
                          onClick={() => handleQuickExtend(u.email, 30)}
                          disabled={busy}
                        >
                          +30 Days
                        </button>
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

        {tab === 'devcodes' && (
          <div className="admin-stack">
            <section className="admin-card">
              <h2>Generate Developer Testing Code</h2>
              <p className="admin-card-sub">
                Developers can enter this code in the Unlock modal (&quot;Developer Code&quot; tab) to test all 11 games without paying.
              </p>

              <form className="admin-inline-form" onSubmit={handleCreateDevCode}>
                <input
                  type="text"
                  value={devLabel}
                  onChange={(e) => setDevLabel(e.target.value)}
                  placeholder="Label (e.g. QA Team)"
                />
                <input
                  type="text"
                  value={devCustomCode}
                  onChange={(e) => setDevCustomCode(e.target.value.toUpperCase())}
                  placeholder="Custom code (optional, auto-generated if empty)"
                />
                <button type="submit" className="admin-btn-approve" disabled={busy}>
                  Generate Code
                </button>
              </form>

              {newlyCreatedCode && (
                <div className="admin-new-code-banner">
                  <div>
                    <small>Copy this developer code now (stored hashed in database):</small>
                    <code>{newlyCreatedCode}</code>
                  </div>
                  <button
                    type="button"
                    className="access-copy-btn"
                    onClick={() => navigator.clipboard?.writeText(newlyCreatedCode)}
                  >
                    Copy Code
                  </button>
                </div>
              )}
            </section>

            <section className="admin-card">
              <h2>Active & Past Developer Codes</h2>
              <div className="admin-list">
                {(overview?.devCodes || []).map((dc) => (
                  <article key={dc.id} className="admin-row-card">
                    <div className="admin-row-main">
                      <div className="admin-row-title">
                        <strong>{dc.label}</strong>
                        <code className="admin-utr-code">{dc.codeHint}</code>
                        <span className={`admin-status-pill ${dc.isActive ? 'status-active' : 'status-rejected'}`}>
                          {dc.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <div className="admin-row-meta">
                        <span>Uses: {dc.usesCount}</span>
                        <span>Last used: {formatDateTime(dc.lastUsedAt)}</span>
                      </div>
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className={dc.isActive ? 'admin-btn-reject' : 'admin-btn-approve'}
                        onClick={() => handleToggleDevCode(dc.id, !dc.isActive)}
                        disabled={busy}
                      >
                        {dc.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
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
