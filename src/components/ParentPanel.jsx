import { useState, useRef, useEffect, useCallback } from 'react'
import { GAMES_MAP } from '../data/gamesRegistry.js'
import { DEFAULT_WORDS } from '../data/defaultWords.js'
import SvgBuddy, { SVG_BUDDY_CATALOG } from './SvgBuddy.jsx'

const DESKTOP_HOLD_MS = 3000
const MOBILE_HOLD_MS = 1500
const RING_RADIUS = 25
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const RANGE_OPTIONS = {
  countRange5_20: {
    title: 'Number Range',
    options: [
      { value: 5, label: '1–5' },
      { value: 10, label: '1–10' },
      { value: 20, label: '1–20' },
    ],
  },
  countRange5_10: {
    title: 'Number Range',
    options: [
      { value: 5, label: '1–5' },
      { value: 10, label: '1–10' },
    ],
  },
  frameSize: {
    title: 'Tray Size',
    options: [
      { value: 5, label: '5-Frame (1–5)' },
      { value: 10, label: '10-Frame (1–10)' },
      { value: 20, label: 'Two 10-Frames (1–20)' },
    ],
  },
}

const TYPING_LETTER_POOLS = [
  { id: 'all', label: 'All A–Z' },
  { id: 'abc', label: 'ABC Order' },
  { id: 'easy', label: 'Easy Keys' },
]

const TRAIN_SEQUENCES = [
  { id: 'mixed', label: 'Words + ABC' },
  { id: 'words', label: '3–4 Letter Words' },
  { id: 'abc', label: 'ABC Chunks' },
  { id: 'random', label: 'Random A–Z' },
]

const BUNNY_SEQUENCES = [
  { id: 'random', label: 'Random A–Z' },
  { id: 'easy', label: 'Easy Keys' },
  { id: 'abc', label: 'ABC Order' },
]

const SEQUENCE_LENGTHS = [3, 4, 5]

const KEYBOARD_HINT_OPTIONS = [
  { id: 'off', label: 'Off' },
  { id: 'auto5s', label: 'Auto after 5s' },
  { id: 'always', label: 'Always On' },
]

const EXPLORER_START_CATEGORIES = [
  { id: 'animals', label: 'Animals' },
  { id: 'birds', label: 'Birds' },
  { id: 'vegetables', label: 'Vegetables' },
  { id: 'fruits', label: 'Fruits' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'all', label: 'All' },
]

const THEME_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'fruits', label: 'Fruits' },
  { id: 'animals', label: 'Animals' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'birds', label: 'Birds' },
]

const SLEEPY_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
  { value: 20, label: '20 min' },
  { value: 30, label: '30 min' },
]

const COLOR_SWATCHES = [
  '#FF6B6B',
  '#FF9F1C',
  '#FFD166',
  '#06D6A0',
  '#4CC9F0',
  '#118AB2',
  '#9B5DE5',
  '#F15BB5',
]

const QUICK_EMOJIS = ['🚂', '🦖', '🍓', '🧸', '🦋', '🪁', '🍪', '🚲', '🐢', '🐝', '🚀', '🌸']

function formatRemaining(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function resizeImageFileToDataUrl(file, maxSize = 280) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image format.'))
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = maxSize
        canvas.height = maxSize
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas unavailable.'))
          return
        }
        // Center-crop square
        const side = Math.min(img.width, img.height)
        const sx = (img.width - side) / 2
        const sy = (img.height - side) / 2
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

