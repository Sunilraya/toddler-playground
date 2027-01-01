import SvgBuddy from './SvgBuddy.jsx'

function summarizeGameSettings(game, gameSettings, customWordsCount) {
  const pills = []
  if (
    game.controls.includes('countRange5_20') ||
    game.controls.includes('countRange5_10')
  ) {
    pills.push(`1–${gameSettings.countMax}`)
  }
  if (game.controls.includes('frameSize')) {
    pills.push(
      gameSettings.countMax === 20
        ? 'Two 10-Frames'
        : `${gameSettings.countMax}-Frame`
    )
  }
  if (game.controls.includes('showHints')) {
    pills.push(gameSettings.showHints ? 'Hints ON' : 'Hints OFF')
  }
  if (game.controls.includes('themeFilter')) {
    const label =
      gameSettings.themeFilter === 'all'
        ? 'All Themes'
        : gameSettings.themeFilter[0].toUpperCase() + gameSettings.themeFilter.slice(1)
    pills.push(label)
  }
  if (game.controls.includes('phonics')) {
    pills.push(gameSettings.phonicsEnabled ? 'Phonics ON' : 'Letters Only')
  }
  if (game.controls.includes('customWords')) {
    pills.push(`${39 + customWordsCount} Words`)
  }
  if (game.controls.includes('typingLetterPool')) {
    pills.push(
      gameSettings.letterPool === 'easy'
        ? 'Easy Keys'
        : gameSettings.letterPool === 'abc'
          ? 'ABC Order'
          : 'A–Z'
    )
  }
  if (game.controls.includes('trainSequence')) {
    pills.push(
      gameSettings.sequenceMode === 'words'
        ? 'Words'
        : gameSettings.sequenceMode === 'abc'
          ? 'ABC'
          : gameSettings.sequenceMode === 'random'
            ? 'Random'
            : 'Words + ABC'
    )
  }
  if (game.controls.includes('bunnySequence')) {
    pills.push(
      gameSettings.sequenceMode === 'easy'
        ? 'Easy Keys'
        : gameSettings.sequenceMode === 'abc'
          ? 'ABC'
          : 'Random A–Z'
    )
  }
  if (game.controls.includes('trainLength')) {
    pills.push(`${gameSettings.length} Keys`)
  }
  if (game.controls.includes('explorerCategory')) {
    const cat = gameSettings.themeFilter || 'animals'
    pills.push(cat[0].toUpperCase() + cat.slice(1))
  }
  pills.push(gameSettings.voiceEnabled ? 'Voice ON' : 'Muted')
  return pills.slice(0, 3)
}

