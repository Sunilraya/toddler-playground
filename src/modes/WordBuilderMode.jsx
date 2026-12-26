import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { DEFAULT_WORDS } from '../data/defaultWords.js'
import { ALPHABET_MAP } from '../data/alphabetData.js'
import SvgBuddy from '../components/SvgBuddy.jsx'

function buildTilesForWord(word) {
  const letters = word.split('').map((char, idx) => ({
    id: `${word}-${idx}`,
    char,
    used: false,
  }))

  const hasVariety = new Set(word.split('')).size > 1
  let attempts = 0
  do {
    for (let i = letters.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[letters[i], letters[j]] = [letters[j], letters[i]]
    }
    attempts += 1
  } while (
    hasVariety &&
    attempts < 6 &&
    letters.map((l) => l.char).join('') === word
  )

  return letters
}

function pickRandomWord(pool, excludeId = null) {
  if (!pool || pool.length === 0) return DEFAULT_WORDS[0]
  const candidates =
    pool.length > 1 && excludeId ? pool.filter((w) => w.id !== excludeId) : pool
  return candidates[Math.floor(Math.random() * candidates.length)]
}

function getCelebrationClass(category) {
  switch (category) {
    case 'vehicles':
      return 'anim-zoom-across'
    case 'birds':
      return 'anim-flap'
    case 'fruits':
      return 'anim-super-bounce'
    case 'animals':
      return 'anim-hop-dance'
    default:
      return 'anim-zip-celebrate'
  }
}

function getElementCenter(el) {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function toSpokenWord(upperWord) {
  return upperWord[0] + upperWord.slice(1).toLowerCase()
}

function WordVisual({ wordObj }) {
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [wordObj.id, wordObj.iconValue])

  if (wordObj.iconType === 'photo' && wordObj.iconValue && !imgFailed) {
    return (
      <img
        src={wordObj.iconValue}
        alt={wordObj.word}
        className="word-real-photo"
        draggable={false}
        onError={() => setImgFailed(true)}
      />
    )
  }

  return (
    <div className="word-fallback-art">
      <SvgBuddy
        name={wordObj.iconType === 'svg' ? wordObj.iconValue : wordObj.fallbackSvg || 'star'}
        emoji={wordObj.iconType === 'emoji' ? wordObj.iconValue : ''}
        size="100%"
      />
    </div>
  )
}

