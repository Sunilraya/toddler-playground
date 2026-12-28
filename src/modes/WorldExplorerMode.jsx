import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { EXPLORER_DATA, EXPLORER_CATEGORIES } from '../data/explorerData.js'
import SvgBuddy from '../components/SvgBuddy.jsx'
import { shuffleArray, getElementCenter } from '../utils/gameHelpers.js'

function toSpokenName(upperName) {
  return upperName
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export default function WorldExplorerMode({
  initialCategory = 'animals',
  autoSpeak = true,
  autoSound = false,
  shuffleOrder = false,
  audio,
  particleRef,
  isActive,
}) {
  const [activeCategory, setActiveCategory] = useState(initialCategory)
  const [cardIndex, setCardIndex] = useState(0)
  const [isPlayingSound, setIsPlayingSound] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)

  const cardRef = useRef(null)
  const autoSoundTimerRef = useRef(null)

  // Sync if parent updates starting category in settings
  useEffect(() => {
    setActiveCategory(initialCategory)
    setCardIndex(0)
  }, [initialCategory])

  const deck = useMemo(() => {
    const filtered =
      activeCategory === 'all'
        ? EXPLORER_DATA
        : EXPLORER_DATA.filter((item) => item.category === activeCategory)
    const base = filtered.length > 0 ? filtered : EXPLORER_DATA
    return shuffleOrder ? shuffleArray(base) : base
  }, [activeCategory, shuffleOrder])

  const safeIndex = deck.length > 0 ? cardIndex % deck.length : 0
  const currentItem = deck[safeIndex] || EXPLORER_DATA[0]

  useEffect(() => {
    setImgFailed(false)
  }, [currentItem.id])

  useEffect(() => {
    return () => {
      if (autoSoundTimerRef.current) clearTimeout(autoSoundTimerRef.current)
      audio.stopSoundClip()
      setIsPlayingSound(false)
    }
  }, [audio])

  const triggerName = useCallback(
    (item = currentItem, cx, cy) => {
      if (!item) return
      const center =
        typeof cx === 'number' ? { x: cx, y: cy } : getElementCenter(cardRef.current)
      audio.speak(toSpokenName(item.name))
      particleRef.current?.twinkle(center.x, center.y, 10)
    },
    [audio, currentItem, particleRef]
  )

  const triggerSound = useCallback(
    (item = currentItem, cx, cy) => {
      if (!item) return
      const center =
        typeof cx === 'number' ? { x: cx, y: cy } : getElementCenter(cardRef.current)
      audio.stopSpeech()
      setIsPlayingSound(true)
      particleRef.current?.twinkle(center.x, center.y, 14)
      audio.playSoundClip(item.soundUrl, {
        category: item.category,
        itemId: item.id,
        maxDurationMs: 4500,
        onEnd: () => setIsPlayingSound(false),
      })
    },
    [audio, currentItem, particleRef]
  )

  // Optional auto-speak / auto-sound when entering or flipping cards
  useEffect(() => {
    if (!isActive || !currentItem) return undefined
    if (autoSoundTimerRef.current) {
      clearTimeout(autoSoundTimerRef.current)
      autoSoundTimerRef.current = null
    }
    audio.stopSoundClip()
    setIsPlayingSound(false)

    if (autoSpeak) {
      audio.speak(toSpokenName(currentItem.name))
    }

    if (autoSound) {
      const delayMs = autoSpeak ? 900 : 120
      autoSoundTimerRef.current = setTimeout(() => {
        setIsPlayingSound(true)
        audio.playSoundClip(currentItem.soundUrl, {
          category: currentItem.category,
          itemId: currentItem.id,
          maxDurationMs: 4200,
          onEnd: () => setIsPlayingSound(false),
        })
      }, delayMs)
    }

    return () => {
      if (autoSoundTimerRef.current) {
        clearTimeout(autoSoundTimerRef.current)
        autoSoundTimerRef.current = null
      }
    }
  }, [isActive, currentItem, autoSpeak, autoSound, audio])

  const goPrev = useCallback(() => {
    audio.stopSoundClip()
    setIsPlayingSound(false)
    setCardIndex((prev) => (prev - 1 + deck.length) % deck.length)
  }, [audio, deck.length])

  const goNext = useCallback(() => {
    audio.stopSoundClip()
    setIsPlayingSound(false)
    setCardIndex((prev) => (prev + 1) % deck.length)
  }, [audio, deck.length])

  const goRandom = useCallback(() => {
    audio.stopSoundClip()
    setIsPlayingSound(false)
    if (deck.length <= 1) return
    let nextIdx = Math.floor(Math.random() * deck.length)
    if (nextIdx === safeIndex) nextIdx = (nextIdx + 1) % deck.length
    setCardIndex(nextIdx)
  }, [audio, deck.length, safeIndex])

  const handleCategorySwitch = useCallback(
    (catId) => {
      audio.stopSoundClip()
      setIsPlayingSound(false)
      setActiveCategory(catId)
      setCardIndex(0)
    },
    [audio]
  )

  useEffect(() => {
    if (!isActive) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return

      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
      } else if (e.key === ' ' || e.key.toLowerCase() === 'n') {
        e.preventDefault()
        triggerName(currentItem)
      } else if (e.key === 'Enter' || e.key.toLowerCase() === 's') {
        e.preventDefault()
        triggerSound(currentItem)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isActive, goNext, goPrev, triggerName, triggerSound, currentItem])

  return (
    <div
      className="explorer-stage"
      onClick={(e) => {
        if (e.target === e.currentTarget && isActive) {
          particleRef.current?.twinkle(e.clientX, e.clientY, 8)
          audio.playTwinkleChime()
        }
      }}
    >
      {/* Quick Category Switcher Pills while game is in progress */}
      <div className="explorer-cat-bar" role="group" aria-label="Choose category">
        {EXPLORER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`explorer-cat-btn ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              if (isActive) handleCategorySwitch(cat.id)
            }}
          >
            <span aria-hidden="true">{cat.emoji}</span> {cat.label}
          </button>
        ))}
      </div>

      {/* Center Hero Card */}
      <div
        ref={cardRef}
        key={currentItem.id}
        className={`explorer-hero-card anim-pop-in ${isPlayingSound ? 'anim-hop-dance' : ''}`}
        style={{ '--card-accent': currentItem.color || '#FF9F1C' }}
        onClick={(e) => {
          e.stopPropagation()
          if (isActive) triggerName(currentItem, e.clientX, e.clientY)
        }}
        role="button"
        tabIndex={0}
        aria-label={`${currentItem.name}, click to hear name`}
      >
        <span className="explorer-counter-tag">
          {safeIndex + 1} / {deck.length}
        </span>

        <div className="explorer-photo-frame">
          {currentItem.imageUrl && !imgFailed ? (
            <img
              src={currentItem.imageUrl}
              alt={currentItem.name}
              className="explorer-photo-img"
              draggable={false}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <SvgBuddy name={currentItem.id} size="82%" />
          )}
        </div>

        <div className="explorer-name-label">{currentItem.name}</div>
      </div>

      {/* Action Buttons Row: Prev, Sound, Name, Next, Random */}
      <div className="explorer-actions-row">
        <button
          type="button"
          className="explorer-nav-btn"
          onClick={(e) => {
            e.stopPropagation()
            if (isActive) goPrev()
          }}
          aria-label="Previous item"
          title="Previous"
        >
          ◀
        </button>

        <button
          type="button"
          className={`explorer-action-btn sound-btn ${isPlayingSound ? 'anim-pulse-cue' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            if (isActive) triggerSound(currentItem, e.clientX, e.clientY)
          }}
          aria-label={`Play ${currentItem.name} sound`}
        >
          <span aria-hidden="true">🔊</span>
          <span>{isPlayingSound ? 'Playing...' : 'Sound'}</span>
        </button>

        <button
          type="button"
          className="explorer-action-btn name-btn"
          onClick={(e) => {
            e.stopPropagation()
            if (isActive) triggerName(currentItem, e.clientX, e.clientY)
          }}
          aria-label={`Say name ${currentItem.name}`}
        >
          <span aria-hidden="true">🗣️</span>
          <span>Name</span>
        </button>

        <button
          type="button"
          className="explorer-nav-btn"
          onClick={(e) => {
            e.stopPropagation()
            if (isActive) goNext()
          }}
          aria-label="Next item"
          title="Next"
        >
          ▶
        </button>

        <button
          type="button"
          className="explorer-nav-btn"
          onClick={(e) => {
            e.stopPropagation()
            if (isActive) goRandom()
          }}
          aria-label="Surprise random item"
          title="Surprise Random Card"
        >
          🎲
        </button>
      </div>
    </div>
  )
}
