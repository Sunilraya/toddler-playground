import { forwardRef, useImperativeHandle, useRef, useEffect, useCallback } from 'react'

const CONFETTI_COLORS = [
  '#FF6B6B',
  '#FFD166',
  '#06D6A0',
  '#4CC9F0',
  '#9B5DE5',
  '#FF9F1C',
  '#F15BB5',
]

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3
  const step = Math.PI / spikes
  ctx.beginPath()
  ctx.moveTo(cx, cy - outerR)
  for (let i = 0; i < spikes; i += 1) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR)
    rot += step
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR)
    rot += step
  }
  ctx.closePath()
  ctx.fill()
}

/**
 * Fullscreen transparent canvas particle system with imperative burst() and twinkle() APIs.
 */
const ParticleCanvas = forwardRef(function ParticleCanvas(_, ref) {
  const canvasRef = useRef(null)
  const particlesRef = useRef([])
  const rafIdRef = useRef(null)

  const syncSize = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.floor(window.innerWidth * dpr)
    canvas.height = Math.floor(window.innerHeight * dpr)
    canvas.style.width = `${window.innerWidth}px`
    canvas.style.height = `${window.innerHeight}px`
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
  }, [])

  useEffect(() => {
    syncSize()
    window.addEventListener('resize', syncSize)
    return () => {
      window.removeEventListener('resize', syncSize)
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current)
    }
  }, [syncSize])

  const tick = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

    const nextParticles = []
    for (const p of particlesRef.current) {
      p.age += 1
      if (p.age >= p.life) continue

      p.x += p.vx
      p.y += p.vy
      p.vx *= p.drag
      p.vy = p.vy * p.drag + p.gravity
      p.rot += p.vRot

      const progress = p.age / p.life
      const alpha = progress > 0.7 ? Math.max(0, (1 - progress) / 0.3) : 1

      ctx.save()
      ctx.globalAlpha = alpha * p.maxAlpha
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.fillStyle = p.color

      if (p.shape === 'star') {
        drawStar(ctx, 0, 0, 5, p.size, p.size * 0.48)
      } else if (p.shape === 'circle') {
        ctx.beginPath()
        ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.shape === 'bubble') {
        ctx.strokeStyle = p.color
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(0, 0, p.size * 0.85, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        ctx.fillRect(-p.size * 0.7, -p.size * 0.4, p.size * 1.4, p.size * 0.8)
      }

      ctx.restore()
      nextParticles.push(p)
    }

    particlesRef.current = nextParticles

    if (nextParticles.length > 0) {
      rafIdRef.current = requestAnimationFrame(tick)
    } else {
      rafIdRef.current = null
    }
  }, [])

  const startLoopIfNeeded = useCallback(() => {
    if (!rafIdRef.current) {
      rafIdRef.current = requestAnimationFrame(tick)
    }
  }, [tick])

  useImperativeHandle(
    ref,
    () => ({
      burst(x = window.innerWidth / 2, y = window.innerHeight / 2, count = 34) {
        const shapes = ['rect', 'circle', 'star', 'bubble']
        for (let i = 0; i < count; i += 1) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5
          const speed = 3.2 + Math.random() * 8.5
          particlesRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.6,
            gravity: 0.22,
            drag: 0.975,
            size: 6 + Math.random() * 7,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.24,
            color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
            shape: shapes[Math.floor(Math.random() * shapes.length)],
            age: 0,
            life: 44 + Math.floor(Math.random() * 28),
            maxAlpha: 1,
          })
        }
        startLoopIfNeeded()
      },
      twinkle(x = window.innerWidth / 2, y = window.innerHeight / 2, count = 12) {
        const twinkleColors = ['#FFF3B0', '#FFE066', '#D8F3DC', '#BDE0FE', '#FFC6FF']
        for (let i = 0; i < count; i += 1) {
          const angle = Math.random() * Math.PI * 2
          const speed = 0.4 + Math.random() * 1.8
          particlesRef.current.push({
            x: x + (Math.random() - 0.5) * 28,
            y: y + (Math.random() - 0.5) * 28,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.45,
            gravity: -0.008,
            drag: 0.99,
            size: 5 + Math.random() * 6,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.06,
            color: twinkleColors[Math.floor(Math.random() * twinkleColors.length)],
            shape: 'star',
            age: 0,
            life: 55 + Math.floor(Math.random() * 35),
            maxAlpha: 0.92,
          })
        }
        startLoopIfNeeded()
      },
      clear() {
        particlesRef.current = []
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d')
        if (ctx) {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
        }
      },
    }),
    [startLoopIfNeeded]
  )

  return <canvas ref={canvasRef} className="particle-canvas" aria-hidden="true" />
})

export default ParticleCanvas
