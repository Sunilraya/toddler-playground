import { useState, useEffect } from 'react'

const QWERTY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
]

function detectTouchOrNarrow() {
  if (typeof window === 'undefined') return false
  return (
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    window.innerWidth <= 820
  )
}

/**
 * Miniature QWERTY keyboard for typing games.
 * - On desktop: hidden when mode === 'off', auto-fades in when 'auto5s', always shown when 'always'.
 * - On mobile / touch screens: always shown as tappable on-screen keys while respecting hint mode.
 */
export default function KeyboardHintMap({
  mode = 'off',
  targetLetter = '',
  roundKey = '',
  isHidden = false,
  onSelectLetter,
}) {
  const [timerExpired, setTimerExpired] = useState(false)
  const [isTouchOrNarrow, setIsTouchOrNarrow] = useState(detectTouchOrNarrow)

  useEffect(() => {
    const onResize = () => setIsTouchOrNarrow(detectTouchOrNarrow())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (mode !== 'auto5s' || isHidden) {
      setTimerExpired(false)
      return undefined
    }
    setTimerExpired(false)
    const id = setTimeout(() => {
      setTimerExpired(true)
    }, 5000)
    return () => clearTimeout(id)
  }, [mode, targetLetter, roundKey, isHidden])

  if (isHidden) return null

  const showKeyboard = isTouchOrNarrow
    ? true
    : mode === 'always' || (mode === 'auto5s' && timerExpired)

  if (!showKeyboard) return null

  const showTargetHighlight =
    mode === 'always' || (mode === 'auto5s' && timerExpired)
  const targetUpper = targetLetter.toUpperCase()

  return (
    <div
      className={`kbd-hint-map ${!isTouchOrNarrow ? 'anim-fade-slow' : ''}`}
      aria-label="On-screen keyboard"
    >
      {QWERTY_ROWS.map((row, rowIdx) => (
        <div key={rowIdx} className="kbd-hint-row">
          {row.map((letter) => {
            const isTarget = showTargetHighlight && letter === targetUpper
            return (
              <button
                key={letter}
                type="button"
                className={`kbd-hint-key ${isTarget ? 'target anim-pulse-cue' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  if (onSelectLetter) onSelectLetter(letter, e.clientX, e.clientY)
                }}
                tabIndex={-1}
                aria-label={`Key ${letter}`}
              >
                {letter}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
