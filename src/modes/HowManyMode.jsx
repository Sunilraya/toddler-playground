import { useState, useEffect, useRef, useCallback } from 'react'
import SvgBuddy, { getBuddiesByTheme, pluralizeBuddy } from '../components/SvgBuddy.jsx'
import { getElementCenter, pickRandomInt, pickRandomItem, shuffleArray } from '../utils/gameHelpers.js'

const BUBBLE_COLORS = ['#FF6B6B', '#4CC9F0', '#9B5DE5', '#FF9F1C', '#06D6A0']

function createHowManyRound(countMax, themeFilter, prevRound = null) {
  const target = pickRandomInt(1, countMax, prevRound?.target ?? null)
  const pool = getBuddiesByTheme(themeFilter)
  const buddyKey = pickRandomItem(pool, prevRound?.buddyKey ?? null) || 'cow'

  const maxOption = Math.max(5, countMax)
  const distractors = []
  const candidates = []
  for (let n = 1; n <= maxOption; n += 1) {
    if (n !== target) candidates.push(n)
  }
  const shuffledCandidates = shuffleArray(candidates)
  distractors.push(...shuffledCandidates.slice(0, 2))

  const colors = shuffleArray(BUBBLE_COLORS)
  const options = shuffleArray([target, ...distractors]).map((num, idx) => ({
    num,
    color: colors[idx % colors.length],
  }))

  return { target, buddyKey, options }
}

export default function HowManyMode({
  countMax = 5,
  themeFilter = 'all',
  audio,
  particleRef,
  isActive,
}) {
  const [round, setRound] = useState(() => createHowManyRound(countMax, themeFilter))
  const [tapOrders, setTapOrders] = useState({})
  const [isRoundDone, setIsRoundDone] = useState(false)
  const [wiggleNum, setWiggleNum] = useState(null)

  const roundRef = useRef(round)
  roundRef.current = round
  const isDoneRef = useRef(isRoundDone)
  isDoneRef.current = isRoundDone

  const optionRefs = useRef({})
  const cardRef = useRef(null)
  const resetTimerRef = useRef(null)
  const wiggleTimerRef = useRef(null)

  useEffect(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    setRound(createHowManyRound(countMax, themeFilter))
    setTapOrders({})
    setIsRoundDone(false)
    setWiggleNum(null)
  }, [countMax, themeFilter])

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
    }
  }, [])

  const speakPrompt = useCallback(
    (r) => {
      audio.speak(`How many ${pluralizeBuddy(r.buddyKey, 2)}?`)
    },
    [audio]
  )

  useEffect(() => {
    if (isActive && !isDoneRef.current) {
      speakPrompt(roundRef.current)
    }
  }, [isActive, speakPrompt])

  // Optional tap-to-count helper right on the buddies before picking the answer
  const handleTapBuddy = useCallback(
    (idx, e) => {
      e.stopPropagation()
      if (!isActive || isDoneRef.current) return
      setTapOrders((prev) => {
        if (prev[idx]) {
          audio.playPop(prev[idx])
          audio.speak(String(prev[idx]))
          return prev
        }
        const nextNum = Object.keys(prev).length + 1
        audio.playPop(nextNum)
        audio.speak(String(nextNum))
        particleRef.current?.twinkle(e.clientX, e.clientY, 8)
        return { ...prev, [idx]: nextNum }
      })
    },
    [audio, isActive, particleRef]
  )

  const handlePickNumber = useCallback(
    (pickedNum, clientX, clientY) => {
      const curRound = roundRef.current
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(optionRefs.current[pickedNum] || cardRef.current)

      if (isDoneRef.current) {
        particleRef.current?.twinkle(center.x, center.y, 8)
        return
      }

      if (pickedNum === curRound.target) {
        isDoneRef.current = true
        setIsRoundDone(true)
        audio.playAchievementMusic()
        audio.speak(
          `Yay! ${curRound.target} ${pluralizeBuddy(curRound.buddyKey, curRound.target)}!`
        )

        const cardCenter = getElementCenter(cardRef.current)
        particleRef.current?.burst(center.x, center.y, 34)
        particleRef.current?.burst(cardCenter.x, cardCenter.y, 38)

        resetTimerRef.current = setTimeout(() => {
          const next = createHowManyRound(countMax, themeFilter, curRound)
          setRound(next)
          setTapOrders({})
          isDoneRef.current = false
          setIsRoundDone(false)
          setWiggleNum(null)
          speakPrompt(next)
          resetTimerRef.current = null
        }, 2800)
      } else {
        audio.playGentleWiggle()
        audio.speak(`That's ${pickedNum}!`)
        particleRef.current?.twinkle(center.x, center.y, 8)
        setWiggleNum(pickedNum)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => setWiggleNum(null), 460)
      }
    },
    [audio, countMax, particleRef, speakPrompt, themeFilter]
  )

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        const num = e.key === '0' && countMax === 10 ? 10 : Number(e.key)
        if (num >= 1) {
          handlePickNumber(num)
        }
      } else if (e.key.length === 1) {
        const rx = window.innerWidth * (0.3 + Math.random() * 0.4)
        const ry = window.innerHeight * (0.35 + Math.random() * 0.3)
        particleRef.current?.twinkle(rx, ry, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, countMax, handlePickNumber, particleRef, audio])

  const isCompact = round.target > 5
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
          if (isActive) speakPrompt(round)
        }}
        role="button"
        tabIndex={0}
      >
        <span>
          {isRoundDone
            ? `Yay! ${round.target} ${pluralizeBuddy(round.buddyKey, round.target)}!`
            : `How many ${pluralLabel}?`}
        </span>
      </div>

      <div ref={cardRef} className="howmany-buddies-card">
        {Array.from({ length: round.target }, (_, idx) => {
          const order = tapOrders[idx]
          return (
            <button
              key={`${round.target}-${round.buddyKey}-${idx}`}
              type="button"
              className={`tap-buddy-btn howmany-buddy-btn ${
                isCompact ? 'compact' : ''
              } anim-pop-in ${order ? 'counted' : ''} ${
                isRoundDone ? 'anim-hop-dance' : ''
              }`}
              style={{ animationDelay: `${idx * 45}ms` }}
              onClick={(e) => handleTapBuddy(idx, e)}
              aria-label={pluralizeBuddy(round.buddyKey, 1)}
            >
              <div className={`tap-buddy-visual ${!isRoundDone ? 'anim-float' : ''}`}>
                <SvgBuddy name={round.buddyKey} size="100%" />
              </div>
              {order && <span className="tap-order-badge anim-pop-in">{order}</span>}
            </button>
          )
        })}
      </div>

      <div className="howmany-options-row" aria-label="Number choices">
        {round.options.map((opt) => {
          const isWinner = isRoundDone && opt.num === round.target
          const isWiggling = wiggleNum === opt.num
          return (
            <button
              key={opt.num}
              ref={(el) => {
                optionRefs.current[opt.num] = el
              }}
              type="button"
              className={`howmany-num-btn ${isWinner ? 'winner anim-zip-celebrate' : ''} ${
                isWiggling ? 'anim-wiggle' : ''
              }`}
              style={{ background: opt.color }}
              onClick={(e) => {
                e.stopPropagation()
                if (isActive) handlePickNumber(opt.num, e.clientX, e.clientY)
              }}
              aria-label={`Number ${opt.num}`}
            >
              {opt.num}
            </button>
          )
        })}
      </div>
    </div>
  )
}
