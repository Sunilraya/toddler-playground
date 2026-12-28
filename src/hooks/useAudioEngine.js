import { useRef, useEffect, useCallback, useMemo } from 'react'

// C-major pentatonic scale across comfortable toddler xylophone octaves (C5..A6)
const PENTATONIC_FREQS = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0, // A6
]

// Upbeat ~2.5-second celebratory achievement melody (C major)
const ACHIEVEMENT_MELODY = [
  { freq: 523.25, start: 0.0, dur: 0.16, gain: 0.13, type: 'triangle' }, // C5
  { freq: 659.25, start: 0.14, dur: 0.16, gain: 0.13, type: 'triangle' }, // E5
  { freq: 783.99, start: 0.28, dur: 0.18, gain: 0.14, type: 'triangle' }, // G5
  { freq: 1046.5, start: 0.44, dur: 0.24, gain: 0.15, type: 'sine' }, // C6
  { freq: 783.99, start: 0.68, dur: 0.16, gain: 0.12, type: 'triangle' }, // G5
  { freq: 880.0, start: 0.84, dur: 0.16, gain: 0.13, type: 'triangle' }, // A5
  { freq: 987.77, start: 1.0, dur: 0.16, gain: 0.13, type: 'triangle' }, // B5
  { freq: 1046.5, start: 1.18, dur: 0.22, gain: 0.15, type: 'sine' }, // C6
  { freq: 783.99, start: 1.42, dur: 0.15, gain: 0.12, type: 'triangle' }, // G5
  { freq: 880.0, start: 1.56, dur: 0.15, gain: 0.13, type: 'triangle' }, // A5
  { freq: 987.77, start: 1.7, dur: 0.15, gain: 0.13, type: 'triangle' }, // B5
  // Grand finale chord + sparkle tail ringing to ~2.6s
  { freq: 1046.5, start: 1.86, dur: 0.72, gain: 0.16, type: 'sine' }, // C6
  { freq: 523.25, start: 1.86, dur: 0.72, gain: 0.08, type: 'triangle' }, // C5 harmony
  { freq: 659.25, start: 1.86, dur: 0.72, gain: 0.08, type: 'triangle' }, // E5 harmony
  { freq: 783.99, start: 1.86, dur: 0.72, gain: 0.08, type: 'triangle' }, // G5 harmony
  { freq: 1318.51, start: 2.04, dur: 0.48, gain: 0.07, type: 'sine' }, // E6 sparkle
  { freq: 1567.98, start: 2.18, dur: 0.46, gain: 0.06, type: 'sine' }, // G6 sparkle
]

// Gentle lullaby melody (Twinkle / classic cradle rhythm in Hz)
const LULLABY_NOTES = [
  { freq: 392.0, dur: 0.65 }, // G4
  { freq: 392.0, dur: 0.65 }, // G4
  { freq: 587.33, dur: 0.65 }, // D5
  { freq: 587.33, dur: 0.65 }, // D5
  { freq: 659.25, dur: 0.65 }, // E5
  { freq: 659.25, dur: 0.65 }, // E5
  { freq: 587.33, dur: 1.2 }, // D5
  { freq: 523.25, dur: 0.65 }, // C5
  { freq: 523.25, dur: 0.65 }, // C5
  { freq: 493.88, dur: 0.65 }, // B4
  { freq: 493.88, dur: 0.65 }, // B4
  { freq: 440.0, dur: 0.65 }, // A4
  { freq: 440.0, dur: 0.65 }, // A4
  { freq: 392.0, dur: 1.3 }, // G4
]

function pickBestEnglishVoice(voices) {
  if (!voices || voices.length === 0) return null
  const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'))
  if (enVoices.length === 0) return voices[0]

  const preferredKeywords = ['natural', 'aria', 'jenny', 'zira', 'samantha', 'google us', 'google uk', 'female']
  for (const kw of preferredKeywords) {
    const match = enVoices.find((v) => v.name.toLowerCase().includes(kw))
    if (match) return match
  }

  return enVoices.find((v) => v.localService) || enVoices[0]
}

