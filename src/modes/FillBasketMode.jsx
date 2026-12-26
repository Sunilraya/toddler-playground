import { useState, useEffect, useRef, useCallback } from 'react'
import SvgBuddy, { getBuddiesByTheme, pluralizeBuddy } from '../components/SvgBuddy.jsx'
import { getElementCenter, pickRandomInt, pickRandomItem } from '../utils/gameHelpers.js'

function createBasketRound(countMax, themeFilter, prevRound = null) {
  const minCount = countMax >= 3 ? 2 : 1
  const target = pickRandomInt(minCount, countMax, prevRound?.target ?? null)
  const pool = getBuddiesByTheme(themeFilter)
  const buddyKey = pickRandomItem(pool, prevRound?.buddyKey ?? null) || 'apple'
  const supplyTotal = Math.min(12, Math.max(target + 3, 6))

  const supply = Array.from({ length: supplyTotal }, (_, idx) => ({
    id: `${Date.now()}-${idx}`,
    picked: false,
  }))

  return { target, buddyKey, supply }
}

export default function FillBasketMode({
  countMax = 5,
  themeFilter = 'fruits',
  showHints = true,
  audio,
  particleRef,
  isActive,
}) {
  const [round, setRound] = useState(() => createBasketRound(countMax, themeFilter))
  const [isRoundDone, setIsRoundDone] = useState(false)
  const [hintItemId, setHintItemId] = useState(null)

  const roundRef = useRef(round)
  roundRef.current = round
  const isDoneRef = useRef(isRoundDone)
  isDoneRef.current = isRoundDone

  const supplyRefs = useRef({})
  const basketRef = useRef(null)
  const resetTimerRef = useRef(null)
  const hintTimerRef = useRef(null)

  useEffect(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    setRound(createBasketRound(countMax, themeFilter))
    setIsRoundDone(false)
    setHintItemId(null)
  }, [countMax, themeFilter])

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    }
  }, [])

  const speakGoal = useCallback(
    (r) => {
      audio.speak(`Give Bear ${r.target} ${pluralizeBuddy(r.buddyKey, r.target)}!`)
    },
    [audio]
  )

  useEffect(() => {
    if (isActive && !isDoneRef.current) {
      speakGoal(roundRef.current)
    }
  }, [isActive, speakGoal])

  const handlePickItem = useCallback(
    (item, clientX, clientY) => {
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(supplyRefs.current[item.id])

      if (isDoneRef.current || item.picked) {
        particleRef.current?.twinkle(center.x, center.y, 8)
        return
      }

      const curRound = roundRef.current
      const pickedSoFar = curRound.supply.filter((s) => s.picked).length
      const nextCount = pickedSoFar + 1

      const nextSupply = curRound.supply.map((s) =>
        s.id === item.id ? { ...s, picked: true } : s
      )
      setRound({ ...curRound, supply: nextSupply })
      setHintItemId(null)

      audio.playPop(nextCount)
      particleRef.current?.twinkle(center.x, center.y, 12)

      if (nextCount >= curRound.target) {
        isDoneRef.current = true
        setIsRoundDone(true)
        audio.playAchievementMusic()
        audio.speak(
          `Yum! ${curRound.target} ${pluralizeBuddy(curRound.buddyKey, curRound.target)}!`
        )

        const basketCenter = getElementCenter(basketRef.current)
        particleRef.current?.burst(basketCenter.x, basketCenter.y, 44)
        particleRef.current?.burst(window.innerWidth * 0.35, window.innerHeight * 0.4, 28)
        particleRef.current?.burst(window.innerWidth * 0.65, window.innerHeight * 0.4, 28)

        resetTimerRef.current = setTimeout(() => {
          const next = createBasketRound(countMax, themeFilter, curRound)
          setRound(next)
          isDoneRef.current = false
          setIsRoundDone(false)
          speakGoal(next)
          resetTimerRef.current = null
        }, 2900)
      } else {
        audio.speak(String(nextCount))
      }
    },
    [audio, countMax, particleRef, speakGoal, themeFilter]
  )

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const available = roundRef.current.supply.find((s) => !s.picked)
      if (!available) return
      const center = getElementCenter(supplyRefs.current[available.id])
      particleRef.current?.twinkle(center.x, center.y, 8)
      audio.playTwinkleChime()
      setHintItemId(available.id)
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
      hintTimerRef.current = setTimeout(() => setHintItemId(null), 1200)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, audio, particleRef])

  const pickedCount = round.supply.filter((s) => s.picked).length
  const goalNoun = pluralizeBuddy(round.buddyKey, round.target)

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
          if (isActive) speakGoal(round)
        }}
        role="button"
        tabIndex={0}
      >
        <span>Give Bear</span>
        <span className="count-prompt-num">{round.target}</span>
        <span>{goalNoun}!</span>
      </div>

      <div ref={basketRef} className="basket-zone">
        <div className="basket-bear-box">
          <div className={`basket-bear-avatar ${isRoundDone ? 'anim-hop-dance' : 'anim-float'}`}>
            <SvgBuddy name="bear" size="100%" />
          </div>
          <span className="basket-count-tag">
            {pickedCount} / {round.target}
          </span>
        </div>

        <div className="basket-slots-grid" aria-label="Bear's basket">
          {showHints
            ? Array.from({ length: round.target }, (_, idx) => {
                const isFilled = idx < pickedCount
                return (
                  <div
                    key={idx}
                    className={`basket-slot ${isFilled ? 'filled anim-pop-in' : ''}`}
                  >
                    {isFilled ? (
                      <SvgBuddy name={round.buddyKey} size="100%" />
                    ) : (
                      <span className="basket-slot-num">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                )
              })
            : pickedCount === 0
              ? (
                <div className="basket-nohint-msg">
                  Pick {round.target} {goalNoun} for Bear!
                </div>
              )
              : Array.from({ length: pickedCount }, (_, idx) => (
                  <div key={idx} className="basket-slot filled anim-pop-in">
                    <SvgBuddy name={round.buddyKey} size="100%" />
                  </div>
                ))}
        </div>
      </div>

      <div className="basket-supply-tray" aria-label={`Available ${pluralizeBuddy(round.buddyKey, 2)}`}>
        {round.supply.map((item, idx) => {
          const isHinted = hintItemId === item.id && !item.picked
          return (
            <button
              key={item.id}
              ref={(el) => {
                supplyRefs.current[item.id] = el
              }}
              type="button"
              disabled={item.picked || isRoundDone}
              className={`basket-supply-btn anim-pop-in ${item.picked ? 'picked' : ''} ${
                isHinted ? 'hint-glow anim-pulse-cue' : ''
              }`}
              style={{ animationDelay: `${idx * 35}ms` }}
              onClick={(e) => {
                e.stopPropagation()
                if (isActive) handlePickItem(item, e.clientX, e.clientY)
              }}
              aria-label={`Pick ${pluralizeBuddy(round.buddyKey, 1)}`}
            >
              <SvgBuddy name={round.buddyKey} size="100%" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
