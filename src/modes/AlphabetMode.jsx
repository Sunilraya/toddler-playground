import { useState, useEffect, useRef, useCallback } from 'react'
import { ALPHABET_DATA, ALPHABET_MAP } from '../data/alphabetData.js'
import SvgBuddy from '../components/SvgBuddy.jsx'

function createMatchRound(excludeUpper = null) {
  const candidates = excludeUpper
    ? ALPHABET_DATA.filter((item) => item.upper !== excludeUpper)
    : ALPHABET_DATA
  const target = candidates[Math.floor(Math.random() * candidates.length)]

  const distractors = []
  const pool = ALPHABET_DATA.filter((item) => item.upper !== target.upper)
  while (distractors.length < 2 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length)
    distractors.push(pool.splice(idx, 1)[0])
  }

  const options = [target, ...distractors]
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[options[i], options[j]] = [options[j], options[i]]
  }

  return { target, options }
}

function getElementCenter(el) {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function ExploreAlphabet({ phonicsEnabled, audio, particleRef, isActive }) {
  const [selected, setSelected] = useState(ALPHABET_DATA[0])
  const [burstKey, setBurstKey] = useState(0)
  const bubbleRefs = useRef({})

  const handleSelectLetter = useCallback(
    (upperChar, clientX, clientY) => {
      const entry = ALPHABET_MAP[upperChar]
      if (!entry) return

      const idx = ALPHABET_DATA.indexOf(entry)
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(bubbleRefs.current[upperChar])

      setSelected(entry)
      setBurstKey((k) => k + 1)
      audio.playPop(idx + 1)

      if (phonicsEnabled) {
        audio.speak(`${entry.upper}! ${entry.phonicsSpeak}... ${entry.word}!`)
      } else {
        audio.speak(`${entry.upper}! ${entry.word}!`)
      }

      particleRef.current?.burst(center.x, center.y, 28)
    },
    [audio, phonicsEnabled, particleRef]
  )

  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const keyUpper = e.key.toUpperCase()
      if (/^[A-Z]$/.test(keyUpper)) {
        e.preventDefault()
        handleSelectLetter(keyUpper)
      } else if (e.key.length === 1) {
        const rx = window.innerWidth * (0.25 + Math.random() * 0.5)
        const ry = window.innerHeight * (0.3 + Math.random() * 0.4)
        particleRef.current?.twinkle(rx, ry, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, handleSelectLetter, particleRef, audio])

  return (
    <div
      className="abc-explore-stage"
      onClick={(e) => {
        if (e.target === e.currentTarget && isActive) {
          particleRef.current?.twinkle(e.clientX, e.clientY, 10)
          audio.playTwinkleChime()
        }
      }}
    >
      <div
        key={`${selected.upper}-${burstKey}`}
        className="abc-spotlight-card anim-pop-in"
        onClick={(e) => {
          e.stopPropagation()
          if (isActive) handleSelectLetter(selected.upper, e.clientX, e.clientY)
        }}
        role="button"
        tabIndex={0}
        aria-label={`${selected.upper} ${selected.lower}, ${selected.word}`}
      >
        <div className="abc-spotlight-letters">
          <span className="abc-big-upper" style={{ color: selected.color }}>
            {selected.upper}
          </span>
          <span className="abc-big-lower">{selected.lower}</span>
        </div>

        <div className="abc-spotlight-buddy">
          <div className="abc-spotlight-buddy-art anim-float" style={{ '--float-duration': '2.8s' }}>
            <SvgBuddy name={selected.svgKey} size="100%" />
          </div>
          <div className="abc-word-label">
            <span className="abc-word-first" style={{ color: selected.color }}>
              {selected.word[0]}
            </span>
            {selected.word.slice(1)}
          </div>
          {phonicsEnabled && (
            <span className="abc-phonics-pill">"{selected.phonicsLabel}"</span>
          )}
        </div>
      </div>

      <div className="abc-bubbles-grid">
        {ALPHABET_DATA.map((item, idx) => {
          const isCurrent = selected.upper === item.upper
          return (
            <button
              key={item.upper}
              ref={(el) => {
                bubbleRefs.current[item.upper] = el
              }}
              type="button"
              className={`abc-bubble-btn anim-float ${isCurrent ? 'active' : ''}`}
              style={{
                background: item.color,
                '--float-delay': `${(idx % 7) * 0.25}s`,
                '--float-duration': `${3.2 + (idx % 4) * 0.35}s`,
              }}
              onClick={(e) => {
                e.stopPropagation()
                if (isActive) handleSelectLetter(item.upper, e.clientX, e.clientY)
              }}
              aria-label={`Letter ${item.upper}`}
            >
              <span className="abc-bubble-pair">
                {item.upper}
                {item.lower}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function MatchAlphabet({ phonicsEnabled, audio, particleRef, isActive }) {
  const [round, setRound] = useState(() => createMatchRound())
  const [isMatched, setIsMatched] = useState(false)
  const [wiggleLetter, setWiggleLetter] = useState(null)
  const optionRefs = useRef({})
  const targetRef = useRef(null)
  const roundTimerRef = useRef(null)
  const wiggleTimerRef = useRef(null)
  const isMatchedRef = useRef(false)
  const roundRef = useRef(round)

  roundRef.current = round

  useEffect(() => {
    return () => {
      if (roundTimerRef.current) clearTimeout(roundTimerRef.current)
      if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
    }
  }, [])

  const speakTargetPrompt = useCallback(
    (targetItem) => {
      if (!targetItem) return
      if (phonicsEnabled) {
        audio.speak(`Find ${targetItem.upper}! ${targetItem.phonicsSpeak}!`)
      } else {
        audio.speak(`Find ${targetItem.upper}!`)
      }
    },
    [audio, phonicsEnabled]
  )

  useEffect(() => {
    if (isActive && !isMatchedRef.current) {
      speakTargetPrompt(roundRef.current.target)
    }
  }, [isActive, speakTargetPrompt])

  const handlePickOption = useCallback(
    (upperChar, clientX, clientY) => {
      const currentRound = roundRef.current
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(optionRefs.current[upperChar] || targetRef.current)

      if (isMatchedRef.current) {
        particleRef.current?.twinkle(center.x, center.y, 8)
        return
      }

      if (upperChar === currentRound.target.upper) {
        isMatchedRef.current = true
        setIsMatched(true)
        audio.playAchievementMusic()

        if (phonicsEnabled) {
          audio.speak(
            `Yay! ${currentRound.target.upper}! ${currentRound.target.phonicsSpeak}... ${currentRound.target.word}!`
          )
        } else {
          audio.speak(`Yay! Big ${currentRound.target.upper} and baby ${currentRound.target.upper}!`)
        }

        const topCenter = getElementCenter(targetRef.current)
        particleRef.current?.burst(center.x, center.y, 30)
        particleRef.current?.burst(topCenter.x, topCenter.y, 36)

        roundTimerRef.current = setTimeout(() => {
          const next = createMatchRound(currentRound.target.upper)
          isMatchedRef.current = false
          setRound(next)
          setIsMatched(false)
          setWiggleLetter(null)
          speakTargetPrompt(next.target)
          roundTimerRef.current = null
        }, 2700)
      } else {
        // Gentle wiggle, calm voice, zero failure state
        audio.playGentleWiggle()
        audio.speak(upperChar)
        particleRef.current?.twinkle(center.x, center.y, 8)

        setWiggleLetter(upperChar)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => {
          setWiggleLetter(null)
        }, 460)
      }
    },
    [audio, particleRef, phonicsEnabled, speakTargetPrompt]
  )

  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const keyUpper = e.key.toUpperCase()
      if (/^[A-Z]$/.test(keyUpper)) {
        e.preventDefault()
        handlePickOption(keyUpper)
      } else if (e.key.length === 1) {
        const rx = window.innerWidth * (0.3 + Math.random() * 0.4)
        const ry = window.innerHeight * (0.35 + Math.random() * 0.3)
        particleRef.current?.twinkle(rx, ry, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, handlePickOption, particleRef, audio])

  const { target, options } = round

  return (
    <div
      className="abc-match-stage"
      onClick={(e) => {
        if (e.target === e.currentTarget && isActive) {
          particleRef.current?.twinkle(e.clientX, e.clientY, 8)
          audio.playTwinkleChime()
        }
      }}
    >
      <div className="abc-match-prompt">
        {isMatched ? `Yay! ${target.upper}${target.lower} is for ${target.word}!` : 'Find the matching baby letter!'}
      </div>

      <div
        ref={targetRef}
        className={`abc-match-target-card ${isMatched ? 'anim-zip-celebrate' : 'anim-pop-in'}`}
        key={`${target.upper}-${isMatched ? 'matched' : 'ask'}`}
        onClick={(e) => {
          e.stopPropagation()
          if (isActive && !isMatched) {
            speakTargetPrompt(target)
            particleRef.current?.twinkle(e.clientX, e.clientY, 10)
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`Target letter ${target.upper}`}
      >
        <span className="abc-match-target-letter" style={{ color: target.color }}>
          {target.upper}
        </span>

        {isMatched && (
          <>
            <span className="abc-match-joined-baby anim-pop-in">{target.lower}</span>
            <div className="abc-match-buddy-art anim-pop-in">
              <SvgBuddy name={target.svgKey} size="100%" />
            </div>
          </>
        )}
      </div>

      <div className="abc-match-options">
        {options.map((opt) => {
          const hideMatched = isMatched && opt.upper === target.upper
          const isWiggling = wiggleLetter === opt.upper
          return (
            <button
              key={opt.upper}
              ref={(el) => {
                optionRefs.current[opt.upper] = el
              }}
              type="button"
              className={`abc-match-option-btn ${hideMatched ? 'matched-hidden' : ''} ${
                isWiggling ? 'anim-wiggle' : ''
              }`}
              style={{ background: opt.color }}
              onClick={(e) => {
                e.stopPropagation()
                if (isActive) handlePickOption(opt.upper, e.clientX, e.clientY)
              }}
              aria-label={`Baby letter ${opt.lower}`}
            >
              {opt.lower}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function AlphabetMode({
  subMode = 'explore',
  phonicsEnabled = true,
  audio,
  particleRef,
  isActive,
}) {
  if (subMode === 'match') {
    return (
      <MatchAlphabet
        phonicsEnabled={phonicsEnabled}
        audio={audio}
        particleRef={particleRef}
        isActive={isActive}
      />
    )
  }

  return (
    <ExploreAlphabet
      phonicsEnabled={phonicsEnabled}
      audio={audio}
      particleRef={particleRef}
      isActive={isActive}
    />
  )
}