function HoldCornerButton({
  icon,
  holdMs = DESKTOP_HOLD_MS,
  ringColor = '#06D6A0',
  title,
  ariaLabel,
  onTrigger,
}) {
  const [holdProgress, setHoldProgress] = useState(0)
  const [isHolding, setIsHolding] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const holdStartRef = useRef(0)
  const rafRef = useRef(null)
  const hintTimerRef = useRef(null)

  const cancelHold = useCallback((wasEarlyRelease = false) => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setIsHolding(false)
    setHoldProgress(0)
    if (wasEarlyRelease) {
      setShowHint(true)
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
      hintTimerRef.current = setTimeout(() => setShowHint(false), 1400)
    }
  }, [])

  useEffect(() => {
    return () => {
      cancelHold(false)
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    }
  }, [cancelHold])

  const stepHold = useCallback(() => {
    const elapsed = performance.now() - holdStartRef.current
    const ratio = Math.min(1, elapsed / holdMs)
    setHoldProgress(ratio)

    if (ratio >= 1) {
      cancelHold(false)
      onTrigger()
    } else {
      rafRef.current = requestAnimationFrame(stepHold)
    }
  }, [cancelHold, holdMs, onTrigger])

  const startHold = useCallback(
    (e) => {
      e.stopPropagation()
      if (e.button !== undefined && e.button !== 0) return
      cancelHold(false)
      setShowHint(false)
      setIsHolding(true)
      holdStartRef.current = performance.now()
      rafRef.current = requestAnimationFrame(stepHold)
    },
    [cancelHold, stepHold]
  )

  const dashOffset = RING_CIRCUMFERENCE * (1 - holdProgress)
  const holdSecondsLabel = (holdMs / 1000).toFixed(holdMs % 1000 === 0 ? 0 : 1)

  return (
    <div className="corner-hold-wrap">
      {showHint && (
        <span className="corner-hold-tip anim-pop-in">
          Hold {holdSecondsLabel}s
        </span>
      )}
      <button
        type="button"
        className={`parent-corner-btn ${isHolding ? 'holding' : ''}`}
        onPointerDown={startHold}
        onPointerUp={(e) => {
          e.stopPropagation()
          if (isHolding && holdProgress < 1) {
            cancelHold(true)
          } else {
            cancelHold(false)
          }
        }}
        onPointerLeave={() => cancelHold(false)}
        onPointerCancel={() => cancelHold(false)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
        title={title}
        aria-label={ariaLabel}
      >
        <svg className="parent-corner-ring" viewBox="0 0 58 58" aria-hidden="true">
          <circle
            cx="29"
            cy="29"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(36, 48, 94, 0.14)"
            strokeWidth="4"
          />
          {holdProgress > 0 && (
            <circle
              cx="29"
              cy="29"
              r={RING_RADIUS}
              fill="none"
              stroke={ringColor}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          )}
        </svg>
        <span className="parent-corner-icon" aria-hidden="true">
          {icon}
        </span>
      </button>
    </div>
  )
}

export function ParentCornerControls({ isTouchDevice, showHome, onGoHome, onUnlock }) {
  const holdMs = isTouchDevice ? MOBILE_HOLD_MS : DESKTOP_HOLD_MS

  return (
    <div className="parent-corner-bar">
      {isTouchDevice && showHome && (
        <HoldCornerButton
          icon="🏠"
          holdMs={MOBILE_HOLD_MS}
          ringColor="#4CC9F0"
          title="Hold 1.5 seconds to return to Games Home"
          ariaLabel="Hold 1.5 seconds to return to Games Home"
          onTrigger={onGoHome}
        />
      )}
      <HoldCornerButton
        icon={isTouchDevice ? '⚙️' : '🔒'}
        holdMs={holdMs}
        ringColor="#06D6A0"
        title={
          isTouchDevice
            ? 'Hold 1.5 seconds to open Game Settings'
            : 'Hold 3 seconds (or press Ctrl+Shift+P) to open Game Settings'
        }
        ariaLabel="Hold to open Parent Corner Settings"
        onTrigger={onUnlock}
      />
    </div>
  )
}