export default function WordBuilderMode({
  customWords = [],
  themeFilter = 'all',
  phonicsEnabled = true,
  audio,
  particleRef,
  isActive,
}) {
  const activePool = useMemo(() => {
    const combined = [...DEFAULT_WORDS, ...customWords]
    if (themeFilter === 'all') return combined
    const filtered = combined.filter(
      (item) => item.category === themeFilter || item.category === 'all'
    )
    return filtered.length > 0 ? filtered : combined
  }, [customWords, themeFilter])

  const [currentWord, setCurrentWord] = useState(() => pickRandomWord(activePool))
  const [tiles, setTiles] = useState(() => buildTilesForWord(currentWord.word))
  const [filledCount, setFilledCount] = useState(0)
  const [isCelebrating, setIsCelebrating] = useState(false)
  const [wiggleTileId, setWiggleTileId] = useState(null)

  const stateRef = useRef({ currentWord, tiles, filledCount, isCelebrating })
  stateRef.current = { currentWord, tiles, filledCount, isCelebrating }

  const tileRefs = useRef({})
  const cardRef = useRef(null)
  const advanceTimerRef = useRef(null)
  const wiggleTimerRef = useRef(null)
  const prevCustomCountRef = useRef(customWords.length)

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current)
      if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
    }
  }, [])

  // Show a newly added custom word immediately when added from Parent Panel
  useEffect(() => {
    if (customWords.length > prevCustomCountRef.current) {
      const newest = customWords[customWords.length - 1]
      if (newest && activePool.some((w) => w.id === newest.id)) {
        if (advanceTimerRef.current) {
          clearTimeout(advanceTimerRef.current)
          advanceTimerRef.current = null
        }
        setCurrentWord(newest)
        setTiles(buildTilesForWord(newest.word))
        setFilledCount(0)
        setIsCelebrating(false)
        setWiggleTileId(null)
      }
    }
    prevCustomCountRef.current = customWords.length
  }, [customWords, activePool])

  // Keep current word valid if themeFilter or customWords changes
  useEffect(() => {
    const stillValid = activePool.some((w) => w.id === stateRef.current.currentWord.id)
    if (!stillValid) {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current)
        advanceTimerRef.current = null
      }
      const next = pickRandomWord(activePool)
      setCurrentWord(next)
      setTiles(buildTilesForWord(next.word))
      setFilledCount(0)
      setIsCelebrating(false)
    }
  }, [activePool])

  const speakLetterCue = useCallback(
    (char) => {
      const info = ALPHABET_MAP[char]
      if (phonicsEnabled && info) {
        audio.speak(`${char}! ${info.phonicsSpeak}!`)
      } else {
        audio.speak(char)
      }
    },
    [audio, phonicsEnabled]
  )

  const advanceToNextWord = useCallback(
    (excludeId) => {
      const next = pickRandomWord(activePool, excludeId)
      setCurrentWord(next)
      setTiles(buildTilesForWord(next.word))
      setFilledCount(0)
      setIsCelebrating(false)
      setWiggleTileId(null)
    },
    [activePool]
  )

  const processTileAttempt = useCallback(
    (tile, clientX, clientY) => {
      const { currentWord: wordObj, tiles: curTiles, filledCount: curFilled, isCelebrating: celebrating } =
        stateRef.current
      const center =
        typeof clientX === 'number'
          ? { x: clientX, y: clientY }
          : getElementCenter(tileRefs.current[tile.id] || cardRef.current)

      if (celebrating) {
        particleRef.current?.twinkle(center.x, center.y, 8)
        return
      }

      if (tile.used) return

      const expectedChar = wordObj.word[curFilled]
      if (tile.char === expectedChar) {
        const nextTiles = curTiles.map((t) => (t.id === tile.id ? { ...t, used: true } : t))
        const nextFilled = curFilled + 1

        setTiles(nextTiles)
        setFilledCount(nextFilled)
        audio.playPop(nextFilled)
        particleRef.current?.twinkle(center.x, center.y, 12)

        if (nextFilled >= wordObj.word.length) {
          setIsCelebrating(true)
          audio.playAchievementMusic()
          const spelled = wordObj.word.split('').join(', ')
          const spokenWord = toSpokenWord(wordObj.word)
          audio.speak(`${spelled}... ${spokenWord}!`)

          const cardCenter = getElementCenter(cardRef.current)
          particleRef.current?.burst(cardCenter.x, cardCenter.y, 44)
          particleRef.current?.burst(window.innerWidth * 0.3, window.innerHeight * 0.45, 28)
          particleRef.current?.burst(window.innerWidth * 0.7, window.innerHeight * 0.45, 28)

          advanceTimerRef.current = setTimeout(() => {
            advanceToNextWord(wordObj.id)
            advanceTimerRef.current = null
          }, 2900)
        } else {
          speakLetterCue(tile.char)
        }
      } else {
        // Gentle wiggle and calm letter name, zero failure state
        audio.playGentleWiggle()
        audio.speak(tile.char)
        particleRef.current?.twinkle(center.x, center.y, 7)

        setWiggleTileId(tile.id)
        if (wiggleTimerRef.current) clearTimeout(wiggleTimerRef.current)
        wiggleTimerRef.current = setTimeout(() => {
          setWiggleTileId(null)
        }, 460)
      }
    },
    [audio, particleRef, advanceToNextWord, speakLetterCue]
  )

  useEffect(() => {
    if (!isActive) return

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      const keyUpper = e.key.toUpperCase()
      if (/^[A-Z]$/.test(keyUpper)) {
        e.preventDefault()
        const { currentWord: wordObj, tiles: curTiles, filledCount: curFilled, isCelebrating: celebrating } =
          stateRef.current

        if (celebrating) {
          const cardCenter = getElementCenter(cardRef.current)
          particleRef.current?.twinkle(cardCenter.x, cardCenter.y, 8)
          return
        }

        const expectedChar = wordObj.word[curFilled]
        const matchingTile = curTiles.find((t) => !t.used && t.char === expectedChar)

        if (keyUpper === expectedChar && matchingTile) {
          processTileAttempt(matchingTile)
        } else {
          const fallbackTile = curTiles.find((t) => !t.used && t.char === keyUpper)
          if (fallbackTile) {
            processTileAttempt(fallbackTile)
          } else {
            audio.playGentleWiggle()
            audio.speak(keyUpper)
            const rx = window.innerWidth * (0.3 + Math.random() * 0.4)
            const ry = window.innerHeight * (0.35 + Math.random() * 0.3)
            particleRef.current?.twinkle(rx, ry, 8)
          }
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
  }, [isActive, processTileAttempt, audio, particleRef])

  const expectedChar = currentWord.word[filledCount]
  const cueTile = !isCelebrating
    ? tiles.find((t) => !t.used && t.char === expectedChar)
    : null

  const celebrationAnim = isCelebrating ? getCelebrationClass(currentWord.category) : ''

  return (
    <div
      className="word-stage"
      onClick={(e) => {
        if (e.target === e.currentTarget && isActive) {
          particleRef.current?.twinkle(e.clientX, e.clientY, 8)
          audio.playTwinkleChime()
        }
      }}
    >
      <div
        ref={cardRef}
        className={`word-picture-card anim-pop-in ${celebrationAnim}`}
        style={{ '--card-accent': currentWord.color || '#FFD166' }}
        onClick={(e) => {
          e.stopPropagation()
          if (!isActive) return
          audio.speak(toSpokenWord(currentWord.word))
          particleRef.current?.twinkle(e.clientX, e.clientY, 10)
        }}
        role="button"
        tabIndex={0}
        aria-label={`Word picture: ${currentWord.word}`}
      >
        <div className={!isCelebrating ? 'anim-float' : ''}>
          <WordVisual wordObj={currentWord} />
        </div>
        <div className="word-completed-caption">{currentWord.word}</div>
      </div>

      <div className="word-slots-row" aria-label="Word letter slots">
        {currentWord.word.split('').map((char, idx) => {
          const isFilled = idx < filledCount
          const isNext = !isCelebrating && idx === filledCount
          return (
            <div
              key={`${currentWord.id}-slot-${idx}`}
              className={`word-slot-box ${isFilled ? 'filled anim-pop-in' : ''} ${
                isNext ? 'next-slot' : ''
              }`}
            >
              {isFilled ? char : ''}
            </div>
          )
        })}
      </div>

      <div className="word-tiles-row" aria-label="Letter tiles">
        {tiles.map((tile) => {
          const isCue = cueTile?.id === tile.id
          const isWiggling = wiggleTileId === tile.id
          return (
            <button
              key={tile.id}
              ref={(el) => {
                tileRefs.current[tile.id] = el
              }}
              type="button"
              disabled={tile.used}
              className={`word-tile-btn ${tile.used ? 'used' : ''} ${
                isCue ? 'tile-cue anim-pulse-cue' : ''
              } ${isWiggling ? 'anim-wiggle' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                if (isActive) processTileAttempt(tile, e.clientX, e.clientY)
              }}
              aria-label={`Letter tile ${tile.char}`}
            >
              {tile.char}
            </button>
          )
        })}
      </div>
    </div>
  )
}
