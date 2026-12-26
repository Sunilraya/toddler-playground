import { useState, useEffect, useRef, useCallback } from 'react'
import SvgBuddy, { getBuddiesByTheme, pluralizeBuddy } from '../components/SvgBuddy.jsx'
import { getElementCenter, pickRandomItem } from '../utils/gameHelpers.js'

const PACING_COOLDOWN_MS = 600

export default function TenFrameMode({
  countMax = 5,
  themeFilter = 'all',
  audio,
  particleRef,
  isActive,
}) {
  const [count, setCount] = useState(0)
  const [buddyKey, setBuddyKey] = useState(() => {
    const pool = getBuddiesByTheme(themeFilter)
    return pickRandomItem(pool) || 'apple'
  })
  const [isRoundDone, setIsRoundDone] = useState(false)
  const [bounceCellIdx, setBounceCellIdx] = useState(null)

  const countRef = useRef(count)
  countRef.current = count
  const isDoneRef = useRef(isRoundDone)
  isDoneRef.current = isRoundDone
  const lastStepTimeRef = useRef(0)

  const cellRefs = useRef({})
  const resetTimerRef = useRef(null)
  const bounceTimerRef = useRef(null)

  useEffect(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    const pool = getBuddiesByTheme(themeFilter)
    setBuddyKey(pickRandomItem(pool) || 'apple')
    setCount(0)
    setIsRoundDone(false)
    setBounceCellIdx(null)
  }, [countMax, themeFilter])

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      if (bounceTimerRef.current) clearTimeout(bounceTimerRef.current)
    }
  }, [])

  const advanceNextSlot = useCallback(
    (clientX, clientY) => {
      const now = performance.now()
      if (now - lastStepTimeRef.current < PACING_COOLDOWN_MS) {
        return
      }
      if (isDoneRef.current) return

      const curCount = countRef.current
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(cellRefs.current[curCount])

      lastStepTimeRef.current = now
      const nextCount = curCount + 1
      setCount(nextCount)
      audio.playPop(nextCount)
      particleRef.current?.twinkle(center.x, center.y, 12)

      if (nextCount >= countMax) {
        isDoneRef.current = true
        setIsRoundDone(true)
        audio.playAchievementMusic()
        audio.speak(`Hooray! ${nextCount} ${pluralizeBuddy(buddyKey, nextCount)}!`)

        const w = window.innerWidth
        const h = window.innerHeight
        particleRef.current?.burst(w * 0.3, h * 0.4, 38)
        particleRef.current?.burst(w * 0.7, h * 0.4, 38)
        particleRef.current?.burst(w * 0.5, h * 0.25, 44)

        resetTimerRef.current = setTimeout(() => {
          const pool = getBuddiesByTheme(themeFilter)
          setBuddyKey((prev) => pickRandomItem(pool, prev) || 'apple')
          setCount(0)
          isDoneRef.current = false
          setIsRoundDone(false)
          resetTimerRef.current = null
        }, 2900)
      } else if (nextCount === 10 && countMax === 20) {
        audio.playAchievementMusic()
        audio.speak('Ten! Full ten-frame!')
        particleRef.current?.burst(center.x, center.y, 34)
      } else if (nextCount % 5 === 0) {
        audio.playFanfare()
        audio.speak(`${nextCount}! Full row!`)
        particleRef.current?.burst(center.x, center.y, 30)
      } else {
        audio.speak(String(nextCount))
      }
    },
    [audio, buddyKey, countMax, particleRef, themeFilter]
  )

  const handleCellClick = useCallback(
    (idx, e) => {
      e.stopPropagation()
      if (!isActive) return

      if (isDoneRef.current) {
        particleRef.current?.twinkle(e.clientX, e.clientY, 8)
        return
      }

      const curCount = countRef.current
      if (idx === curCount) {
        advanceNextSlot(e.clientX, e.clientY)
      } else if (idx < curCount) {
        // Already filled slot: gently remind its ordinal position
        audio.playPop(idx + 1)
        audio.speak(String(idx + 1))
        setBounceCellIdx(idx)
        if (bounceTimerRef.current) clearTimeout(bounceTimerRef.current)
        bounceTimerRef.current = setTimeout(() => setBounceCellIdx(null), 460)
      } else {
        // Future cell: gentle sparkle & guide back to next glowing cell
        particleRef.current?.twinkle(e.clientX, e.clientY, 7)
        audio.playTwinkleChime()
      }
    },
    [advanceNextSlot, audio, isActive, particleRef]
  )

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const nextExpected = countRef.current + 1
      const isMatchingDigit =
        /^[1-9]$/.test(e.key) && Number(e.key) === nextExpected

      if (e.key === ' ' || e.key === 'Enter' || isMatchingDigit) {
        e.preventDefault()
        advanceNextSlot()
      } else if (e.key.length === 1) {
        const nextCellCenter = getElementCenter(cellRefs.current[countRef.current])
        particleRef.current?.twinkle(nextCellCenter.x, nextCellCenter.y, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, advanceNextSlot, audio, particleRef])

  const trayCount = countMax <= 10 ? 1 : 2
  const cellsPerTray = countMax === 5 ? 5 : 10
  const isDual = trayCount === 2

  return (
    <div
      className="count-game-stage"
      onClick={(e) => {
        if (e.target === e.currentTarget && isActive) {
          particleRef.current?.twinkle(e.clientX, e.clientY, 8)
          audio.playTwinkleChime()
        }
      }}
    >
      <div className="count-prompt-pill" style={{ cursor: 'default' }}>
        <span>
          {isRoundDone ? `Hooray! ${count}!` : 'Tap the glowing box!'}
        </span>
        <span className="count-prompt-num">
          {count} / {countMax}
        </span>
      </div>

      <div className="tenframe-trays-wrap">
        {Array.from({ length: trayCount }, (_, trayIdx) => {
          const offset = trayIdx * 10
          return (
            <div
              key={trayIdx}
              className={`tenframe-board ${isDual ? 'dual-mode' : ''}`}
              aria-label={`Counting tray ${trayIdx + 1}`}
            >
              {Array.from({ length: cellsPerTray }, (_, cellOffset) => {
                const idx = offset + cellOffset
                const isFilled = idx < count
                const isNext = !isRoundDone && idx === count
                const isBouncing = bounceCellIdx === idx

                return (
                  <button
                    key={idx}
                    ref={(el) => {
                      cellRefs.current[idx] = el
                    }}
                    type="button"
                    className={`tenframe-cell ${isFilled ? 'filled-cell' : ''} ${
                      isNext ? 'next-cell anim-pulse-cue' : ''
                    } ${isBouncing ? 'anim-wiggle' : ''}`}
                    onClick={(e) => handleCellClick(idx, e)}
                    aria-label={
                      isFilled
                        ? `Slot ${idx + 1} filled`
                        : isNext
                          ? `Tap slot ${idx + 1}`
                          : `Empty slot ${idx + 1}`
                    }
                  >
                    {isFilled ? (
                      <div className="tenframe-cell-buddy anim-pop-in">
                        <SvgBuddy name={buddyKey} size="100%" />
                      </div>
                    ) : isNext ? (
                      <span className="tenframe-plus">+</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>

      <div className="counting-footer-hint">
        Rows of 5 help build number sense • Tap the glowing box or press Space
      </div>
    </div>
  )
}
