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
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        ctxRef.current.close().catch(() => {})
      }
    }
  }, [stopLullaby, stopAchievementMusic])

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
      playLullaby,
      stopLullaby,
    ]
  )
}
