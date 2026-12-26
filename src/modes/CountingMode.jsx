import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import SvgBuddy, { getBuddiesByTheme } from '../components/SvgBuddy.jsx'

function getBuddySizing(countMax) {
  if (countMax <= 10) return { size: 92, gap: '18px' }
  if (countMax <= 20) return { size: 74, gap: '14px' }
  if (countMax <= 30) return { size: 60, gap: '12px' }
  return { size: 48, gap: '10px' }
}

export default function CountingMode({
  countMax = 10,
  themeFilter = 'all',
  audio,
  particleRef,
  isActive,
}) {
  const [items, setItems] = useState([])
  const [isRoundDone, setIsRoundDone] = useState(false)
  const itemsRef = useRef([])
  const isRoundDoneRef = useRef(false)
  const resetTimerRef = useRef(null)

  const buddyPool = useMemo(() => getBuddiesByTheme(themeFilter), [themeFilter])
  const { size: buddySize, gap: buddyGap } = getBuddySizing(countMax)

  // Reset count cleanly if parent changes ceiling or theme filter
  useEffect(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current)
      resetTimerRef.current = null
    }
    itemsRef.current = []
    isRoundDoneRef.current = false
    setItems([])
    setIsRoundDone(false)
  }, [countMax, themeFilter])

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  const pickNextBuddy = useCallback(
    (previousKey) => {
      if (buddyPool.length === 1) return buddyPool[0]
      let candidate = buddyPool[Math.floor(Math.random() * buddyPool.length)]
      if (candidate === previousKey) {
        const nextIdx = (buddyPool.indexOf(candidate) + 1) % buddyPool.length
        candidate = buddyPool[nextIdx]
      }
      return candidate
    },
    [buddyPool]
  )

  const triggerCount = useCallback(
    (clientX, clientY) => {
      const px = typeof clientX === 'number' ? clientX : window.innerWidth / 2
      const py = typeof clientY === 'number' ? clientY : window.innerHeight * 0.45

      if (isRoundDoneRef.current) {
        particleRef.current?.twinkle(px, py, 10)
        return
      }

      const currentItems = itemsRef.current
      const nextCount = currentItems.length + 1
      const prevKey = currentItems[currentItems.length - 1]?.buddyKey
      const buddyKey = pickNextBuddy(prevKey)
      const nextItems = [...currentItems, { id: `${Date.now()}-${nextCount}`, buddyKey }]

      itemsRef.current = nextItems
      setItems(nextItems)
      audio.playPop(nextCount)

      if (nextCount >= countMax) {
        isRoundDoneRef.current = true
        setIsRoundDone(true)
        audio.playAchievementMusic()
        audio.speak(`Hooray! ${nextCount}! You did it!`)

        const w = window.innerWidth
        const h = window.innerHeight
        particleRef.current?.burst(w * 0.3, h * 0.4, 40)
        particleRef.current?.burst(w * 0.7, h * 0.4, 40)
        particleRef.current?.burst(w * 0.5, h * 0.25, 48)

        resetTimerRef.current = setTimeout(() => {
          itemsRef.current = []
          isRoundDoneRef.current = false
          setItems([])
          setIsRoundDone(false)
          resetTimerRef.current = null
        }, 2900)
      } else if (nextCount % 5 === 0) {
        if (nextCount % 10 === 0) {
          audio.playAchievementMusic()
        } else {
          audio.playFanfare()
        }
        const cheer = nextCount % 10 === 0 ? 'Yay' : 'Woohoo'
        audio.speak(`${cheer}! ${nextCount}!`)
        particleRef.current?.burst(px, py, 36)
      } else {
        audio.speak(String(nextCount))
        particleRef.current?.twinkle(px, py, 10)
      }
    },
    [audio, countMax, particleRef, pickNextBuddy]
  )

  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const isCountKey = e.key === ' ' || e.key === 'Enter' || /^[0-9]$/.test(e.key)
      const rx = window.innerWidth * (0.28 + Math.random() * 0.44)
      const ry = window.innerHeight * (0.3 + Math.random() * 0.36)

      if (isCountKey) {
        e.preventDefault()
        triggerCount(rx, ry)
      } else if (e.key.length === 1) {
        // Zero failure state for other keys: soft sparkle
        particleRef.current?.twinkle(rx, ry, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, triggerCount, particleRef, audio])

  const count = items.length
  const progressPct = Math.min(100, Math.round((count / countMax) * 100))

  return (
    <div
      className="counting-stage"
      onClick={(e) => {
        if (!isActive) return
        triggerCount(e.clientX, e.clientY)
      }}
      role="application"
      aria-label="Counting Playground"
    >
      <div className="counting-header">
        <div
          key={count}
          className={`counting-number-badge anim-number-pop ${isRoundDone ? 'celebrating' : ''}`}
        >
          {count}
        </div>

        <div className="counting-progress-track">
          <span>
            {count} / {countMax}
          </span>
          <div className="counting-progress-bar">
            <div className="counting-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          {isRoundDone && <span>Hooray!</span>}
        </div>
      </div>

      <div className="counting-buddies-area">
        {count === 0 ? (
          <div className="counting-prompt anim-float">
            Click anywhere or press Space to count!
          </div>
        ) : (
          <div
            className="counting-buddies-grid"
            style={{ '--buddy-gap': buddyGap }}
          >
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="counting-buddy-item anim-pop-in"
                style={{ animationDelay: '0ms' }}
              >
                <div
                  className="anim-float"
                  style={{
                    '--float-delay': `${(idx % 6) * 0.28}s`,
                    '--float-duration': '3.2s',
                  }}
                >
                  <SvgBuddy name={item.buddyKey} size={buddySize} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="counting-footer-hint">
        Tap, click, or press Space / 1–9
      </div>
    </div>
  )
}
