import { useState, useRef, useCallback, useMemo } from 'react'
import { useLocalStorage } from './hooks/useLocalStorage.js'
import { useFullscreenLock } from './hooks/useFullscreenLock.js'
import { useAudioEngine } from './hooks/useAudioEngine.js'
import { useSleepyMoon } from './hooks/useSleepyMoon.js'
import { DEFAULT_WORDS } from './data/defaultWords.js'
import ParticleCanvas from './components/ParticleCanvas.jsx'
import StartOverlay from './components/StartOverlay.jsx'
import ParentPanel, { ParentCornerButton } from './components/ParentPanel.jsx'
import SleepyMoon from './components/SleepyMoon.jsx'
import CountingMode from './modes/CountingMode.jsx'
import AlphabetMode from './modes/AlphabetMode.jsx'
import WordBuilderMode from './modes/WordBuilderMode.jsx'

const DEFAULT_SETTINGS = {
  mode: 'counting',
  countMax: 10,
  themeFilter: 'all',
  voiceEnabled: true,
  phonicsEnabled: true,
  sfxEnabled: true,
  sleepyTimerMinutes: 0,
}

function getModeLabel(settings) {
  switch (settings.mode) {
    case 'counting':
      return `🔢 Counting 1–${settings.countMax}`
    case 'abc-explore':
      return '🔤 ABC Explore'
    case 'abc-match':
      return '🧩 ABC Match'
    case 'word-builder':
      return '✨ Word Builder'
    default:
      return '🎈 Playground'
  }
}

export default function App() {
  const [storedSettings, setStoredSettings] = useLocalStorage(
    'toddler-playground-settings-v1',
    DEFAULT_SETTINGS
  )
  const [customWords, setCustomWords] = useLocalStorage(
    'toddler-playground-custom-words-v1',
    []
  )
  const [isParentOpen, setIsParentOpen] = useState(false)

  const settings = useMemo(
    () => ({ ...DEFAULT_SETTINGS, ...storedSettings }),
    [storedSettings]
  )

  const particleRef = useRef(null)

  const audio = useAudioEngine({
    voiceEnabled: settings.voiceEnabled,
    sfxEnabled: settings.sfxEnabled,
  })

  const toggleParentPanel = useCallback(() => {
    setIsParentOpen((prev) => !prev)
  }, [])

  const { hasStarted, isPaused, isFullscreen, enterPlayground, exitFullscreen } =
    useFullscreenLock({
      onResumeAudio: audio.resumeAudio,
      onToggleParentPanel: toggleParentPanel,
    })

  const isActivePlay = hasStarted && !isPaused && !isParentOpen
  const sleepy = useSleepyMoon({
    timerMinutes: settings.sleepyTimerMinutes,
    isActivePlay,
  })

  const isModeActive = isActivePlay && !sleepy.isSleepy

  const handleUpdateSetting = useCallback(
    (key, value) => {
      setStoredSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, [key]: value }))
    },
    [setStoredSettings]
  )

  const handleAddCustomWord = useCallback(
    (wordObj) => {
      setCustomWords((prev) => [...prev, wordObj])
    },
    [setCustomWords]
  )

  const handleDeleteCustomWord = useCallback(
    (id) => {
      setCustomWords((prev) => prev.filter((item) => item.id !== id))
    },
    [setCustomWords]
  )

  const handleResetCustomWords = useCallback(() => {
    setCustomWords([])
  }, [setCustomWords])

  const handleResetAllDefaults = useCallback(() => {
    setStoredSettings(DEFAULT_SETTINGS)
    setCustomWords([])
    sleepy.wakeUp()
  }, [setStoredSettings, setCustomWords, sleepy])

  const allExistingWords = useMemo(
    () => [...DEFAULT_WORDS, ...customWords],
    [customWords]
  )

  return (
    <div className="app-shell">
      {hasStarted && !isPaused && !sleepy.isSleepy && (
        <div className="mode-pill" aria-hidden="true">
          <span>{getModeLabel(settings)}</span>
        </div>
      )}

      {hasStarted && !isPaused && (
        <ParentCornerButton onUnlock={() => setIsParentOpen(true)} />
      )}

      <main className="playground-stage">
        {settings.mode === 'counting' && (
          <CountingMode
            countMax={settings.countMax}
            themeFilter={settings.themeFilter}
            audio={audio}
            particleRef={particleRef}
            isActive={isModeActive}
          />
        )}

        {settings.mode === 'abc-explore' && (
          <AlphabetMode
            subMode="explore"
            phonicsEnabled={settings.phonicsEnabled}
            audio={audio}
            particleRef={particleRef}
            isActive={isModeActive}
          />
        )}

        {settings.mode === 'abc-match' && (
          <AlphabetMode
            subMode="match"
            phonicsEnabled={settings.phonicsEnabled}
            audio={audio}
            particleRef={particleRef}
            isActive={isModeActive}
          />
        )}

        {settings.mode === 'word-builder' && (
          <WordBuilderMode
            customWords={customWords}
            themeFilter={settings.themeFilter}
            phonicsEnabled={settings.phonicsEnabled}
            audio={audio}
            particleRef={particleRef}
            isActive={isModeActive}
          />
        )}
      </main>

      {sleepy.isSleepy && (
        <SleepyMoon
          audio={audio}
          particleRef={particleRef}
          isParentOpen={isParentOpen}
        />
      )}

      <ParticleCanvas ref={particleRef} />

      {(!hasStarted || isPaused) && (
        <StartOverlay isPaused={isPaused} onStart={enterPlayground} />
      )}

      {isParentOpen && (
        <ParentPanel
          settings={settings}
          onUpdateSetting={handleUpdateSetting}
          customWords={customWords}
          allExistingWords={allExistingWords}
          onAddCustomWord={handleAddCustomWord}
          onDeleteCustomWord={handleDeleteCustomWord}
          onResetCustomWords={handleResetCustomWords}
          onResetAllDefaults={handleResetAllDefaults}
          sleepyState={sleepy}
          onTestSleepyMoon={sleepy.triggerSleepyNow}
          onWakeFromSleepyMoon={sleepy.wakeUp}
          isFullscreen={isFullscreen}
          onExitFullscreen={exitFullscreen}
          onClose={() => setIsParentOpen(false)}
        />
      )}
    </div>
  )
}
