import { useState, useEffect, useRef, useCallback } from 'react'
import { ALPHABET_MAP } from '../data/alphabetData.js'
import SvgBuddy from '../components/SvgBuddy.jsx'
import KeyboardHintMap from '../components/KeyboardHintMap.jsx'
import { pickSingleTypingLetter } from '../utils/typingHelpers.js'
import { getElementCenter } from '../utils/gameHelpers.js'

function GiftBoxGraphic({ letter, isOpen }) {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
      {/* Lid */}
      <g
        style={{
          transform: isOpen ? 'translateY(-36px) rotate(-10deg)' : 'translateY(0)',
          transformOrigin: '100px 60px',
          transition: 'transform 0.4s cubic-bezier(0.22, 1.28, 0.36, 1)',
        }}
      >
        <rect x="26" y="46" width="148" height="28" rx="10" fill="#FF6B6B" />
        <rect x="88" y="46" width="24" height="28" fill="#FFD166" />
        <ellipse cx="82" cy="36" rx="18" ry="12" transform="rotate(-15 82 36)" fill="#FFD166" />
        <ellipse cx="118" cy="36" rx="18" ry="12" transform="rotate(15 118 36)" fill="#FFD166" />
        <circle cx="100" cy="42" r="9" fill="#FF9F1C" />
      </g>
      {/* Box Body */}
      <rect x="34" y="72" width="132" height="104" rx="16" fill="#FF8585" />
      <rect x="88" y="72" width="24" height="104" fill="#FFD166" />
      {!isOpen && (
        <text
          x="100"
          y="140"
          textAnchor="middle"
          fontSize="66"
          fontWeight="900"
          fill="#FFFFFF"
          stroke="#24305E"
          strokeWidth="3"
        >
          {letter}
        </text>
      )}
    </svg>
  )
}

function RocketGraphic({ letter, isLaunched }) {
  return (
    <svg viewBox="0 0 200 210" width="100%" height="100%" aria-hidden="true">
      {/* Exhaust flame on launch */}
      {isLaunched && (
        <g>
          <polygon points="82,158 118,158 100,204" fill="#FF9F1C" />
          <polygon points="90,158 110,158 100,190" fill="#FFD166" />
        </g>
      )}
      {/* Left & Right Fins */}
      <path d="M62 114 L34 156 L66 150 Z" fill="#FF6B6B" />
      <path d="M138 114 L166 156 L134 150 Z" fill="#FF6B6B" />
      {/* Body */}
      <path
        d="M100 18 C134 44, 140 96, 134 154 H66 C60 96, 66 44, 100 18 Z"
        fill="#FFFFFF"
        stroke="#4CC9F0"
        strokeWidth="6"
      />
      {/* Nose Cone */}
      <path d="M100 18 C118 32, 127 52, 130 68 H70 C73 52, 82 32, 100 18 Z" fill="#FF6B6B" />
      {/* Window */}
      <circle cx="100" cy="108" r="30" fill="#E0F7FF" stroke="#4CC9F0" strokeWidth="6" />
      {!isLaunched && (
        <text
          x="100"
          y="124"
          textAnchor="middle"
          fontSize="44"
          fontWeight="900"
          fill="#24305E"
        >
          {letter}
        </text>
      )}
    </svg>
  )
}

