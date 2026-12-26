import SvgBuddy from './SvgBuddy.jsx'

export default function StartOverlay({ isPaused, onStart }) {
  return (
    <div className="start-overlay" role="dialog" aria-modal="true" aria-label={isPaused ? 'Game Paused' : 'Start Playing'}>
      <div className="start-card anim-pop-in">
        <div className="start-buddies-row" aria-hidden="true">
          <div className="anim-float" style={{ '--float-delay': '0s' }}>
            <SvgBuddy name="duck" size={76} />
          </div>
          <div className="anim-float" style={{ '--float-delay': '0.5s' }}>
            <SvgBuddy name="bus" size={82} />
          </div>
          <div className="anim-float" style={{ '--float-delay': '1s' }}>
            <SvgBuddy name="apple" size={76} />
          </div>
        </div>

        <h1 className="start-title">
          {isPaused ? 'Paused' : 'Toddler Playground'}
        </h1>
        <p className="start-subtitle">
          {isPaused
            ? 'Ready to jump back into the fun?'
            : 'Count, pop letters, and build happy words!'}
        </p>

        <button
          type="button"
          className={`play-big-btn ${isPaused ? 'resume' : ''}`}
          onClick={onStart}
        >
          <span>{isPaused ? 'RESUME' : 'PLAY!'}</span>
          <span aria-hidden="true">▶</span>
        </button>

        <p className="start-hint">
          Parents: Press Esc to pause • Hold 🔒 or Ctrl+Shift+P for settings
        </p>
      </div>
    </div>
  )
}
