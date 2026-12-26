import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import SvgBuddy, { getBuddiesByTheme, pluralizeBuddy } from '../components/SvgBuddy.jsx'
import { getElementCenter, pickRandomInt, pickRandomItem } from '../utils/gameHelpers.js'

function getBuddySizeClass(maxCount) {
  if (maxCount <= 5) return 'size-lg'
  if (maxCount <= 10) return 'size-md'
  return 'size-sm'
}

function createTapRound(countMax, themeFilter, prevRound = null) {
  const minCount = countMax >= 3 ? 2 : 1
  const total = pickRandomInt(minCount, countMax, prevRound?.total ?? null)
  const pool = getBuddiesByTheme(themeFilter)
  const buddyKey = pickRandomItem(pool, prevRound?.buddyKey ?? null) || 'duck'

  const items = Array.from({ length: total }, (_, idx) => ({
    id: `${Date.now()}-${idx}`,
    order: null,
  }))

  return { total, buddyKey, items }
}

export default function TapCountMode({
  countMax = 5,
  themeFilter = 'all',
  audio,
  particleRef,
  isActive,
}) {
  const [round, setRound] = useState(() => createTapRound(countMax, themeFilter))
  const [isRoundDone, setIsRoundDone] = useState(false)
  const [wiggleId, setWiggleId] = useState(null)
  const [hintId, setHintId] = useState(null)

  const roundRef = useRef(round)
  roundRef.current = round
  const isDoneRef = useRef(isRoundDone)
  isDoneRef.current = isRoundDone

  const buddyRefs = useRef({})
  const resetTimerRef = useRef(null)
  const wiggleTimerRef = useRef(null)
  const hintTimerRef = useRef(null)

  useEffect(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    setRound(createTapRound(countMax, themeFilter))
    setIsRoundDone(false)
    setWiggleId(null)
    setHintId(null)
  }, [countMax, themeFilter])

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    }
  }, [])

  const countedSoFar = useMemo(
    () => round.items.filter((it) => it.order !== null).length,
    [round.items]
  )

  const handleBuddyClick = useCallback(
    (item, clientX, clientY) => {
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(buddyRefs.current[item.id])

      if (isDoneRef.current) {
        particleRef.current?.twinkle(center.x, center.y, 8)
        return
      }

      const curRound = roundRef.current
      if (item.order !== null) {
        // Already counted: gentle reminder, zero penalty
        audio.playGentleWiggle()
        audio.speak(`Already counted ${item.order}!`)
        particleRef.current?.twinkle(center.x, center.y, 6)
        setWiggleId(item.id)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => setWiggleId(null), 460)
        return
      }

      const currentCount = curRound.items.filter((it) => it.order !== null).length
      const nextCount = currentCount + 1

      const nextItems = curRound.items.map((it) =>
        it.id === item.id ? { ...it, order: nextCount } : it
      )
      setRound({ ...curRound, items: nextItems })
      setHintId(null)

      audio.playPop(nextCount)
      particleRef.current?.twinkle(center.x, center.y, 12)

      if (nextCount >= curRound.total) {
        isDoneRef.current = true
        setIsRoundDone(true)
        audio.playAchievementMusic()
        audio.speak(
          `Yay! ${curRound.total} ${pluralizeBuddy(curRound.buddyKey, curRound.total)}!`
        )

        const w = window.innerWidth
        const h = window.innerHeight
        particleRef.current?.burst(w * 0.3, h * 0.4, 38)
        particleRef.current?.burst(w * 0.7, h * 0.4, 38)
        particleRef.current?.burst(w * 0.5, h * 0.25, 44)

        resetTimerRef.current = setTimeout(() => {
          setRound(createTapRound(countMax, themeFilter, curRound))
          isDoneRef.current = false
          setIsRoundDone(false)
          resetTimerRef.current = null
        }, 2900)
      } else {
        audio.speak(String(nextCount))
      }
    },
    [audio, countMax, particleRef, themeFilter]
  )

  // Keyboard only flashes a helpful visual cue on the next uncounted buddy
  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const uncounted = roundRef.current.items.find((it) => it.order === null)
      if (!uncounted) return

      const center = getElementCenter(buddyRefs.current[uncounted.id])
      particleRef.current?.twinkle(center.x, center.y, 8)
      audio.playTwinkleChime()

      setHintId(uncounted.id)
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
      hintTimerRef.current = setTimeout(() => setHintId(null), 1200)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, audio, particleRef])

  const sizeClass = getBuddySizeClass(countMax)
  const pluralLabel = pluralizeBuddy(round.buddyKey, 2)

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
      <div
        className="count-prompt-pill"
        onClick={(e) => {
          e.stopPropagation()
          if (isActive) {
            audio.speak(`Tap each ${pluralizeBuddy(round.buddyKey, 1)} to count!`)
          }
        }}
        role="button"
        tabIndex={0}
      >
        <span>
          {isRoundDone
            ? `Yay! ${round.total} ${pluralizeBuddy(round.buddyKey, round.total)}!`
            : `Tap each ${pluralizeBuddy(round.buddyKey, 1)}!`}
        </span>
        <span className="count-prompt-num">
          {countedSoFar} / {round.total}
        </span>
      </div>

      <div className="tap-count-field" aria-label={`Count the ${pluralLabel}`}>
        {round.items.map((item, idx) => {
          const isCounted = item.order !== null
          const isHinted = hintId === item.id && !isCounted
          const isWiggling = wiggleId === item.id
          return (
            <button
              key={item.id}
              ref={(el) => {
                buddyRefs.current[item.id] = el
              }}
              type="button"
              className={`tap-buddy-btn ${sizeClass} anim-pop-in ${isCounted ? 'counted' : ''} ${
                isHinted ? 'hint-glow anim-pulse-cue' : ''
              } ${isWiggling ? 'anim-wiggle' : ''} ${
                isRoundDone ? 'anim-hop-dance' : ''
              }`}
              style={{ animationDelay: `${idx * 45}ms` }}
              onClick={(e) => {
                e.stopPropagation()
                if (isActive) handleBuddyClick(item, e.clientX, e.clientY)
              }}
              aria-label={
                isCounted
                  ? `Counted ${item.order}`
                  : `Uncounted ${pluralizeBuddy(round.buddyKey, 1)}`
              }
            >
              <div
                className={`tap-buddy-visual ${!isCounted && !isRoundDone ? 'anim-float' : ''}`}
                style={{ '--float-delay': `${(idx % 5) * 0.28}s` }}
              >
                <SvgBuddy name={round.buddyKey} size="100%" />
              </div>

              {isCounted && (
                <span className="tap-order-badge anim-pop-in">{item.order}</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="counting-footer-hint">
        Click each buddy one by one to count them all!
      </div>
    </div>
  )
}
