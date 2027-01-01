import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

function createMathChallenge() {
  const a = 3 + Math.floor(Math.random() * 5)
  const b = 2 + Math.floor(Math.random() * 4)
  const answer = a + b
  const distractors = new Set([answer])
  while (distractors.size < 3) {
    const offset = Math.floor(Math.random() * 5) - 2
    const candidate = answer + offset
    if (candidate > 0 && candidate !== answer) {
      distractors.add(candidate)
    }
  }
  const choices = [...distractors].sort((x, y) => x - y)
  return { a, b, answer, choices }
}

function formatDate(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

export default function AccessModal({
  isOpen,
  initialTab = 'upgrade',
  targetGameTitle = null,
  requireParentGate = false,
  onClose,
  onUnlocked,
}) {
  const {
    config,
    authenticated,
    hasFullAccess,
    isDev,
    devCodeHint,
    user,
    latestPayment,
    refreshAuth,
    login,
    register,
    logout,
    submitPayment,
    redeemDevCode,
  } = useAuth()

  const [tab, setTab] = useState(initialTab)
  const [authMode, setAuthMode] = useState('register') // 'register' | 'login'
  const [parentGateSolved, setParentGateSolved] = useState(() => !requireParentGate)
  const [gateChallenge, setGateChallenge] = useState(createMathChallenge)
  const [gateError, setGateError] = useState('')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [utr, setUtr] = useState('')
  const [payerName, setPayerName] = useState('')
  const [devCodeInput, setDevCodeInput] = useState('')

  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [copiedUpi, setCopiedUpi] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setTab(initialTab)
    setErrorMsg('')
    setSuccessMsg('')
    setGateError('')
    const sessionOk =
      typeof window !== 'undefined' && sessionStorage.getItem('kids-parent-gate-ok') === '1'
    setParentGateSolved(!requireParentGate || sessionOk)
    if (requireParentGate && !sessionOk) {
      setGateChallenge(createMathChallenge())
    }
    if (user?.name && !payerName) {
      setPayerName(user.name)
    }
  }, [isOpen, initialTab, requireParentGate, user?.name])

  const planBadge = useMemo(() => {
    if (isDev) return { label: `Developer Mode (${devCodeHint || 'Active'})`, tone: 'dev' }
    if (user?.effectiveStatus === 'active') {
      return {
        label: `All Access • ${user.daysRemaining}d left (until ${formatDate(user.expiresAt)})`,
        tone: 'active',
      }
    }
    if (user?.effectiveStatus === 'expired') {
      return { label: 'Plan Expired — Renew for 30 Days', tone: 'warn' }
    }
    if (authenticated) return { label: 'Free Plan (3 Games Unlocked)', tone: 'free' }
    return { label: 'Guest (3 Free Games)', tone: 'free' }
  }, [isDev, devCodeHint, user, authenticated])

  if (!isOpen) return null

  const handleGatePick = (picked) => {
    if (picked === gateChallenge.answer) {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('kids-parent-gate-ok', '1')
      }
      setParentGateSolved(true)
      setGateError('')
    } else {
      setGateError('Oops! Ask a grown-up to solve the quick sum.')
      setGateChallenge(createMathChallenge())
    }
  }

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(config.upiId)
      setCopiedUpi(true)
      setTimeout(() => setCopiedUpi(false), 2200)
    } catch {
      setErrorMsg(`Copy manually: ${config.upiId}`)
    }
  }

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setBusy(true)
    try {
      const result =
        authMode === 'register'
          ? await register({ email, password, name })
          : await login({ email, password })

      setPassword('')
      if (result.hasFullAccess) {
        setSuccessMsg('Welcome back! All 11 games are unlocked on your account.')
        if (onUnlocked) onUnlocked()
      } else {
        setSuccessMsg(
          authMode === 'register'
            ? 'Account created! Now scan/pay ₹99 below and enter your UTR to unlock all games.'
            : 'Signed in! Complete your ₹99 UPI payment below or refresh activation status.'
        )
        setTab('upgrade')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const handlePaymentSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setBusy(true)
    try {
      await submitPayment({
        utr,
        payerName: payerName || user?.name || '',
      })
      setUtr('')
      setSuccessMsg(
        'Payment reference submitted! We verify UPI transfers manually and activate your email shortly.'
      )
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit payment reference.')
    } finally {
      setBusy(false)
    }
  }

  const handleDevSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setBusy(true)
    try {
      await redeemDevCode(devCodeInput)
      setDevCodeInput('')
      setSuccessMsg('Developer testing code verified! All 11 games are now unlocked.')
      if (onUnlocked) onUnlocked()
    } catch (err) {
      setErrorMsg(err.message || 'Invalid developer testing code.')
    } finally {
      setBusy(false)
    }
  }

  const handleRefreshStatus = async () => {
    setErrorMsg('')
    setBusy(true)
    try {
      const latest = await refreshAuth()
      if (latest?.hasFullAccess) {
        setSuccessMsg('Verified! All 11 games are now active on your account!')
        if (onUnlocked) onUnlocked()
      } else if (latest?.latestPayment?.status === 'pending') {
        setSuccessMsg('Still pending manual verification. Please check again in a couple of minutes.')
      } else if (latest?.latestPayment?.status === 'rejected') {
        setErrorMsg(
          `Previous UTR was rejected: ${latest.latestPayment.adminNote || 'Could not verify transfer.'}`
        )
      }
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    setBusy(true)
    try {
      await logout()
      setSuccessMsg('Signed out.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="parent-backdrop access-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock All Games and Account"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="access-modal">
        <div className="access-modal-header">
          <div>
            <h2>
              {targetGameTitle
                ? `Unlock ${targetGameTitle}`
                : hasFullAccess
                  ? 'Your All-Access Pass'
                  : 'Unlock All 11 Games'}
            </h2>
            <p className="access-modal-sub">
              {`Pay ₹${config.planPriceInr} for ${config.planDurationDays} days via UPI • Verified manually by email`}
            </p>
          </div>
          <button
            type="button"
            className="parent-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="access-modal-body">
          {!parentGateSolved ? (
            <div className="access-gate-card">
              <div className="access-gate-emoji" aria-hidden="true">
                🔐
              </div>
              <h3>Grown-Up Check</h3>
              <p>
                Little fingers lock protection! Solve this quick sum to open the ₹
                {config.planPriceInr} unlock pass or account login:
              </p>
              <div className="access-gate-question">
                What is {gateChallenge.a} + {gateChallenge.b}?
              </div>
              <div className="access-gate-choices">
                {gateChallenge.choices.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className="access-gate-choice-btn"
                    onClick={() => handleGatePick(num)}
                  >
                    {num}
                  </button>
                ))}
              </div>
              {gateError && <p className="access-msg error">{gateError}</p>}
            </div>
          ) : (
            <>
              <div className="access-status-strip">
                <span className={`access-status-badge tone-${planBadge.tone}`}>
                  {planBadge.label}
                </span>
                {authenticated && user?.email && (
                  <span className="access-email-pill">{user.email}</span>
                )}
              </div>

              <div className="access-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'upgrade'}
                  className={`access-tab-btn ${tab === 'upgrade' ? 'active' : ''}`}
                  onClick={() => {
                    setTab('upgrade')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                >
                  Pay ₹{config.planPriceInr} (UPI)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'auth'}
                  className={`access-tab-btn ${tab === 'auth' ? 'active' : ''}`}
                  onClick={() => {
                    setTab('auth')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                >
                  {authenticated ? 'My Account' : 'Sign In / Sign Up'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'dev'}
                  className={`access-tab-btn ${tab === 'dev' ? 'active' : ''}`}
                  onClick={() => {
                    setTab('dev')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                >
                  Developer Code
                </button>
              </div>

              {errorMsg && <div className="access-msg error">{errorMsg}</div>}
              {successMsg && <div className="access-msg success">{successMsg}</div>}

              {tab === 'upgrade' && (
                <div className="access-panel-stack">
                  {hasFullAccess && (
                    <div className="access-unlocked-banner">
                      <div>
                        <strong>
                          {isDev
                            ? 'Developer Testing Mode is active!'
                            : `All 11 games unlocked (${user?.daysRemaining || 30} days left)!`}
                        </strong>
                        <p>
                          {isDev
                            ? 'You have full access to test every game.'
                            : `Valid until ${formatDate(user?.expiresAt)}. You can also submit a renewal UTR early to add +${config.planDurationDays} days.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="parent-primary-btn"
                        onClick={() => {
                          if (onUnlocked) onUnlocked()
                          else onClose()
                        }}
                      >
                        Start Playing ▶
                      </button>
                    </div>
                  )}

                  {!authenticated && !isDev && (
                    <div className="access-step-card">
                      <div className="access-step-head">
                        <span className="access-step-num">1</span>
                        <div>
                          <h3>Enter Your Email to Link Your Pass</h3>
                          <p>So your unlocked pass works on any phone or computer.</p>
                        </div>
                      </div>

                      <div className="access-sub-toggle">
                        <button
                          type="button"
                          className={authMode === 'register' ? 'active' : ''}
                          onClick={() => setAuthMode('register')}
                        >
                          New Parent Account
                        </button>
                        <button
                          type="button"
                          className={authMode === 'login' ? 'active' : ''}
                          onClick={() => setAuthMode('login')}
                        >
                          Already Registered? Sign In
                        </button>
                      </div>

                      <form className="access-form" onSubmit={handleAuthSubmit}>
                        {authMode === 'register' && (
                          <label className="access-field">
                            <span>Parent Name (optional)</span>
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              placeholder="e.g. Priya Sharma"
                              autoComplete="name"
                            />
                          </label>
                        )}
                        <label className="access-field">
                          <span>Email ID</span>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="parent@example.com"
                            autoComplete="email"
                          />
                        </label>
                        <label className="access-field">
                          <span>Password (min 6 chars)</span>
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Create or enter password"
                            autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                          />
                        </label>
                        <button type="submit" className="access-submit-btn" disabled={busy}>
                          {busy
                            ? 'Please wait...'
                            : authMode === 'register'
                              ? 'Create Account & Continue to Pay →'
                              : 'Sign In →'}
                        </button>
                      </form>
                    </div>
                  )}

                  <div className="access-upi-grid">
                    <div className="access-qr-box">
                      <div className="access-price-tag">
                        ₹{config.planPriceInr} <span>/ {config.planDurationDays} days</span>
                      </div>
                      <img
                        src="/images/upi-qr.png"
                        alt={`UPI QR code for ${config.upiPayeeName}`}
                        className="access-qr-img"
                      />
                      <div className="access-payee-name">Payee: {config.upiPayeeName}</div>
                    </div>

                    <div className="access-upi-details">
                      <div className="access-step-head">
                        <span className="access-step-num">{authenticated ? '1' : '2'}</span>
                        <div>
                          <h3>Pay ₹{config.planPriceInr} via GPay / PhonePe / Paytm</h3>
                          <p>Scan the QR code or tap below from your mobile UPI app.</p>
                        </div>
                      </div>

                      <div className="access-upi-id-row">
                        <div>
                          <small>UPI ID</small>
                          <code>{config.upiId}</code>
                        </div>
                        <button
                          type="button"
                          className="access-copy-btn"
                          onClick={handleCopyUpi}
                        >
                          {copiedUpi ? 'Copied ✓' : 'Copy'}
                        </button>
                      </div>

                      <a
                        href={config.upiDeepLink}
                        className="access-upi-app-btn"
                        rel="noopener noreferrer"
                      >
                        <span>📱 Open UPI App & Pay ₹{config.planPriceInr}</span>
                      </a>

                      <p className="access-upi-tip">
                        Tip: After paying ₹{config.planPriceInr}, copy your 12-digit{' '}
                        <strong>UTR / UPI Transaction ID</strong> and paste it below for activation.
                      </p>
                    </div>
                  </div>

                  {authenticated && (
                    <div className="access-step-card">
                      {latestPayment?.status === 'pending' ? (
                        <div className="access-pending-box">
                          <div className="access-pending-title">
                            ⏳ Verification Pending (UTR: {latestPayment.utr})
                          </div>
                          <p>
                            Submitted on {formatDate(latestPayment.createdAt)} for ₹
                            {latestPayment.amountInr}. Once we confirm the transfer on our bank/UPI
                            statement, <strong>{user?.email}</strong> will unlock automatically for{' '}
                            {config.planDurationDays} days.
                          </p>
                          <button
                            type="button"
                            className="access-submit-btn secondary"
                            onClick={handleRefreshStatus}
                            disabled={busy}
                          >
                            {busy ? 'Checking...' : '🔄 Refresh Activation Status'}
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="access-step-head">
                            <span className="access-step-num">2</span>
                            <div>
                              <h3>Confirm Payment UTR for {user?.email}</h3>
                              <p>We manually verify the UTR and activate your email ID.</p>
                            </div>
                          </div>

                          {latestPayment?.status === 'rejected' && (
                            <div className="access-msg error" style={{ marginBottom: 10 }}>
                              Previous UTR ({latestPayment.utr}) was not matched:{' '}
                              {latestPayment.adminNote || 'Please verify and re-submit.'}
                            </div>
                          )}

                          <form className="access-form" onSubmit={handlePaymentSubmit}>
                            <label className="access-field">
                              <span>UPI Transaction ID / UTR *</span>
                              <input
                                type="text"
                                required
                                minLength={6}
                                maxLength={40}
                                value={utr}
                                onChange={(e) => setUtr(e.target.value)}
                                placeholder="e.g. 412345678901"
                              />
                            </label>
                            <label className="access-field">
                              <span>Payer Name in UPI App (helps faster matching)</span>
                              <input
                                type="text"
                                value={payerName}
                                onChange={(e) => setPayerName(e.target.value)}
                                placeholder="e.g. Sunil Kumar"
                              />
                            </label>
                            <button type="submit" className="access-submit-btn" disabled={busy}>
                              {busy ? 'Submitting...' : 'Submit UTR for Activation'}
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {tab === 'auth' && (
                <div className="access-panel-stack">
                  {authenticated ? (
                    <div className="access-step-card">
                      <h3>Signed In Account</h3>
                      <div className="access-account-grid">
                        <div>
                          <small>Email ID</small>
                          <strong>{user?.email}</strong>
                        </div>
                        <div>
                          <small>Plan Status</small>
                          <strong>{planBadge.label}</strong>
                        </div>
                        {user?.expiresAt && (
                          <div>
                            <small>Expires On</small>
                            <strong>{formatDate(user.expiresAt)}</strong>
                          </div>
                        )}
                      </div>

                      <div className="access-account-actions">
                        <button
                          type="button"
                          className="access-submit-btn secondary"
                          onClick={handleRefreshStatus}
                          disabled={busy}
                        >
                          🔄 Refresh Plan Status
                        </button>
                        {!hasFullAccess && (
                          <button
                            type="button"
                            className="access-submit-btn"
                            onClick={() => setTab('upgrade')}
                          >
                            Pay ₹{config.planPriceInr} to Unlock
                          </button>
                        )}
                        <button
                          type="button"
                          className="parent-pill-btn danger"
                          onClick={handleLogout}
                          disabled={busy}
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="access-step-card">
                      <div className="access-sub-toggle">
                        <button
                          type="button"
                          className={authMode === 'login' ? 'active' : ''}
                          onClick={() => setAuthMode('login')}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          className={authMode === 'register' ? 'active' : ''}
                          onClick={() => setAuthMode('register')}
                        >
                          Create Account
                        </button>
                      </div>

                      <form className="access-form" onSubmit={handleAuthSubmit}>
                        {authMode === 'register' && (
                          <label className="access-field">
                            <span>Parent Name</span>
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              placeholder="Optional"
                              autoComplete="name"
                            />
                          </label>
                        )}
                        <label className="access-field">
                          <span>Email ID</span>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="parent@example.com"
                            autoComplete="email"
                          />
                        </label>
                        <label className="access-field">
                          <span>Password</span>
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                          />
                        </label>
                        <button type="submit" className="access-submit-btn" disabled={busy}>
                          {busy
                            ? 'Please wait...'
                            : authMode === 'login'
                              ? 'Sign In'
                              : 'Create Account'}
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {tab === 'dev' && (
                <div className="access-panel-stack">
                  <div className="access-step-card">
                    <div className="access-step-head">
                      <span className="access-step-num">🛠</span>
                      <div>
                        <h3>Developer & QA Testing Code</h3>
                        <p>
                          Enter your unique developer testing code to unlock all 11 games without a
                          UPI payment.
                        </p>
                      </div>
                    </div>

                    {isDev ? (
                      <div className="access-unlocked-banner">
                        <div>
                          <strong>Developer Mode is already active ({devCodeHint}).</strong>
                          <p>All 11 games are unlocked in this browser session.</p>
                        </div>
                        <button
                          type="button"
                          className="parent-pill-btn danger"
                          onClick={handleLogout}
                          disabled={busy}
                        >
                          Clear Dev Session
                        </button>
                      </div>
                    ) : (
                      <form className="access-form" onSubmit={handleDevSubmit}>
                        <label className="access-field">
                          <span>Developer Access Code</span>
                          <input
                            type="text"
                            required
                            value={devCodeInput}
                            onChange={(e) => setDevCodeInput(e.target.value.toUpperCase())}
                            placeholder="Enter unique dev code"
                            autoComplete="off"
                            spellCheck={false}
                          />
                        </label>
                        <button type="submit" className="access-submit-btn" disabled={busy}>
                          {busy ? 'Checking...' : 'Activate Developer Testing Access'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
