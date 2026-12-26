import { useState, useEffect, useCallback } from 'react'

/**
 * Persistent state wrapper backed by window.localStorage.
 * Safely handles unavailable storage and malformed JSON.
 */
export function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key)
      if (item !== null) {
        return JSON.parse(item)
      }
    } catch {
      // Ignore storage read errors and fall back to initialValue
    }
    return typeof initialValue === 'function' ? initialValue() : initialValue
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(storedValue))
    } catch {
      // Ignore quota / private-mode storage errors
    }
  }, [key, storedValue])

  const setValue = useCallback((value) => {
    setStoredValue((prev) => (typeof value === 'function' ? value(prev) : value))
  }, [])

  return [storedValue, setValue]
}
