import { useState, useEffect, useRef, useCallback } from 'react'
import { ALPHABET_MAP } from '../data/alphabetData.js'
import SvgBuddy from '../components/SvgBuddy.jsx'
import KeyboardHintMap from '../components/KeyboardHintMap.jsx'
import { buildMultiLetterSequence } from '../utils/typingHelpers.js'
import { getElementCenter } from '../utils/gameHelpers.js'

function TrainEngineSvg() {
  return (
    <svg viewBox="0 0 180 150" width="100%" height="100%" aria-hidden="true">
      {/* Steam Puffs */}
      <circle cx="48" cy="24" r="12" fill="#FFFFFF" opacity="0.88" />
      <circle cx="64" cy="14" r="9" fill="#FFFFFF" opacity="0.72" />
      {/* Chimney */}
      <rect x="40" y="34" width="22" height="32" rx="6" fill="#2B2D42" />
      <rect x="34" y="30" width="34" height="10" rx="5" fill="#FF9F1C" />
      {/* Boiler & Cab */}
      <rect x="26" y="62" width="84" height="54" rx="14" fill="#FF6B6B" />
      <rect x="94" y="36" width="68" height="80" rx="14" fill="#FF4D4D" />
      <rect x="86" y="28" width="84" height="14" rx="7" fill="#FFD166" />
      <rect x="108" y="48" width="38" height="30" rx="7" fill="#CAF0F8" />
      {/* Cowcatcher */}
      <polygon points="8,116 28,88 28,116" fill="#FFD166" />
      {/* Wheels */}
      <circle cx="54" cy="122" r="16" fill="#2B2D42" stroke="#FFD166" strokeWidth="5" />
      <circle cx="102" cy="122" r="16" fill="#2B2D42" stroke="#FFD166" strokeWidth="5" />
      <circle cx="144" cy="122" r="16" fill="#2B2D42" stroke="#FFD166" strokeWidth="5" />
    </svg>
  )
}