/**
 * Self-contained voice + Web Audio synthesized SFX engine
 * with mash-safe speech debouncing and 2.5s achievement music.
 */
export function useAudioEngine({ voiceEnabled = true, sfxEnabled = true }) {
  const ctxRef = useRef(null)
  const voiceRef = useRef(null)
  const activeUtteranceRef = useRef(null)
  const speechTimerRef = useRef(null)
  const lastSfxTimeRef = useRef(0)
  const lullabyTimersRef = useRef([])
  const activeCelebrationNodesRef = useRef([])
  const activeClipRef = useRef(null)
  const clipTimerRef = useRef(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices()
      voiceRef.current = pickBestEnglishVoice(voices)
    }

    loadVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices)
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current)
      window.speechSynthesis.cancel()
    }
  }, [])

  const getContext = useCallback(() => {
    if (typeof window === 'undefined') return null
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (AudioCtx) {
        ctxRef.current = new AudioCtx()
      }
    }
    return ctxRef.current
  }, [])

  const resumeAudio = useCallback(async () => {
    const ctx = getContext()
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        // Ignore resume errors prior to gesture
      }
    }
  }, [getContext])

  const stopSpeech = useCallback(() => {
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current)
      speechTimerRef.current = null
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
  }, [])

  const speak = useCallback(
    (text, options = {}) => {
      if (!voiceEnabled || !text || typeof window === 'undefined' || !window.speechSynthesis) {
        return
      }

      const { rate = 0.88, pitch = 1.12, volume = 1, delay = 140 } = options

      if (speechTimerRef.current) {
        clearTimeout(speechTimerRef.current)
      }
      window.speechSynthesis.cancel()

      speechTimerRef.current = setTimeout(() => {
        try {
          const utterance = new SpeechSynthesisUtterance(String(text))
          if (voiceRef.current) {
            utterance.voice = voiceRef.current
          }
          utterance.lang = voiceRef.current?.lang || 'en-US'
          utterance.rate = rate
          utterance.pitch = pitch
          utterance.volume = volume
          activeUtteranceRef.current = utterance
          window.speechSynthesis.speak(utterance)
        } catch {
          // Ignore speech synthesis errors on unsupported environments
        }
      }, delay)
    },
    [voiceEnabled]
  )

  const playNote = useCallback(
    (freq, { startOffset = 0, duration = 0.2, gainPeak = 0.16, type = 'sine', trackCelebration = false } = {}) => {
      if (!sfxEnabled) return
      const ctx = getContext()
      if (!ctx) return
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }

      const now = ctx.currentTime + startOffset
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = type
      osc.frequency.setValueAtTime(freq, now)

      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now)
      osc.stop(now + duration + 0.03)

      if (trackCelebration) {
        activeCelebrationNodesRef.current.push(osc)
        osc.onended = () => {
          activeCelebrationNodesRef.current = activeCelebrationNodesRef.current.filter((n) => n !== osc)
        }
      }
    },
    [sfxEnabled, getContext]
  )

  const stopAchievementMusic = useCallback(() => {
    activeCelebrationNodesRef.current.forEach((osc) => {
      try {
        osc.stop()
      } catch {
        // Already stopped
      }
    })
    activeCelebrationNodesRef.current = []
  }, [])

  const playPop = useCallback(
    (stepIndex = 1) => {
      if (!sfxEnabled) return
      const nowMs = performance.now()
      if (nowMs - lastSfxTimeRef.current < 65) return
      lastSfxTimeRef.current = nowMs

      const idx = Math.abs(Math.floor(stepIndex) - 1) % PENTATONIC_FREQS.length
      const baseFreq = PENTATONIC_FREQS[idx]
      playNote(baseFreq, { duration: 0.22, gainPeak: 0.18, type: 'sine' })
      playNote(baseFreq * 2, { duration: 0.12, gainPeak: 0.05, type: 'triangle' })
    },
    [sfxEnabled, playNote]
  )

  // Quick 0.8s fanfare for intermediate counting milestones (5, 15, 25...)
  const playFanfare = useCallback(() => {
    if (!sfxEnabled) return
    const chord = [523.25, 659.25, 783.99, 1046.5]
    chord.forEach((freq, i) => {
      playNote(freq, {
        startOffset: i * 0.09,
        duration: i === chord.length - 1 ? 0.55 : 0.26,
        gainPeak: 0.15,
        type: 'triangle',
      })
    })
  }, [sfxEnabled, playNote])

  // Full ~2.6-second celebratory achievement music after every completed achievement
  const playAchievementMusic = useCallback(() => {
    stopAchievementMusic()
    if (!sfxEnabled) return

    ACHIEVEMENT_MELODY.forEach((n) => {
      playNote(n.freq, {
        startOffset: n.start,
        duration: n.dur,
        gainPeak: n.gain,
        type: n.type,
        trackCelebration: true,
      })
    })
  }, [sfxEnabled, playNote, stopAchievementMusic])

  const playGentleWiggle = useCallback(() => {
    if (!sfxEnabled) return
    const nowMs = performance.now()
    if (nowMs - lastSfxTimeRef.current < 80) return
    lastSfxTimeRef.current = nowMs

    const ctx = getContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(340, now)
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.16)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.2)
  }, [sfxEnabled, getContext])

  const playTwinkleChime = useCallback(() => {
    if (!sfxEnabled) return
    const notes = [783.99, 880.0, 1046.5]
    const freq = notes[Math.floor(Math.random() * notes.length)]
    playNote(freq, { duration: 0.45, gainPeak: 0.045, type: 'sine' })
  }, [sfxEnabled, playNote])

  const stopSoundClip = useCallback(() => {
    if (clipTimerRef.current) {
      clearTimeout(clipTimerRef.current)
      clipTimerRef.current = null
    }
    if (activeClipRef.current) {
      try {
        activeClipRef.current.pause()
        activeClipRef.current.currentTime = 0
      } catch {
        // Ignore media stop errors
      }
      activeClipRef.current = null
    }
  }, [])

  const playCategoryFallbackSound = useCallback(
    (category = 'animals', itemId = '') => {
      if (!sfxEnabled) return
      const ctx = getContext()
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }

      if (category === 'fruits' || category === 'vegetables') {
        // Crisp juicy bite/crunch burst + cheerful pop
        if (ctx) {
          const sampleCount = Math.floor(ctx.sampleRate * 0.14)
          const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
          const data = buffer.getChannelData(0)
          for (let i = 0; i < sampleCount; i += 1) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.04))
          }
          const src = ctx.createBufferSource()
          src.buffer = buffer
          const filter = ctx.createBiquadFilter()
          filter.type = 'bandpass'
          filter.frequency.setValueAtTime(1800, ctx.currentTime)
          filter.Q.setValueAtTime(1.5, ctx.currentTime)
          const gain = ctx.createGain()
          gain.gain.setValueAtTime(0.28, ctx.currentTime)
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14)
          src.connect(filter)
          filter.connect(gain)
          gain.connect(ctx.destination)
          src.start()
        }
        playNote(659.25, { startOffset: 0.14, duration: 0.16, gainPeak: 0.12, type: 'sine' })
        return
      }

      // Specific unmistakable creature/vehicle sounds when no clip file exists
      if ((itemId === 'fire_truck' || itemId === 'ambulance') && ctx) {
        // Two-cycle friendly emergency siren sweep
        const now = ctx.currentTime
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(520, now)
        osc.frequency.linearRampToValueAtTime(840, now + 0.4)
        osc.frequency.linearRampToValueAtTime(520, now + 0.8)
        osc.frequency.linearRampToValueAtTime(840, now + 1.2)
        osc.frequency.linearRampToValueAtTime(520, now + 1.55)
        gain.gain.setValueAtTime(0.001, now)
        gain.gain.linearRampToValueAtTime(0.11, now + 0.05)
        gain.gain.setValueAtTime(0.11, now + 1.45)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.6)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now)
        osc.stop(now + 1.62)
        return
      }

      if (itemId === 'bicycle' && ctx) {
        ;[0, 0.16].forEach((offset) => {
          playNote(1760, { startOffset: offset, duration: 0.25, gainPeak: 0.1, type: 'sine' })
          playNote(2637, { startOffset: offset, duration: 0.22, gainPeak: 0.06, type: 'sine' })
        })
        return
      }

      if ((itemId === 'ship' || itemId === 'boat') && ctx) {
        playNote(146.83, { startOffset: 0, duration: 0.95, gainPeak: 0.14, type: 'triangle' })
        playNote(220.0, { startOffset: 0, duration: 0.95, gainPeak: 0.08, type: 'triangle' })
        return
      }

      if (itemId === 'owl') {
        playNote(493.88, { startOffset: 0, duration: 0.22, gainPeak: 0.14, type: 'sine' })
        playNote(440.0, { startOffset: 0.34, duration: 0.45, gainPeak: 0.14, type: 'sine' })
        return
      }

      if (itemId === 'duck' && ctx) {
        ;[0, 0.28].forEach((offset) => {
          const now = ctx.currentTime + offset
          const osc = ctx.createOscillator()
          const filter = ctx.createBiquadFilter()
          const gain = ctx.createGain()
          osc.type = 'sawtooth'
          osc.frequency.setValueAtTime(340, now)
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.16)
          filter.type = 'bandpass'
          filter.frequency.setValueAtTime(950, now)
          filter.Q.setValueAtTime(3.2, now)
          gain.gain.setValueAtTime(0.001, now)
          gain.gain.linearRampToValueAtTime(0.18, now + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)
          osc.connect(filter)
          filter.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now)
          osc.stop(now + 0.2)
        })
        return
      }

      if (itemId === 'snake' && ctx) {
        const sampleCount = Math.floor(ctx.sampleRate * 0.7)
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < sampleCount; i += 1) data[i] = Math.random() * 2 - 1
        const src = ctx.createBufferSource()
        src.buffer = buffer
        const filter = ctx.createBiquadFilter()
        filter.type = 'highpass'
        filter.frequency.setValueAtTime(3600, ctx.currentTime)
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0.001, ctx.currentTime)
        gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.08)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7)
        src.connect(filter)
        filter.connect(gain)
        gain.connect(ctx.destination)
        src.start()
        return
      }

      if (category === 'birds') {
        playNote(1318.5, { startOffset: 0, duration: 0.1, gainPeak: 0.13, type: 'sine' })
        playNote(1661.2, { startOffset: 0.11, duration: 0.13, gainPeak: 0.13, type: 'sine' })
        playNote(1396.9, { startOffset: 0.26, duration: 0.12, gainPeak: 0.11, type: 'sine' })
        return
      }

      if (category === 'vehicles') {
        // Warm low-passed dual-tone horn beep-beep
        if (ctx) {
          ;[0, 0.24].forEach((offset) => {
            const now = ctx.currentTime + offset
            const osc1 = ctx.createOscillator()
            const osc2 = ctx.createOscillator()
            const filter = ctx.createBiquadFilter()
            const gain = ctx.createGain()
            osc1.type = 'sawtooth'
            osc2.type = 'sawtooth'
            osc1.frequency.setValueAtTime(349.23, now)
            osc2.frequency.setValueAtTime(440.0, now)
            filter.type = 'lowpass'
            filter.frequency.setValueAtTime(950, now)
            gain.gain.setValueAtTime(0.001, now)
            gain.gain.linearRampToValueAtTime(0.08, now + 0.02)
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)
            osc1.connect(filter)
            osc2.connect(filter)
            filter.connect(gain)
            gain.connect(ctx.destination)
            osc1.start(now)
            osc2.start(now)
            osc1.stop(now + 0.2)
            osc2.stop(now + 0.2)
          })
          return
        }
      }

      // Ocean creatures -> playful water bubble bloops
      if (['whale', 'dolphin', 'shark', 'octopus', 'crab', 'fish', 'turtle'].includes(itemId) && ctx) {
        ;[0, 0.14, 0.28].forEach((offset, idx) => {
          const now = ctx.currentTime + offset
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'sine'
          const base = 300 + idx * 110
          osc.frequency.setValueAtTime(base, now)
          osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.11)
          gain.gain.setValueAtTime(0.001, now)
          gain.gain.linearRampToValueAtTime(0.14, now + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now)
          osc.stop(now + 0.13)
        })
        return
      }

      // Friendly animal call chime
      playNote(392.0, { startOffset: 0, duration: 0.18, gainPeak: 0.14, type: 'triangle' })
      playNote(493.88, { startOffset: 0.15, duration: 0.24, gainPeak: 0.13, type: 'sine' })
    },
    [sfxEnabled, playNote, getContext]
  )

  const playSoundClip = useCallback(
    (url, { category = 'animals', itemId = '', maxDurationMs = 4500, onEnd } = {}) => {
      stopSoundClip()
      if (!sfxEnabled) {
        onEnd?.()
        return
      }
      if (!url) {
        playCategoryFallbackSound(category, itemId)
        clipTimerRef.current = setTimeout(() => {
          clipTimerRef.current = null
          onEnd?.()
        }, 550)
        return
      }

      try {
        const el = new Audio(url)
        el.volume = 0.88
        activeClipRef.current = el

        const finish = () => {
          if (activeClipRef.current === el) {
            stopSoundClip()
            onEnd?.()
          }
        }

        el.addEventListener('ended', finish, { once: true })
        el.addEventListener(
          'error',
          () => {
            if (activeClipRef.current === el) {
              stopSoundClip()
              playCategoryFallbackSound(category, itemId)
              onEnd?.()
            }
          },
          { once: true }
        )

        clipTimerRef.current = setTimeout(finish, maxDurationMs)

        const playPromise = el.play()
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (activeClipRef.current === el) {
              stopSoundClip()
              playCategoryFallbackSound(category, itemId)
              onEnd?.()
            }
          })
        }
      } catch {
        playCategoryFallbackSound(category, itemId)
        onEnd?.()
      }
    },
    [sfxEnabled, stopSoundClip, playCategoryFallbackSound]
  )

  const stopLullaby = useCallback(() => {
    lullabyTimersRef.current.forEach((id) => clearTimeout(id))
    lullabyTimersRef.current = []
  }, [])

  const playLullaby = useCallback(() => {
    stopLullaby()
    stopAchievementMusic()
    if (!sfxEnabled) return

    let offsetMs = 250
    LULLABY_NOTES.forEach((note) => {
      const timerId = setTimeout(() => {
        playNote(note.freq, {
          duration: note.dur * 0.95,
          gainPeak: 0.075,
          type: 'sine',
        })
      }, offsetMs)
      lullabyTimersRef.current.push(timerId)
      offsetMs += note.dur * 820
    })
  }, [sfxEnabled, playNote, stopLullaby, stopAchievementMusic])

  useEffect(() => {
    return () => {
      stopLullaby()
      stopAchievementMusic()
      stopSoundClip()
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        ctxRef.current.close().catch(() => {})
      }
    }
  }, [stopLullaby, stopAchievementMusic, stopSoundClip])

  return useMemo(
    () => ({
      resumeAudio,
      speak,
      stopSpeech,
      playPop,
      playFanfare,
      playAchievementMusic,
      stopAchievementMusic,
      playGentleWiggle,
      playTwinkleChime,
      playSoundClip,
      stopSoundClip,
      playLullaby,
      stopLullaby,
    }),
    [
      resumeAudio,
      speak,
      stopSpeech,
      playPop,
      playFanfare,
      playAchievementMusic,
      stopAchievementMusic,
      playGentleWiggle,
      playTwinkleChime,
      playSoundClip,
      stopSoundClip,
      playLullaby,
      stopLullaby,
    ]
  )
}
