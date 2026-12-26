import { useState, useEffect } from 'react'

const QWERTY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
]

/**
 * Optional miniature QWERTY keyboard guide for toddlers learning key locations.
 * Supports mode: 'off' | 'auto5s' | 'always'.
 */
export default function KeyboardHintMap({
  mode = 'off',
  targetLetter = '',
  roundKey = '',
  isHidden = false,
  onSelectLetter,
}) {
  const [timerExpired, setTimerExpired] = useState(false)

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

  if (mode === 'off' || isHidden) return null
  if (mode === 'auto5s' && !timerExpired) return null

  const targetUpper = targetLetter.toUpperCase()

  return (
    <div className="kbd-hint-map anim-fade-slow" aria-label="Keyboard helper map">
      {QWERTY_ROWS.map((row, rowIdx) => (
        <div key={rowIdx} className="kbd-hint-row">
          {row.map((letter) => {
            const isTarget = letter === targetUpper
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
