import { useEffect, useCallback, useRef } from 'react'

const BACKGROUND_STARS = [
  { top: '12%', left: '10%', size: 20, delay: '0s', dur: '3.1s' },
  { top: '18%', left: '26%', size: 14, delay: '0.7s', dur: '2.8s' },
  { top: '10%', left: '46%', size: 18, delay: '1.2s', dur: '3.6s' },
  { top: '16%', left: '66%', size: 15, delay: '0.4s', dur: '3.3s' },
  { top: '24%', left: '84%', size: 22, delay: '1.6s', dur: '2.9s' },
  { top: '42%', left: '14%', size: 16, delay: '0.9s', dur: '3.8s' },
  { top: '48%', left: '88%', size: 17, delay: '1.4s', dur: '3.4s' },
  { top: '72%', left: '18%', size: 20, delay: '0.3s', dur: '3.5s' },
  { top: '76%', left: '78%', size: 18, delay: '1.1s', dur: '3.0s' },
  { top: '84%', left: '48%', size: 14, delay: '0.6s', dur: '3.7s' },
]

export default function SleepyMoon({ audio, particleRef, isParentOpen }) {
  const hasAnnouncedRef = useRef(false)

  useEffect(() => {
    if (!hasAnnouncedRef.current) {
      hasAnnouncedRef.current = true
      audio.playLullaby()
      audio.speak('Time to rest! Bye-bye!', {
        rate: 0.78,
        pitch: 1.0,
        volume: 0.75,
        delay: 180,
      })
    }

    return () => {
      audio.stopLullaby()
    }
  }, [audio])

  const spawnQuietStar = useCallback(
    (x, y) => {
      particleRef.current?.twinkle(x, y, 10)
      audio.playTwinkleChime()
    },
    [particleRef, audio]
  )

  useEffect(() => {
    if (isParentOpen) return undefined

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Escape') return
      if (e.repeat) return
      const rx = window.innerWidth * (0.2 + Math.random() * 0.6)
      const ry = window.innerHeight * (0.2 + Math.random() * 0.6)
      spawnQuietStar(rx, ry)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isParentOpen, spawnQuietStar])

  return (
    <div
      className="sleepy-moon-overlay anim-fade-slow"
      onClick={(e) => {
        if (!isParentOpen) {
          spawnQuietStar(e.clientX, e.clientY)
        }
      }}
      role="region"
      aria-label="Sleepy Moon wind-down screen"
    >
      <div className="sleepy-stars-layer" aria-hidden="true">
        {BACKGROUND_STARS.map((star, idx) => (
          <span
            key={idx}
            className="sleepy-bg-star anim-star-twinkle"
            style={{
              top: star.top,
              left: star.left,
              fontSize: star.size,
              '--twinkle-delay': star.delay,
              '--twinkle-duration': star.dur,
            }}
          >
            ✦
          </span>
        ))}
      </div>

      <svg
        className="sleepy-cloud anim-cloud-drift"
        style={{ top: '26%', left: '12%', width: 170 }}
        viewBox="0 0 180 90"
        aria-hidden="true"
      >
        <path
          d="M36 74 H144 C158 74, 168 64, 168 52 C168 40, 158 32, 146 32 C142 18, 128 10, 112 12 C102 4, 82 4, 72 18 C62 14, 48 20, 44 34 C30 34, 20 44, 20 56 C20 66, 28 74, 36 74 Z"
          fill="#DDE6FF"
        />
      </svg>

      <svg
        className="sleepy-cloud anim-cloud-drift"
        style={{ bottom: '20%', right: '14%', width: 190, animationDelay: '-3.5s' }}
        viewBox="0 0 180 90"
        aria-hidden="true"
      >
        <path
          d="M36 74 H144 C158 74, 168 64, 168 52 C168 40, 158 32, 146 32 C142 18, 128 10, 112 12 C102 4, 82 4, 72 18 C62 14, 48 20, 44 34 C30 34, 20 44, 20 56 C20 66, 28 74, 36 74 Z"
          fill="#DDE6FF"
        />
      </svg>

      <div className="sleepy-center">
        <div className="anim-moon-float">
          <svg width="200" height="200" viewBox="0 0 160 160" aria-hidden="true">
            <circle cx="80" cy="80" r="68" fill="#FFF3B0" opacity="0.14" />
            <path
              d="M98 24 C60 24, 32 52, 34 90 C36 122, 66 140, 104 130 C76 127, 62 103, 66 76 C70 54, 83 36, 98 24 Z"
              fill="#FFD166"
            />
            {/* Closed peaceful eye & rosy cheek */}
            <path
              d="M52 76 Q58 82 64 76"
              fill="none"
              stroke="#5A4214"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="54" cy="87" r="5" fill="#FF9E9E" opacity="0.55" />
            <path
              d="M56 96 Q64 103 72 95"
              fill="none"
              stroke="#5A4214"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h2 className="sleepy-title">Time to rest... Bye-bye!</h2>
        <p className="sleepy-subtitle">Tap anywhere for quiet twinkling stars ✨</p>
      </div>
    </div>
  )
}
