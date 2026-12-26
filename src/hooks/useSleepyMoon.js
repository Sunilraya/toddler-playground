import { useState, useEffect, useCallback } from 'react'

/**
 * Controls the Sleepy Moon wind-down timer and active sleepy state.
 */
export function useSleepyMoon({ timerMinutes = 0, isActivePlay = false }) {
  const [isSleepy, setIsSleepy] = useState(false)
  const [remainingSeconds, setRemainingSeconds] = useState(() => timerMinutes * 60)

  // Reset countdown cleanly whenever parent updates timer duration
  useEffect(() => {
    setRemainingSeconds(timerMinutes * 60)
    setIsSleepy(false)
  }, [timerMinutes])

  useEffect(() => {
    if (timerMinutes <= 0 || !isActivePlay || isSleepy) {
      return undefined
    }

    const id = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsSleepy(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(id)
  }, [timerMinutes, isActivePlay, isSleepy])

  const triggerSleepyNow = useCallback(() => {
    setIsSleepy(true)
    setRemainingSeconds(0)
  }, [])

  const wakeUp = useCallback(() => {
    setIsSleepy(false)
    setRemainingSeconds(timerMinutes * 60)
  }, [timerMinutes])

  return {
    isSleepy,
    remainingSeconds,
    triggerSleepyNow,
    wakeUp,
  }
}
