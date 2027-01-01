import { useState, useEffect, useCallback, useRef } from 'react'

const BLOCKED_KEYS = new Set([
  ' ',
  'Enter',
  'Tab',
  'Backspace',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
])

function isEditableElement(target) {
  if (!target || !(target instanceof Element)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

function isParentOrOverlayTarget(target) {
  if (!target || !(target instanceof Element)) return false
  return Boolean(target.closest('.parent-panel') || target.closest('.start-overlay'))
}

/**
 * Manages the Start/Resume fullscreen lock, Esc pause overlay,
 * and toddler-proof keyboard/mouse input hardening.
 */
export function useFullscreenLock({
  onResumeAudio,
  onToggleParentPanel,
  isLockEnabled = false,
  allowParentShortcut = true,
}) {
  const [hasStarted, setHasStarted] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const wasFullscreenRef = useRef(false)

  const enterPlayground = useCallback(async () => {
    // Trigger AudioContext resume synchronously inside the tap/click gesture for iOS Safari
    const audioPromise = onResumeAudio ? onResumeAudio() : null

    const rootEl = document.documentElement
    if (rootEl && typeof rootEl.requestFullscreen === 'function') {
      try {
        if (!document.fullscreenElement) {
          await rootEl.requestFullscreen()
        }
        wasFullscreenRef.current = true
        setIsFullscreen(true)
      } catch {
        // Allow play even if browser environment denies fullscreen (e.g. iOS Safari / iframe)
        wasFullscreenRef.current = Boolean(document.fullscreenElement)
        setIsFullscreen(Boolean(document.fullscreenElement))
      }
    }

    if (audioPromise) {
      await audioPromise.catch(() => {})
    }

    setHasStarted(true)
    setIsPaused(false)
  }, [onResumeAudio])

  const exitFullscreen = useCallback(async () => {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      try {
        await document.exitFullscreen()
      } catch {
        // Ignore exitFullscreen errors
      }
    }
  }, [])

  const resetSession = useCallback(() => {
    wasFullscreenRef.current = false
    setHasStarted(false)
    setIsPaused(false)
  }, [])

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement)
      setIsFullscreen(active)
      if (active) {
        wasFullscreenRef.current = true
        setIsPaused(false)
      } else if (wasFullscreenRef.current) {
        wasFullscreenRef.current = false
        setIsPaused(true)
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  useEffect(() => {
    const handleContextMenu = (e) => {
      if (isLockEnabled && !isEditableElement(e.target)) {
        e.preventDefault()
      }
    }

    const handleDragStart = (e) => {
      if (isLockEnabled) {
        e.preventDefault()
      }
    }

    const handleKeyDown = (e) => {
      // Parent Corner shortcut: Ctrl + Shift + P (when inside playground shell)
      if (
        allowParentShortcut &&
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'p'
      ) {
        e.preventDefault()
        if (onToggleParentPanel) {
          onToggleParentPanel()
        }
        return
      }

      if (!isLockEnabled) {
        return
      }

      if (isEditableElement(e.target)) {
        return
      }

      // Never block Escape so the browser natively handles exiting fullscreen
      if (e.key === 'Escape') {
        return
      }

      // Allow standard Enter/Tab/Space keyboard accessibility inside modals
      if (isParentOrOverlayTarget(e.target) && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) {
        return
      }

      if (BLOCKED_KEYS.has(e.key) || e.key === '/' || e.key === "'") {
        e.preventDefault()
      }
    }

    window.addEventListener('contextmenu', handleContextMenu)
    window.addEventListener('dragstart', handleDragStart)
    window.addEventListener('keydown', handleKeyDown, { capture: true })

    return () => {
      window.removeEventListener('contextmenu', handleContextMenu)
      window.removeEventListener('dragstart', handleDragStart)
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
    }
  }, [onToggleParentPanel, isLockEnabled, allowParentShortcut])

  return {
    hasStarted,
    isPaused,
    isFullscreen,
    enterPlayground,
    exitFullscreen,
    resetSession,
  }
}
