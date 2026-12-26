import { useState, useEffect, useRef, useCallback } from 'react'
import { ALPHABET_MAP } from '../data/alphabetData.js'
import SvgBuddy from '../components/SvgBuddy.jsx'
import KeyboardHintMap from '../components/KeyboardHintMap.jsx'
import { buildMultiLetterSequence } from '../utils/typingHelpers.js'
import { getElementCenter } from '../utils/gameHelpers.js'

export default function BunnyHopMode({
  sequenceMode = 'random',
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
  const [wiggleIdx, setWiggleIdx] = useState(null)
  const [wrongToast, setWrongToast] = useState('')
  const [roundNum, setRoundNum] = useState(0)

  const stateRef = useRef({ seq, typedCount, isCelebrating })
  stateRef.current = { seq, typedCount, isCelebrating }

  const stoneRefs = useRef({})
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

  const speakNextStone = useCallback(
    (letter) => {
      if (!letter) return
      const info = ALPHABET_MAP[letter]
      if (phonicsEnabled && info) {
        audio.speak(`Hop on ${letter}! ${info.phonicsSpeak}!`)
      } else {
        audio.speak(`Hop on ${letter}!`)
      }
    },
    [audio, phonicsEnabled]
  )

  useEffect(() => {
    if (isActive && !stateRef.current.isCelebrating) {
      const nextChar = stateRef.current.seq.letters[stateRef.current.typedCount]
      speakNextStone(nextChar)
    }
  }, [isActive, speakNextStone])

  const handleKeyAttempt = useCallback(
    (typedChar) => {
      const { seq: curSeq, typedCount: curTyped, isCelebrating: celebrating } = stateRef.current
      const stoneCenter = getElementCenter(stoneRefs.current[curTyped] || stoneRefs.current[0])

      if (celebrating) {
        particleRef.current?.twinkle(stoneCenter.x, stoneCenter.y, 8)
        return
      }

      const expectedChar = curSeq.letters[curTyped]
      if (typedChar === expectedChar) {
        const nextTyped = curTyped + 1
        setTypedCount(nextTyped)
        setWrongToast('')
        audio.playPop(nextTyped)
        particleRef.current?.twinkle(stoneCenter.x, stoneCenter.y, 14)

        if (nextTyped >= curSeq.letters.length) {
          setIsCelebrating(true)
          audio.playAchievementMusic()
          audio.speak(`Hooray! ${expectedChar}! Bunny made it!`)

          particleRef.current?.burst(window.innerWidth * 0.35, window.innerHeight * 0.45, 36)
          particleRef.current?.burst(window.innerWidth * 0.65, window.innerHeight * 0.45, 36)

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
            speakNextStone(nextSeq.letters[0])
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
        particleRef.current?.twinkle(stoneCenter.x, stoneCenter.y, 8)
        setWiggleIdx(curTyped)
        setWrongToast(`You pressed ${typedChar}!`)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => setWiggleIdx(null), 460)
        toastTimerRef.current = setTimeout(() => setWrongToast(''), 1400)
      }
    },
    [audio, length, particleRef, phonicsEnabled, sequenceMode, speakNextStone]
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
          if (isActive && !isCelebrating) speakNextStone(expectedLetter)
        }}
        role="button"
        tabIndex={0}
      >
        <span>
          {isCelebrating
            ? 'Hooray! Bunny crossed the bridge!'
            : 'Type the glowing stone to help Bunny hop!'}
        </span>
      </div>

      <div className="bunny-bridge-row">
        {/* Start Pad */}
        <div className="bridge-stone-slot">
          <div className="bridge-bunny-spot">
            {typedCount === 0 && (
              <div className="anim-float" style={{ width: '100%', height: '100%' }}>
                <SvgBuddy name="bunny" size="100%" />
              </div>
            )}
          </div>
          <div className="bridge-stone done" style={{ fontSize: 'clamp(1.2rem, 2.2vw, 1.8rem)' }}>
            START
          </div>
        </div>

        {/* Stepping Stones */}
        {seq.letters.map((char, idx) => {
          const isDone = idx < typedCount
          const isCurrent = !isCelebrating && idx === typedCount
          const isWiggling = wiggleIdx === idx
          const bunnyHere = !isCelebrating && typedCount === idx + 1

          return (
            <div key={`${roundNum}-${idx}`} className="bridge-stone-slot">
              <div className="bridge-bunny-spot">
                {bunnyHere && (
                  <div className="anim-pop-in" style={{ width: '100%', height: '100%' }}>
                    <SvgBuddy name="bunny" size="100%" />
                  </div>
                )}
              </div>
              <div
                ref={(el) => {
                  stoneRefs.current[idx] = el
                }}
                className={`bridge-stone anim-pop-in ${isDone ? 'done' : ''} ${
                  isCurrent ? 'active anim-pulse-cue' : ''
                } ${isWiggling ? 'anim-wiggle' : ''}`}
              >
                {char}
              </div>
            </div>
          )
        })}

        {/* Golden Star Goal */}
        <div className="bridge-stone-slot">
          <div className="bridge-bunny-spot">
            {isCelebrating && (
              <div className="anim-hop-dance" style={{ width: '100%', height: '100%' }}>
                <SvgBuddy name="bunny" size="100%" />
              </div>
            )}
          </div>
          <div className={`bridge-stone bridge-goal-stone ${isCelebrating ? 'anim-zip-celebrate' : ''}`}>
            <SvgBuddy name="star" size="100%" />
          </div>
        </div>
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
