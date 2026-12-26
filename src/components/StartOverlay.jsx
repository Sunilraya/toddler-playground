import SvgBuddy from './SvgBuddy.jsx'

export default function StartOverlay({
  isPaused,
  gameTitle = 'Toddler Playground',
  buddyKey = 'duck',
  onStart,
  onGoHome,
}) {
  return (
    <div
      className="start-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={isPaused ? 'Game Paused' : 'Start Playing'}
    >
      <div className="start-card anim-pop-in">
        <div className="start-buddies-row" aria-hidden="true">
          <div className="anim-float" style={{ '--float-delay': '0s' }}>
            <SvgBuddy name={buddyKey} size={84} />
          </div>
          <div className="anim-float" style={{ '--float-delay': '0.5s' }}>
            <SvgBuddy name="star" size={76} />
          </div>
        </div>

        <h1 className="start-title">
          {isPaused ? `Paused — ${gameTitle}` : gameTitle}
        </h1>
        <p className="start-subtitle">
          {isPaused
            ? 'Ready to jump back into the fun?'
            : 'Click below to play in fullscreen!'}
        </p>

        <div className="start-actions">
          <button
            type="button"
            className={`play-big-btn ${isPaused ? 'resume' : ''}`}
            onClick={onStart}
          >
            <span>{isPaused ? 'RESUME' : 'PLAY!'}</span>
            <span aria-hidden="true">▶</span>
          </button>

          {onGoHome && (
            <button
              type="button"
              className="start-home-btn"
              onClick={onGoHome}
            >
              <span aria-hidden="true">🏠</span>
              <span>Back to Games Home</span>
            </button>
          )}
        </div>

        <p className="start-hint">
          Parents: Press Esc to pause • Hold 🔒 or Ctrl+Shift+P for game settings
        </p>
      </div>
    </div>
  )
}