export default function AlphaTrainMode({
  sequenceMode = 'mixed',
  length = 3,
  keyboardHint = 'off',
  phonicsEnabled = true,
  audio,
  particleRef,
  isActive,
}) {
  const [seq, setSeq] = useState(() =>
    buildMultiLetterSequence({ sequenceMode, length, abcCursor: 0 })
  )
  const [typedCount, setTypedCount] = useState(0)
  const [isCelebrating, setIsCelebrating] = useState(false)
  const [wiggleCarIdx, setWiggleCarIdx] = useState(null)
  const [wrongToast, setWrongToast] = useState('')
  const [roundNum, setRoundNum] = useState(0)

  const stateRef = useRef({ seq, typedCount, isCelebrating })
  stateRef.current = { seq, typedCount, isCelebrating }

  const carRefs = useRef({})
  const advanceTimerRef = useRef(null)
  const wiggleTimerRef = useRef(null)
  const toastTimerRef = useRef(null)

  useEffect(() => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
    setSeq(buildMultiLetterSequence({ sequenceMode, length, abcCursor: 0 }))
    setTypedCount(0)
    setIsCelebrating(false)
    setWrongToast('')
  }, [sequenceMode, length])

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
      if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const speakNextLetter = useCallback(
    (letter) => {
      if (!letter) return
      const info = ALPHABET_MAP[letter]
      if (phonicsEnabled && info) {
        audio.speak(`Type ${letter}! ${info.phonicsSpeak}!`)
      } else {
        audio.speak(`Type ${letter}!`)
      }
    },
    [audio, phonicsEnabled]
  )

  useEffect(() => {
    if (isActive && !stateRef.current.isCelebrating) {
      const nextChar = stateRef.current.seq.letters[stateRef.current.typedCount]
      speakNextLetter(nextChar)
    }
  }, [isActive, speakNextLetter])

  const handleKeyAttempt = useCallback(
    (typedChar) => {
      const { seq: curSeq, typedCount: curTyped, isCelebrating: celebrating } = stateRef.current
      const activeCarCenter = getElementCenter(carRefs.current[curTyped] || carRefs.current[0])

      if (celebrating) {
        particleRef.current?.twinkle(activeCarCenter.x, activeCarCenter.y, 8)
        return
      }

      const expectedChar = curSeq.letters[curTyped]
      if (typedChar === expectedChar) {
        const nextTyped = curTyped + 1
        setTypedCount(nextTyped)
        setWrongToast('')
        audio.playPop(nextTyped)
        particleRef.current?.twinkle(activeCarCenter.x, activeCarCenter.y, 14)

        if (nextTyped >= curSeq.letters.length) {
          setIsCelebrating(true)
          audio.playAchievementMusic()

          const joinedSpelled = curSeq.letters.join(', ')
          if (curSeq.wordObj) {
            const niceWord =
              curSeq.wordObj.word[0] + curSeq.wordObj.word.slice(1).toLowerCase()
            audio.speak(`${joinedSpelled}... ${niceWord}! Choo choo!`)
          } else {
            audio.speak(`${joinedSpelled}! Choo choo!`)
          }

          particleRef.current?.burst(window.innerWidth * 0.3, window.innerHeight * 0.45, 36)
          particleRef.current?.burst(window.innerWidth * 0.7, window.innerHeight * 0.45, 36)

          advanceTimerRef.current = setTimeout(() => {
            const nextSeq = buildMultiLetterSequence({
              sequenceMode,
              length,
              abcCursor: curSeq.nextCursor,
              prevKey: curSeq.key,
            })
            setSeq(nextSeq)
            setTypedCount(0)
            setIsCelebrating(false)
            setRoundNum((r) => r + 1)
            speakNextLetter(nextSeq.letters[0])
            advanceTimerRef.current = null
          }, 2900)
        } else {
          const info = ALPHABET_MAP[expectedChar]
          if (phonicsEnabled && info) {
            audio.speak(`${expectedChar}! ${info.phonicsSpeak}!`)
          } else {
            audio.speak(expectedChar)
          }
        }
      } else {
        audio.playGentleWiggle()
        audio.speak(typedChar)
        particleRef.current?.twinkle(activeCarCenter.x, activeCarCenter.y, 8)
        setWiggleCarIdx(curTyped)
        setWrongToast(`You pressed ${typedChar}!`)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => setWiggleCarIdx(null), 460)
        toastTimerRef.current = setTimeout(() => setWrongToast(''), 1400)
      }
    },
    [audio, length, particleRef, phonicsEnabled, sequenceMode, speakNextLetter]
  )

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const keyUpper = e.key.toUpperCase()
      if (/^[A-Z]$/.test(keyUpper)) {
        e.preventDefault()
        handleKeyAttempt(keyUpper)
      } else if (e.key.length === 1) {
        const rx = window.innerWidth * 0.5
        const ry = window.innerHeight * 0.5
        particleRef.current?.twinkle(rx, ry, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, handleKeyAttempt, audio, particleRef])

  const expectedLetter = seq.letters[typedCount] || seq.letters[0]

  return (
    <div
      className="typing-stage"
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
          if (isActive && !isCelebrating) speakNextLetter(expectedLetter)
        }}
        role="button"
        tabIndex={0}
      >
        {seq.wordObj && (
          <div style={{ width: 52, height: 52 }}>
            <SvgBuddy name={seq.wordObj.fallbackSvg || 'star'} size="100%" />
          </div>
        )}
        <span>
          {isCelebrating
            ? 'Choo-choo! All aboard!'
            : 'Type the glowing train car!'}
        </span>
      </div>

      <div className="train-track-wrap">
        <div className={`train-row ${isCelebrating ? 'anim-train-chug' : ''}`}>
          <div className="train-engine-box">
            <TrainEngineSvg />
          </div>

          {seq.letters.map((char, idx) => {
            const isDone = idx < typedCount
            const isCurrent = !isCelebrating && idx === typedCount
            const isWiggling = wiggleCarIdx === idx
            return (
              <div
                key={`${roundNum}-${idx}`}
                ref={(el) => {
                  carRefs.current[idx] = el
                }}
                className={`train-car anim-pop-in ${isDone ? 'done' : ''} ${
                  isCurrent ? 'active anim-pulse-cue' : ''
                } ${isWiggling ? 'anim-wiggle' : ''}`}
              >
                {char}
              </div>
            )
          })}
        </div>
        <div className="train-rails" aria-hidden="true" />
      </div>

      <div className="typing-toast" aria-live="polite">
        {wrongToast && <span className="typing-toast-pill anim-pop-in">{wrongToast}</span>}
      </div>

      <KeyboardHintMap
        mode={keyboardHint}
        targetLetter={expectedLetter}
        roundKey={`${roundNum}-${typedCount}`}
        isHidden={isCelebrating}
        onSelectLetter={(l) => isActive && handleKeyAttempt(l)}
      />
    </div>
  )
}