export default function HomePage({
  games,
  gameSettingsMap,
  customWordsCount,
  sleepyTimerMinutes,
  sleepyRemainingSeconds,
  hasFullAccess,
  isLifetime,
  authenticated,
  user,
  latestPayment,
  planPriceInr = 99,
  onPlayGame,
  onOpenGameSettings,
  onOpenSleepySettings,
  onOpenUnlock,
  onOpenAdmin,
}) {
  return (
    <div className="home-page">
      <header className="home-header">
        <div className="home-brand">
          <div className="home-brand-icon anim-float" style={{ '--float-duration': '3.5s' }}>
            <SvgBuddy name="star" size="78%" />
          </div>
          <div>
            <h1 className="home-title">Toddler Learning Playground</h1>
            <p className="home-subtitle">
              {hasFullAccess
                ? isLifetime
                  ? 'All-Time Lifetime Access active — all 11 games unlocked!'
                  : `All 11 games unlocked (${user?.daysRemaining || 30} days remaining)!`
                : `3 free games ready to play • Unlock all 11 games for ₹${planPriceInr}/month`}
            </p>
          </div>
        </div>

        <div className="home-header-controls">
          {hasFullAccess ? (
            <button
              type="button"
              className="home-account-btn unlocked"
              onClick={() => onOpenUnlock('upi', null, null, false)}
            >
              <span aria-hidden="true">{isLifetime ? '🌟' : '⭐'}</span>
              <span>
                {isLifetime
                  ? 'Lifetime Access'
                  : `All Access (${user?.daysRemaining || 30}d left)`}
              </span>
            </button>
          ) : latestPayment?.status === 'pending' ? (
            <button
              type="button"
              className="home-account-btn pending"
              onClick={() => onOpenUnlock('upi', null, null, false)}
            >
              <span aria-hidden="true">⏳</span>
              <span>Verifying UTR</span>
            </button>
          ) : (
            <button
              type="button"
              className="home-unlock-cta-btn"
              onClick={() => onOpenUnlock('upi', null, null, false)}
            >
              <span aria-hidden="true">🔓</span>
              <span>Unlock All • ₹{planPriceInr}/mo</span>
            </button>
          )}

          {!hasFullAccess && (
            <button
              type="button"
              className="home-account-btn"
              onClick={() => onOpenUnlock('coupon', null, null, false)}
            >
              <span aria-hidden="true">🎟️</span>
              <span>{authenticated ? user?.email?.split('@')[0] || 'Coupon' : 'Coupon / Sign In'}</span>
            </button>
          )}

          <button
            type="button"
            className="home-sleepy-btn"
            onClick={onOpenSleepySettings}
          >
            <span aria-hidden="true">🌙</span>
            <span>
              {sleepyTimerMinutes > 0
                ? `Sleepy: ${Math.ceil(sleepyRemainingSeconds / 60)}m`
                : 'Sleepy: Off'}
            </span>
          </button>
        </div>
      </header>

      <section className="home-games-grid" aria-label="Available Learning Games">
        {games.map((game) => {
          const settings = gameSettingsMap[game.id] || game.defaultSettings
          const summaryPills = summarizeGameSettings(game, settings, customWordsCount)
          const isUnlocked = Boolean(game.isFree || hasFullAccess)

          return (
            <article
              key={game.id}
              className={`home-game-card ${isUnlocked ? '' : 'is-locked'}`}
              style={{
                '--game-accent': game.accentColor,
                '--game-bg': game.cardBg,
              }}
            >
              <div className="home-card-top">
                <div className="home-card-visual">
                  {game.photoPreview ? (
                    <img
                      src={game.photoPreview}
                      alt={game.title}
                      className="home-card-photo"
                      draggable={false}
                    />
                  ) : (
                    <SvgBuddy name={game.buddyKey} size="100%" />
                  )}
                </div>
                <div className="home-card-badges">
                  {!hasFullAccess && (
                    <span className={`home-access-badge ${game.isFree ? 'free' : 'pro'}`}>
                      {game.isFree ? 'FREE' : `🔒 ₹${planPriceInr}`}
                    </span>
                  )}
                  <span className="home-card-badge">{game.badge}</span>
                </div>
              </div>

              <div className="home-card-body">
                <h2 className="home-card-title">{game.title}</h2>
                <p className="home-card-desc">{game.description}</p>

                <div className="home-card-pills">
                  {summaryPills.map((pill) => (
                    <span key={pill} className="home-setting-pill">
                      {pill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="home-card-actions">
                <button
                  type="button"
                  className={`home-play-btn ${isUnlocked ? '' : 'locked'}`}
                  onClick={() =>
                    isUnlocked
                      ? onPlayGame(game.id)
                      : onOpenUnlock('upi', game.title, game.id, true)
                  }
                >
                  {isUnlocked ? (
                    <>
                      <span>Play</span>
                      <span aria-hidden="true">▶</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true">🔒</span>
                      <span>Unlock</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="home-settings-btn"
                  onClick={() => onOpenGameSettings(game.id)}
                  aria-label={`Settings for ${game.title}`}
                  title={`Settings for ${game.title}`}
                >
                  <span aria-hidden="true">⚙️</span>
                </button>
              </div>
            </article>
          )
        })}
      </section>

      <footer className="home-footer-bar">
        <span>3 Free Games • Full Monthly Pass ₹{planPriceInr} / 30 Days via Company UPI</span>
        <div className="home-footer-links">
          <button
            type="button"
            className="home-footer-link-btn"
            onClick={() => onOpenUnlock('coupon', null, null, false)}
          >
            Apply Coupon
          </button>
          <span aria-hidden="true">•</span>
          <button type="button" className="home-footer-link-btn" onClick={onOpenAdmin}>
            Admin Portal
          </button>
        </div>
      </footer>
    </div>
  )
}
