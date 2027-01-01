import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import kotakQrImg from '../assets/kotak-upi-qr.png'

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

export default function UnlockPage({
  initialMethod = 'upi', // 'upi' | 'coupon'
  targetGameTitle = null,
  onBackHome,
  onPlayTargetGame,
}) {
  const {
    config,
    authenticated,
    hasFullAccess,
    isLifetime,
    isDev,
    user,
    latestPayment,
    payments,
    redeemedCoupons,
    refreshAuth,
    login,
    register,
    logout,
    submitPayment,
    redeemCoupon,
  } = useAuth()

  const [method, setMethod] = useState(initialMethod)
  const [authMode, setAuthMode] = useState('register') // 'register' | 'login'
  const [showMoreForUnlocked, setShowMoreForUnlocked] = useState(false)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [utr, setUtr] = useState('')
  const [payerName, setPayerName] = useState('')
  const [couponInput, setCouponInput] = useState('')

  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [copiedUpi, setCopiedUpi] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  useEffect(() => {
    setMethod(initialMethod)
  }, [initialMethod])

  useEffect(() => {
    if (user?.name && !payerName) {
      setPayerName(user.name)
    }
  }, [user?.name, payerName])

  const statusBadge = useMemo(() => {
    if (isLifetime) return { label: 'All-Time Lifetime Access', tone: 'active' }
    if (isDev) return { label: 'All-Access Active', tone: 'active' }
    if (user?.effectiveStatus === 'active') {
      return {
        label: `Active • ${user.daysRemaining}d left (${formatDate(user.expiresAt)})`,
        tone: 'active',
      }
    }
    if (user?.effectiveStatus === 'expired') {
      return { label: 'Plan Expired — Renew ₹99 or Coupon', tone: 'warn' }
    }
    if (authenticated) return { label: `Free Plan • ${user?.email}`, tone: 'free' }
    return { label: '3 Free Games • Guest', tone: 'free' }
  }, [isLifetime, isDev, user, authenticated])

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
        setSuccessMsg('Signed in! All 11 games are unlocked on your account.')
      } else {
        setSuccessMsg(
          authMode === 'register'
            ? 'Step 1 done! Now choose UPI Payment or Coupon Code in Step 2 below.'
            : 'Signed in! Choose UPI Payment or Coupon Code in Step 2 below.'
        )
      }
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed.')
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
        'UTR submitted! We will verify your UPI transfer manually and activate your email shortly.'
      )
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit UTR.')
    } finally {
      setBusy(false)
    }
  }

  const handleCouponSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setBusy(true)
    try {
      const res = await redeemCoupon(couponInput)
      setCouponInput('')
      setSuccessMsg(res.message || 'Coupon applied! Enjoy all 11 games!')
    } catch (err) {
      setErrorMsg(err.message || 'Could not apply coupon code.')
    } finally {
      setBusy(false)
    }
  }

  const handleRefreshStatus = async () => {
    setErrorMsg('')
    setSuccessMsg('')
    setBusy(true)
    try {
      const latest = await refreshAuth()
      if (latest?.hasFullAccess) {
        setSuccessMsg('Verified! All 11 games are now unlocked on your account!')
      } else if (latest?.latestPayment?.status === 'pending') {
        setSuccessMsg('Still pending manual verification. Please check back shortly.')
      } else if (latest?.latestPayment?.status === 'rejected') {
        setErrorMsg(
          `Previous UTR rejected: ${latest.latestPayment.adminNote || 'Could not match payment.'}`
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
      setShowMoreForUnlocked(false)
      setSuccessMsg('Signed out.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="unlock-page-shell">
      <div className="unlock-topbar">
        <button type="button" className="unlock-back-btn" onClick={onBackHome}>
          ← Back to Games
        </button>
        <span className={`access-status-badge tone-${statusBadge.tone}`}>{statusBadge.label}</span>
      </div>

      <div className="unlock-container">
        <header className="unlock-hero-head">
          <h1>
            {targetGameTitle ? `Unlock "${targetGameTitle}" & All 11 Games` : 'All-Access Pass'}
          </h1>
          <p>
            3 games are always free. Unlock all 11 games for{' '}
            <strong>
              ₹{config.planPriceInr} / {config.planDurationDays} days
            </strong>{' '}
            or apply a free access coupon code.
          </p>
        </header>

        {errorMsg && <div className="access-msg error">{errorMsg}</div>}
        {successMsg && <div className="access-msg success">{successMsg}</div>}

        {hasFullAccess && (
          <section className="unlock-active-card">
            <div className="unlock-active-copy">
              <div className="unlock-active-pill">
                {isLifetime ? '🌟 Lifetime All-Time Access' : '⭐ Active All-Access Pass'}
              </div>
              <h2>
                {isLifetime
                  ? 'You have unlimited all-time access to all 11 games!'
                  : `All 11 games are unlocked (${user?.daysRemaining || 30} days left)`}
              </h2>
              <p>
                {user?.email ? (
                  <>
                    Signed in as <strong>{user.email}</strong>
                    {user?.expiresAt && !isLifetime
                      ? ` • Valid until ${formatDate(user.expiresAt)}`
                      : ''}
                  </>
                ) : (
                  'Full access is active in this session.'
                )}
              </p>

              {redeemedCoupons.length > 0 && (
                <div className="unlock-redeemed-list">
                  <span>Applied coupons:</span>
                  {redeemedCoupons.map((c) => (
                    <span key={c.id} className="unlock-coupon-chip">
                      🎟️ {c.code} ({c.benefitLabel})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="unlock-active-actions">
              <button
                type="button"
                className="unlock-play-cta"
                onClick={onPlayTargetGame || onBackHome}
              >
                {targetGameTitle ? `Play ${targetGameTitle} ▶` : 'Start Playing All Games ▶'}
              </button>

              <div className="unlock-secondary-links">
                {!isLifetime && (
                  <button
                    type="button"
                    className="home-footer-link-btn"
                    onClick={() => setShowMoreForUnlocked((v) => !v)}
                  >
                    {showMoreForUnlocked ? 'Hide renewal / coupon options' : 'Extend pass / Apply coupon'}
                  </button>
                )}
                {authenticated && (
                  <button
                    type="button"
                    className="parent-pill-btn danger"
                    onClick={handleLogout}
                    disabled={busy}
                  >
                    Sign Out
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {(!hasFullAccess || (showMoreForUnlocked && !isLifetime)) && (
          <div className="unlock-steps-flow">
            {/* Step 1: Account */}
            <section className="unlock-card">
              <div className="unlock-card-header">
                <span className={`unlock-step-badge ${authenticated ? 'done' : ''}`}>
                  {authenticated ? '✓' : '1'}
                </span>
                <div>
                  <h2>{authenticated ? 'Parent Account Ready' : 'Step 1: Sign In or Create Account'}</h2>
                  <p>
                    {authenticated
                      ? 'Your payments and coupons save securely to this email.'
                      : 'Needed so your pass or coupon works on your phone, tablet, and laptop.'}
                  </p>
                </div>
              </div>

              {authenticated ? (
                <div className="unlock-signedin-bar">
                  <div>
                    <small>Signed in email</small>
                    <strong>{user?.email}</strong>
                  </div>
                  <div className="unlock-signedin-actions">
                    <button
                      type="button"
                      className="parent-pill-btn"
                      onClick={handleRefreshStatus}
                      disabled={busy}
                    >
                      🔄 Refresh Status
                    </button>
                    <button
                      type="button"
                      className="parent-pill-btn danger"
                      onClick={handleLogout}
                      disabled={busy}
                    >
                      Switch / Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="unlock-auth-box">
                  <div className="access-sub-toggle">
                    <button
                      type="button"
                      className={authMode === 'register' ? 'active' : ''}
                      onClick={() => {
                        setAuthMode('register')
                        setErrorMsg('')
                      }}
                    >
                      New Parent Account
                    </button>
                    <button
                      type="button"
                      className={authMode === 'login' ? 'active' : ''}
                      onClick={() => {
                        setAuthMode('login')
                        setErrorMsg('')
                      }}
                    >
                      Already Registered? Sign In
                    </button>
                  </div>

                  <form className="unlock-form-grid" onSubmit={handleAuthSubmit}>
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
                      <span>Email ID *</span>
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
                      <span>Password (min 6 chars) *</span>
                      <div className="password-input-wrap">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        />
                        <button
                          type="button"
                          className="password-toggle-btn"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </label>
                    <div className="unlock-form-submit-cell">
                      <button type="submit" className="access-submit-btn" disabled={busy}>
                        {busy
                          ? 'Please wait...'
                          : authMode === 'register'
                            ? 'Create Free Account →'
                            : 'Sign In →'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </section>

            {/* Step 2: Choose Payment or Coupon */}
            <section className="unlock-card">
              <div className="unlock-card-header">
                <span className="unlock-step-badge">2</span>
                <div>
                  <h2>Step 2: Choose How to Unlock</h2>
                  <p>Pick UPI payment (₹{config.planPriceInr} for {config.planDurationDays} days) or enter a coupon code.</p>
                </div>
              </div>

              <div className="unlock-method-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'upi'}
                  className={`unlock-method-tab ${method === 'upi' ? 'active' : ''}`}
                  onClick={() => {
                    setMethod('upi')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                >
                  <span className="unlock-method-icon" aria-hidden="true">
                    💳
                  </span>
                  <div>
                    <strong>Pay ₹{config.planPriceInr} / 30 Days</strong>
                    <small>UPI QR • GPay / PhonePe / Paytm</small>
                  </div>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'coupon'}
                  className={`unlock-method-tab ${method === 'coupon' ? 'active' : ''}`}
                  onClick={() => {
                    setMethod('coupon')
                    setErrorMsg('')
                    setSuccessMsg('')
                  }}
                >
                  <span className="unlock-method-icon" aria-hidden="true">
                    🎟️
                  </span>
                  <div>
                    <strong>Apply Coupon Code</strong>
                    <small>+30 Days • +1 Year • Lifetime</small>
                  </div>
                </button>
              </div>

              {method === 'upi' ? (
                <div className="unlock-upi-section">
                  <div className="unlock-upi-grid">
                    <div className="unlock-qr-card">
                      <div className="access-price-tag">
                        ₹{config.planPriceInr} <span>/ {config.planDurationDays} days</span>
                      </div>
                      <img
                        src={kotakQrImg}
                        alt={`Company UPI QR for ${config.upiPayeeName}`}
                        className="unlock-qr-img"
                      />
                      <div className="unlock-company-label">{config.upiPayeeName}</div>
                    </div>

                    <div className="unlock-upi-instructions">
                      <h3>Pay Easily Using Any UPI App</h3>
                      <ol className="unlock-numbered-list">
                        <li>Scan the QR code or tap the green button below on your phone.</li>
                        <li>
                          Verify payee name: <strong>{config.upiPayeeName}</strong>
                        </li>
                        <li>Copy your 12-digit UTR / Transaction ID and enter it below.</li>
                      </ol>

                      <div className="access-upi-id-row">
                        <div>
                          <small>Company UPI ID</small>
                          <code>{config.upiId}</code>
                        </div>
                        <button type="button" className="access-copy-btn" onClick={handleCopyUpi}>
                          {copiedUpi ? 'Copied ✓' : 'Copy'}
                        </button>
                      </div>

                      <a
                        href={config.upiDeepLink}
                        className="access-upi-app-btn"
                        rel="noopener noreferrer"
                      >
                        <span>📱 Pay ₹{config.planPriceInr} via UPI App</span>
                      </a>
                    </div>
                  </div>

                  {/* Step 3: Submit UTR */}
                  <div className="unlock-subcard">
                    <div className="unlock-subcard-head">
                      <span className="unlock-step-badge small">3</span>
                      <div>
                        <h3>Confirm Your Payment UTR</h3>
                        <p>We verify company bank transfers manually and activate your email ID.</p>
                      </div>
                    </div>

                    {!authenticated ? (
                      <div className="unlock-notice-pill">
                        Please complete <strong>Step 1 (Sign In / Create Account)</strong> above
                        before submitting your UTR.
                      </div>
                    ) : latestPayment?.status === 'pending' ? (
                      <div className="access-pending-box">
                        <div className="access-pending-title">
                          ⏳ Verification Pending — UTR: {latestPayment.utr}
                        </div>
                        <p>
                          Submitted on {formatDate(latestPayment.createdAt)} for ₹
                          {latestPayment.amountInr}. Once verified, <strong>{user?.email}</strong>{' '}
                          unlocks automatically for {config.planDurationDays} days.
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
                        {latestPayment?.status === 'rejected' && (
                          <div className="access-msg error" style={{ marginBottom: 10 }}>
                            Previous UTR ({latestPayment.utr}) was not matched:{' '}
                            {latestPayment.adminNote || 'Please check your UTR and submit again.'}
                          </div>
                        )}
                        <form className="unlock-form-grid" onSubmit={handlePaymentSubmit}>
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
                            <small className="unlock-field-hint">
                              Find it in GPay / PhonePe / Paytm under Payment Details (&quot;UPI Transaction ID&quot; or &quot;UTR&quot;).
                            </small>
                          </label>
                          <label className="access-field">
                            <span>Payer Name in UPI App (optional)</span>
                            <input
                              type="text"
                              value={payerName}
                              onChange={(e) => setPayerName(e.target.value)}
                              placeholder="e.g. Sunil Kumar"
                            />
                          </label>
                          <div className="unlock-form-submit-cell">
                            <button type="submit" className="access-submit-btn" disabled={busy}>
                              {busy ? 'Submitting...' : 'Submit UTR for Verification'}
                            </button>
                          </div>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="unlock-coupon-section">
                  <div className="unlock-subcard">
                    <h3>Enter Coupon Code</h3>
                    <p className="unlock-coupon-hint">
                      Valid coupons add <strong>+30 days</strong>, <strong>+1 year</strong>, or{' '}
                      <strong>Lifetime All-Time Access</strong> directly to your signed-in email
                      account.
                    </p>

                    {!authenticated ? (
                      <div className="unlock-notice-pill">
                        Please complete <strong>Step 1 (Sign In / Create Account)</strong> above
                        before applying a coupon code.
                      </div>
                    ) : (
                      <form className="unlock-coupon-form" onSubmit={handleCouponSubmit}>
                        <input
                          type="text"
                          required
                          minLength={4}
                          maxLength={40}
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Enter coupon code (e.g. WELCOME30)"
                          autoComplete="off"
                          spellCheck={false}
                        />
                        <button type="submit" className="access-submit-btn" disabled={busy}>
                          {busy ? 'Applying...' : 'Apply Coupon'}
                        </button>
                      </form>
                    )}

                    {redeemedCoupons.length > 0 && (
                      <div className="unlock-redeemed-list" style={{ marginTop: 12 }}>
                        <span>Already redeemed on your account:</span>
                        {redeemedCoupons.map((c) => (
                          <span key={c.id} className="unlock-coupon-chip">
                            🎟️ {c.code} ({c.benefitLabel})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {authenticated && payments.length > 0 && (
          <section className="unlock-card">
            <div className="unlock-card-header">
              <span className="unlock-step-badge small">📜</span>
              <div>
                <h2>Recent UPI Verification History</h2>
                <p>Track all submitted UTRs and approvals on {user?.email}.</p>
              </div>
            </div>
            <div className="unlock-history-list">
              {payments.map((p) => (
                <div key={p.id} className="unlock-history-row">
                  <div>
                    <code className="admin-utr-code">{p.utr}</code>
                    <span className="unlock-history-amount">₹{p.amountInr}</span>
                    {p.adminNote && <div className="unlock-field-hint">{p.adminNote}</div>}
                  </div>
                  <div className="unlock-history-right">
                    <span className={`admin-status-pill status-${p.status}`}>{p.status}</span>
                    <small>{formatDate(p.createdAt)}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