export default function SurpriseRocketMode({
  letterPool = 'all',
  keyboardHint = 'off',
  phonicsEnabled = true,
  audio,
  particleRef,
  isActive,
}) {
  const [roundIdx, setRoundIdx] = useState(0)
  const [targetLetter, setTargetLetter] = useState(() => {
    const first = pickSingleTypingLetter({ poolMode: letterPool, currentIndex: 0 })
    return first.letter
  })
  const [abcIdx, setAbcIdx] = useState(1)
  const [isRevealed, setIsRevealed] = useState(false)
  const [isWiggling, setIsWiggling] = useState(false)
  const [wrongToast, setWrongToast] = useState('')

  const stateRef = useRef({ targetLetter, abcIdx, isRevealed, roundIdx })
  stateRef.current = { targetLetter, abcIdx, isRevealed, roundIdx }

  const cardRef = useRef(null)
  const advanceTimerRef = useRef(null)
  const wiggleTimerRef = useRef(null)
  const toastTimerRef = useRef(null)

  useEffect(() => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
    const first = pickSingleTypingLetter({ poolMode: letterPool, currentIndex: 0 })
    setTargetLetter(first.letter)
    setAbcIdx(first.nextIndex)
    setIsRevealed(false)
    setWrongToast('')
  }, [letterPool])

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
      if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const speakPrompt = useCallback(
    (letter) => {
      const info = ALPHABET_MAP[letter]
      if (phonicsEnabled && info) {
        audio.speak(`Press ${letter}! ${info.phonicsSpeak}!`)
      } else {
        audio.speak(`Press ${letter}!`)
      }
    },
    [audio, phonicsEnabled]
  )

  useEffect(() => {
    if (isActive && !stateRef.current.isRevealed) {
      speakPrompt(stateRef.current.targetLetter)
    }
  }, [isActive, speakPrompt])

  const handleLetterInput = useCallback(
    (typedChar) => {
      const { targetLetter: target, abcIdx: curIdx, isRevealed: revealed } = stateRef.current
      const center = getElementCenter(cardRef.current)

      if (revealed) {
        particleRef.current?.twinkle(center.x, center.y, 10)
        return
      }

      const info = ALPHABET_MAP[target] || ALPHABET_MAP.A
      if (typedChar === target) {
        setIsRevealed(true)
        setWrongToast('')
        audio.playAchievementMusic()

        if (phonicsEnabled) {
          audio.speak(`Yay! ${info.upper}! ${info.phonicsSpeak}... ${info.word}!`)
        } else {
          audio.speak(`Yay! ${info.upper}! ${info.word}!`)
        }

        particleRef.current?.burst(center.x, center.y, 46)
        particleRef.current?.burst(window.innerWidth * 0.3, window.innerHeight * 0.4, 30)
        particleRef.current?.burst(window.innerWidth * 0.7, window.innerHeight * 0.4, 30)

        advanceTimerRef.current = setTimeout(() => {
          const nextPick = pickSingleTypingLetter({
            poolMode: letterPool,
            currentIndex: curIdx,
            prevLetter: target,
          })
          setRoundIdx((r) => r + 1)
          setTargetLetter(nextPick.letter)
          setAbcIdx(nextPick.nextIndex)
          setIsRevealed(false)
          speakPrompt(nextPick.letter)
          advanceTimerRef.current = null
        }, 2900)
      } else {
        // Gentle nudge, zero failure state
        audio.playGentleWiggle()
        audio.speak(typedChar)
        particleRef.current?.twinkle(center.x, center.y, 8)
        setIsWiggling(true)
        setWrongToast(`You pressed ${typedChar}!`)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => setIsWiggling(false), 450)
        toastTimerRef.current = setTimeout(() => setWrongToast(''), 1400)
      }
    },
    [audio, letterPool, particleRef, phonicsEnabled, speakPrompt]
  )

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const keyUpper = e.key.toUpperCase()
      if (/^[A-Z]$/.test(keyUpper)) {
        e.preventDefault()
        handleLetterInput(keyUpper)
      } else if (e.key.length === 1) {
        const center = getElementCenter(cardRef.current)
        particleRef.current?.twinkle(center.x, center.y, 8)
        audio.playTwinkleChime()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, handleLetterInput, audio, particleRef])

  const entry = ALPHABET_MAP[targetLetter] || ALPHABET_MAP.A
  const variant = roundIdx % 2 === 0 ? 'box' : 'rocket'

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
          if (isActive && !isRevealed) speakPrompt(targetLetter)
        }}
        role="button"
        tabIndex={0}
      >
        <span>
          {isRevealed
            ? `${entry.upper} is for ${entry.word.toUpperCase()}!`
            : variant === 'box'
              ? 'Type the key to open the box!'
              : 'Type the key to launch the rocket!'}
        </span>
      </div>

      <div
        ref={cardRef}
        className={`surprise-hero-card anim-pop-in ${isWiggling ? 'anim-wiggle' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          if (isActive && !isRevealed) {
            speakPrompt(targetLetter)
            particleRef.current?.twinkle(e.clientX, e.clientY, 8)
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`Target capital letter ${targetLetter}`}
      >
        <div
          className={`surprise-visual-box ${
            isRevealed && variant === 'rocket' ? 'anim-rocket-launch' : 'anim-float'
          }`}
        >
          {variant === 'box' ? (
            <GiftBoxGraphic letter={targetLetter} isOpen={isRevealed} />
          ) : (
            <RocketGraphic letter={targetLetter} isLaunched={isRevealed} />
          )}
        </div>

        {isRevealed ? (
          <div className="surprise-reveal-info anim-pop-in">
            <div style={{ width: 'clamp(130px, 22vh, 210px)', height: 'clamp(130px, 22vh, 210px)' }}>
              <SvgBuddy name={entry.svgKey} size="100%" />
            </div>
            <div className="surprise-word-title">{entry.word.toUpperCase()}</div>
          </div>
        ) : (
          <div className="surprise-letter-badge anim-pulse-cue">{targetLetter}</div>
        )}
      </div>

      <div className="typing-toast" aria-live="polite">
        {wrongToast && <span className="typing-toast-pill anim-pop-in">{wrongToast}</span>}
      </div>

      <KeyboardHintMap
        mode={keyboardHint}
        targetLetter={targetLetter}
        roundKey={String(roundIdx)}
        isHidden={isRevealed}
        onSelectLetter={(l) => isActive && handleLetterInput(l)}
      />
    </div>
  )
}