export default function ParentPanel({
  targetGameId, // game id string OR null when editing Sleepy Moon only
  gameSettings,
  onUpdateGameSetting,
  onResetGameSettings,
  customWords,
  allExistingWords,
  onAddCustomWord,
  onDeleteCustomWord,
  onResetCustomWords,
  sleepyTimerMinutes,
  onUpdateSleepyTimer,
  sleepyState,
  onTestSleepyMoon,
  onWakeFromSleepyMoon,
  isInGame,
  onGoHome,
  isFullscreen,
  onExitFullscreen,
  accountSummary,
  onOpenAccessModal,
  onClose,
}) {
  const gameMeta = targetGameId ? GAMES_MAP[targetGameId] : null
  const controls = gameMeta?.controls || []
  const rangeControlKey = ['countRange5_20', 'countRange5_10', 'frameSize'].find((k) =>
    controls.includes(k)
  )
  const rangeConfig = rangeControlKey ? RANGE_OPTIONS[rangeControlKey] : null

  const [wordText, setWordText] = useState('')
  const [iconType, setIconType] = useState('photo')
  const [iconValue, setIconValue] = useState('/images/words/star.jpg')
  const [customEmoji, setCustomEmoji] = useState('🚂')
  const [wordColor, setWordColor] = useState(COLOR_SWATCHES[0])
  const [wordCategory, setWordCategory] = useState('all')
  const [formError, setFormError] = useState('')
  const [uploadedPreview, setUploadedPreview] = useState('')

  const handleUploadPhoto = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 260)
      setUploadedPreview(dataUrl)
      setIconType('photo')
      setIconValue(dataUrl)
      setFormError('')
    } catch (err) {
      setFormError(err.message || 'Could not load that image.')
    }
  }

  const handleWordSubmit = (e) => {
    e.preventDefault()
    const cleaned = wordText.trim().toUpperCase()
    if (!/^[A-Z]{3,4}$/.test(cleaned)) {
      setFormError('Please enter 3 or 4 letters (A–Z only).')
      return
    }
    if (allExistingWords.some((w) => w.word === cleaned)) {
      setFormError(`"${cleaned}" is already in the word list!`)
      return
    }

    const chosenEmoji = customEmoji.trim() || '🌟'
    onAddCustomWord({
      id: `custom-${Date.now()}`,
      word: cleaned,
      category: wordCategory,
      iconType,
      iconValue: iconType === 'emoji' ? chosenEmoji : iconValue,
      color: wordColor,
    })

    setWordText('')
    setFormError('')
  }

  return (
    <div
      className="parent-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={gameMeta ? `${gameMeta.title} Settings` : 'Sleepy Moon Settings'}
    >
      <div className="parent-panel" onClick={(e) => e.stopPropagation()}>
        <div className="parent-panel-header">
          <h2 className="parent-panel-title">
            <span aria-hidden="true">{gameMeta ? '⚙️' : '🌙'}</span>
            <span>{gameMeta ? `${gameMeta.title} — Settings` : 'Sleepy Moon Wind-Down'}</span>
          </h2>
          <button
            type="button"
            className="parent-close-btn"
            onClick={onClose}
            aria-label="Close Settings"
          >
            ✕
          </button>
        </div>

        <div className="parent-panel-body">
          {/* Game-Specific Settings */}
          {(rangeConfig || controls.includes('themeFilter') || controls.includes('showHints')) && (
            <div className="parent-grid-2">
              {rangeConfig && (
                <section className="parent-section">
                  <h3 className="parent-section-title">{rangeConfig.title}</h3>
                  <div className="parent-pill-row">
                    {rangeConfig.options.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`parent-pill-btn ${
                          gameSettings.countMax === opt.value ? 'active' : ''
                        }`}
                        onClick={() => onUpdateGameSetting(targetGameId, 'countMax', opt.value)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {controls.includes('themeFilter') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Theme Filter</h3>
                  <div className="parent-pill-row">
                    {THEME_FILTERS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`parent-pill-btn ${
                          gameSettings.themeFilter === t.id ? 'active' : ''
                        }`}
                        onClick={() => onUpdateGameSetting(targetGameId, 'themeFilter', t.id)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {controls.includes('showHints') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Basket Slot Hints</h3>
                  <div className="parent-pill-row">
                    <button
                      type="button"
                      className={`parent-pill-btn ${gameSettings.showHints ? 'on' : ''}`}
                      onClick={() =>
                        onUpdateGameSetting(targetGameId, 'showHints', !gameSettings.showHints)
                      }
                    >
                      Dotted Slots: {gameSettings.showHints ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Typing Game Settings */}
          {(controls.includes('typingLetterPool') ||
            controls.includes('trainSequence') ||
            controls.includes('bunnySequence') ||
            controls.includes('trainLength') ||
            controls.includes('keyboardHint')) && (
            <div className="parent-grid-2">
              {controls.includes('typingLetterPool') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Letter Pool</h3>
                  <div className="parent-pill-row">
                    {TYPING_LETTER_POOLS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`parent-pill-btn ${
                          gameSettings.letterPool === opt.id ? 'active' : ''
                        }`}
                        onClick={() => onUpdateGameSetting(targetGameId, 'letterPool', opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {(controls.includes('trainSequence') || controls.includes('bunnySequence')) && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Letter Sequence</h3>
                  <div className="parent-pill-row">
                    {(controls.includes('trainSequence') ? TRAIN_SEQUENCES : BUNNY_SEQUENCES).map(
                      (opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`parent-pill-btn ${
                            gameSettings.sequenceMode === opt.id ? 'active' : ''
                          }`}
                          onClick={() =>
                            onUpdateGameSetting(targetGameId, 'sequenceMode', opt.id)
                          }
                        >
                          {opt.label}
                        </button>
                      )
                    )}
                  </div>
                </section>
              )}

              {controls.includes('trainLength') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Letters Per Round</h3>
                  <div className="parent-pill-row">
                    {SEQUENCE_LENGTHS.map((len) => (
                      <button
                        key={len}
                        type="button"
                        className={`parent-pill-btn ${
                          gameSettings.length === len ? 'active' : ''
                        }`}
                        onClick={() => onUpdateGameSetting(targetGameId, 'length', len)}
                      >
                        {len} Keys
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {controls.includes('keyboardHint') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">QWERTY Key Helper Map</h3>
                  <div className="parent-pill-row">
                    {KEYBOARD_HINT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`parent-pill-btn ${
                          gameSettings.keyboardHint === opt.id ? 'active' : ''
                        }`}
                        onClick={() =>
                          onUpdateGameSetting(targetGameId, 'keyboardHint', opt.id)
                        }
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* World Explorer Settings */}
          {(controls.includes('explorerCategory') || controls.includes('explorerBehavior')) && (
            <div className="parent-grid-2">
              {controls.includes('explorerCategory') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Starting Category</h3>
                  <div className="parent-pill-row">
                    {EXPLORER_START_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`parent-pill-btn ${
                          gameSettings.themeFilter === cat.id ? 'active' : ''
                        }`}
                        onClick={() =>
                          onUpdateGameSetting(targetGameId, 'themeFilter', cat.id)
                        }
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {controls.includes('explorerBehavior') && (
                <section className="parent-section">
                  <h3 className="parent-section-title">Playback Options</h3>
                  <div className="parent-pill-row">
                    <button
                      type="button"
                      className={`parent-pill-btn ${gameSettings.autoSpeak ? 'on' : ''}`}
                      onClick={() =>
                        onUpdateGameSetting(
                          targetGameId,
                          'autoSpeak',
                          !gameSettings.autoSpeak
                        )
                      }
                    >
                      Auto-Speak Name: {gameSettings.autoSpeak ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      className={`parent-pill-btn ${gameSettings.autoSound ? 'on' : ''}`}
                      onClick={() =>
                        onUpdateGameSetting(
                          targetGameId,
                          'autoSound',
                          !gameSettings.autoSound
                        )
                      }
                    >
                      Auto-Play Sound: {gameSettings.autoSound ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      className={`parent-pill-btn ${gameSettings.shuffleOrder ? 'on' : ''}`}
                      onClick={() =>
                        onUpdateGameSetting(
                          targetGameId,
                          'shuffleOrder',
                          !gameSettings.shuffleOrder
                        )
                      }
                    >
                      Order: {gameSettings.shuffleOrder ? 'Shuffled' : 'Ordered'}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {gameMeta && (
            <section className="parent-section">
              <h3 className="parent-section-title">Audio & Speech (This Game)</h3>
              <div className="parent-pill-row">
                {controls.includes('voice') && (
                  <button
                    type="button"
                    className={`parent-pill-btn ${gameSettings.voiceEnabled ? 'on' : ''}`}
                    onClick={() =>
                      onUpdateGameSetting(
                        targetGameId,
                        'voiceEnabled',
                        !gameSettings.voiceEnabled
                      )
                    }
                  >
                    Voice: {gameSettings.voiceEnabled ? 'ON' : 'OFF'}
                  </button>
                )}

                {controls.includes('phonics') && (
                  <button
                    type="button"
                    className={`parent-pill-btn ${gameSettings.phonicsEnabled ? 'on' : ''}`}
                    onClick={() =>
                      onUpdateGameSetting(
                        targetGameId,
                        'phonicsEnabled',
                        !gameSettings.phonicsEnabled
                      )
                    }
                  >
                    Phonics: {gameSettings.phonicsEnabled ? 'Letter + Phonics' : 'Letter Name Only'}
                  </button>
                )}

                {controls.includes('sfx') && (
                  <button
                    type="button"
                    className={`parent-pill-btn ${gameSettings.sfxEnabled ? 'on' : ''}`}
                    onClick={() =>
                      onUpdateGameSetting(targetGameId, 'sfxEnabled', !gameSettings.sfxEnabled)
                    }
                  >
                    Music & SFX: {gameSettings.sfxEnabled ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Custom Word Manager (Word Builder only) */}
          {controls.includes('customWords') && (
            <section className="parent-section">
              <h3 className="parent-section-title">
                Custom Word Manager (3–4 Letters)
              </h3>

              <form className="parent-word-form" onSubmit={handleWordSubmit}>
                <div className="parent-input-row">
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="WORD"
                    className="parent-text-input word-input"
                    value={wordText}
                    onChange={(e) => {
                      const onlyAz = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase()
                      setWordText(onlyAz)
                      if (formError) setFormError('')
                    }}
                    aria-label="Custom 3 to 4 letter word"
                  />

                  <select
                    className="parent-select"
                    value={wordCategory}
                    onChange={(e) => setWordCategory(e.target.value)}
                    aria-label="Custom word category"
                  >
                    <option value="all">All Themes</option>
                    <option value="fruits">Fruits</option>
                    <option value="animals">Animals</option>
                    <option value="vehicles">Vehicles</option>
                    <option value="birds">Birds</option>
                    <option value="daily">Daily Life</option>
                  </select>

                  <button type="submit" className="parent-primary-btn">
                    + Add Word
                  </button>
                </div>

                {formError && <p className="parent-error-msg">{formError}</p>}

                <div className="parent-input-row">
                  <button
                    type="button"
                    className={`parent-pill-btn ${iconType === 'photo' ? 'active' : ''}`}
                    onClick={() => {
                      setIconType('photo')
                      if (!iconValue.startsWith('/') && !iconValue.startsWith('data:')) {
                        setIconValue(uploadedPreview || '/images/words/star.jpg')
                      }
                    }}
                  >
                    Real Photo
                  </button>
                  <button
                    type="button"
                    className={`parent-pill-btn ${iconType === 'emoji' ? 'active' : ''}`}
                    onClick={() => setIconType('emoji')}
                  >
                    Emoji
                  </button>
                  <button
                    type="button"
                    className={`parent-pill-btn ${iconType === 'svg' ? 'active' : ''}`}
                    onClick={() => {
                      setIconType('svg')
                      if (iconValue.includes('/') || iconValue.startsWith('data:')) {
                        setIconValue('star')
                      }
                    }}
                  >
                    Illustration
                  </button>

                  <div className="parent-swatches" aria-label="Card color">
                    {COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`parent-swatch ${wordColor === hex ? 'active' : ''}`}
                        style={{ background: hex }}
                        onClick={() => setWordColor(hex)}
                        aria-label={`Color ${hex}`}
                      />
                    ))}
                  </div>
                </div>

                {iconType === 'photo' && (
                  <div className="parent-word-form">
                    <div className="parent-input-row">
                      <label className="parent-pill-btn" style={{ cursor: 'pointer' }}>
                        📷 Upload Custom Photo
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={handleUploadPhoto}
                        />
                      </label>
                      {uploadedPreview && (
                        <button
                          type="button"
                          className={`parent-icon-choice ${
                            iconValue === uploadedPreview ? 'active' : ''
                          }`}
                          onClick={() => setIconValue(uploadedPreview)}
                          title="Uploaded photo"
                        >
                          <img
                            src={uploadedPreview}
                            alt="Uploaded"
                            style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 8 }}
                          />
                        </button>
                      )}
                    </div>
                    <div className="parent-icon-grid" aria-label="Choose real photo">
                      {DEFAULT_WORDS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`parent-icon-choice ${
                            iconValue === item.iconValue ? 'active' : ''
                          }`}
                          onClick={() => setIconValue(item.iconValue)}
                          title={item.word}
                        >
                          <img
                            src={item.iconValue}
                            alt={item.word}
                            style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 8 }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {iconType === 'svg' && (
                  <div className="parent-icon-grid" aria-label="Choose illustration">
                    {SVG_BUDDY_CATALOG.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`parent-icon-choice ${iconValue === item.key ? 'active' : ''}`}
                        onClick={() => setIconValue(item.key)}
                        title={item.label}
                      >
                        <SvgBuddy name={item.key} size={30} />
                      </button>
                    ))}
                  </div>
                )}

                {iconType === 'emoji' && (
                  <div className="parent-input-row">
                    <input
                      type="text"
                      maxLength={4}
                      className="parent-text-input"
                      style={{ width: 78, textAlign: 'center', fontSize: '1.35rem' }}
                      value={customEmoji}
                      onChange={(e) => setCustomEmoji(e.target.value)}
                      aria-label="Custom emoji"
                    />
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        className={`parent-icon-choice ${customEmoji === em ? 'active' : ''}`}
                        onClick={() => setCustomEmoji(em)}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {customWords.length > 0 && (
                <>
                  <div className="parent-custom-list">
                    {customWords.map((cw) => (
                      <div
                        key={cw.id}
                        className="parent-word-chip"
                        style={{ borderColor: cw.color }}
                      >
                        {cw.iconType === 'photo' ? (
                          <img
                            src={cw.iconValue}
                            alt={cw.word}
                            style={{ width: 26, height: 26, objectFit: 'cover', borderRadius: 6 }}
                          />
                        ) : (
                          <SvgBuddy
                            name={cw.iconType === 'svg' ? cw.iconValue : 'star'}
                            emoji={cw.iconType === 'emoji' ? cw.iconValue : ''}
                            size={26}
                          />
                        )}
                        <span>{cw.word}</span>
                        <button
                          type="button"
                          className="parent-word-delete"
                          onClick={() => onDeleteCustomWord(cw.id)}
                          aria-label={`Delete ${cw.word}`}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="parent-pill-btn danger"
                      onClick={onResetCustomWords}
                    >
                      Clear Custom Words
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {/* Sleepy Moon Timer */}
          <section className="parent-section">
            <h3 className="parent-section-title">
              Sleepy Moon Wind-Down
              {sleepyTimerMinutes > 0 && !sleepyState.isSleepy && (
                <span style={{ marginLeft: 10, color: '#05A87D', textTransform: 'none' }}>
                  ({formatRemaining(sleepyState.remainingSeconds)} left)
                </span>
              )}
            </h3>
            <div className="parent-pill-row">
              {SLEEPY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`parent-pill-btn ${
                    sleepyTimerMinutes === opt.value ? 'active' : ''
                  }`}
                  onClick={() => onUpdateSleepyTimer(opt.value)}
                >
                  {opt.label}
                </button>
              ))}

              <button
                type="button"
                className="parent-pill-btn sleepy"
                onClick={() => {
                  onTestSleepyMoon()
                  onClose()
                }}
              >
                🌙 Test Sleepy Moon Now
              </button>

              {sleepyState.isSleepy && (
                <button
                  type="button"
                  className="parent-pill-btn on"
                  onClick={() => {
                    onWakeFromSleepyMoon()
                    onClose()
                  }}
                >
                  ☀️ Wake Up
                </button>
              )}
            </div>
          </section>

          {/* Footer Utilities */}
          <div className="parent-footer-actions">
            <div className="parent-pill-row">
              {onOpenAccessModal && (
                <button
                  type="button"
                  className="parent-pill-btn"
                  onClick={() => {
                    onClose()
                    onOpenAccessModal()
                  }}
                >
                  {accountSummary || '🔐 Account & Pass'}
                </button>
              )}
              {gameMeta && (
                <button
                  type="button"
                  className="parent-pill-btn danger"
                  onClick={() => onResetGameSettings(targetGameId)}
                >
                  Reset {gameMeta.shortLabel} Settings
                </button>
              )}
              {isInGame && (
                <button
                  type="button"
                  className="parent-pill-btn"
                  onClick={() => {
                    onGoHome()
                    onClose()
                  }}
                >
                  🏠 Back to Games Home
                </button>
              )}
            </div>

            <div className="parent-pill-row">
              {isFullscreen && (
                <button
                  type="button"
                  className="parent-pill-btn"
                  onClick={() => {
                    onExitFullscreen()
                    onClose()
                  }}
                >
                  Exit Fullscreen
                </button>
              )}
              <button type="button" className="parent-primary-btn" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
