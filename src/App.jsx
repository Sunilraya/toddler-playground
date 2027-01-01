import { useState, useRef, useCallback, useMemo, useEffect } from 'react'
import { useLocalStorage } from './hooks/useLocalStorage.js'
import { useFullscreenLock } from './hooks/useFullscreenLock.js'
import { useAudioEngine } from './hooks/useAudioEngine.js'
import { useSleepyMoon } from './hooks/useSleepyMoon.js'
import { useAuth } from './context/AuthContext.jsx'
import {
  GAMES_REGISTRY,
  GAMES_MAP,
  buildInitialGameSettings,
} from './data/gamesRegistry.js'
import { DEFAULT_WORDS } from './data/defaultWords.js'
import HomePage from './components/HomePage.jsx'
import UnlockPage from './components/UnlockPage.jsx'
import ParentGateDialog from './components/ParentGateDialog.jsx'
import AdminPortal from './components/AdminPortal.jsx'
import ParticleCanvas from './components/ParticleCanvas.jsx'
import StartOverlay from './components/StartOverlay.jsx'
import ParentPanel, { ParentCornerControls } from './components/ParentPanel.jsx'
import SleepyMoon from './components/SleepyMoon.jsx'
import TapCountMode from './modes/TapCountMode.jsx'
import FillBasketMode from './modes/FillBasketMode.jsx'
import HowManyMode from './modes/HowManyMode.jsx'
import TenFrameMode from './modes/TenFrameMode.jsx'
import AlphabetMode from './modes/AlphabetMode.jsx'
import WordBuilderMode from './modes/WordBuilderMode.jsx'
import WorldExplorerMode from './modes/WorldExplorerMode.jsx'
import SurpriseRocketMode from './modes/SurpriseRocketMode.jsx'
import AlphaTrainMode from './modes/AlphaTrainMode.jsx'
import BunnyHopMode from './modes/BunnyHopMode.jsx'

function getGameBadgeLabel(gameId, gameSettings) {
  switch (gameId) {
    case 'tap-count':
      return `👆 Tap & Count 1–${gameSettings.countMax}`
    case 'fill-basket':
      return `🧺 Feed Bear 1–${gameSettings.countMax}`
    case 'how-many':
      return `🔢 How Many? 1–${gameSettings.countMax}`
    case 'ten-frame':
      return `🔟 ${
        gameSettings.countMax === 20
          ? 'Two 10-Frames'
          : `${gameSettings.countMax}-Frame Tray`
      }`
    case 'abc-explore':
      return '🔤 ABC Explore'
    case 'abc-match':
      return '🧩 Big & Baby Match'
    case 'word-builder':
      return '✨ Word Builder'
    case 'world-explorer':
      return '🦁 Animal & World Sounds'
    case 'surprise-type':
      return '🚀 Surprise & Rocket'
    case 'alpha-train':
      return '🚂 Alphabet Train'
    case 'bunny-hop':
      return '🐰 Bunny Hop'
    default:
      return '🎈 Playground'
  }
}

export default function App() {
  const [storedGameSettings, setStoredGameSettings] = useLocalStorage(
    'toddler-playground-game-settings-v2',
    buildInitialGameSettings
  )
  const [sleepyTimerMinutes, setSleepyTimerMinutes] = useLocalStorage(
    'toddler-playground-sleepy-timer-v1',
    0
  )
  const [customWords, setCustomWords] = useLocalStorage(
    'toddler-playground-custom-words-v1',
    []
  )

  const [activeGameId, setActiveGameId] = useState(null)
  const [settingsModal, setSettingsModal] = useState(null)
  const [pendingGate, setPendingGate] = useState(null) // { method, gameTitle, gameId }
  const [unlockTarget, setUnlockTarget] = useState({ method: 'upi', gameTitle: null, gameId: null })

  const checkAdminLocation = () => {
    if (typeof window === 'undefined') return false
    const cleanPath = window.location.pathname.replace(/\/+$/, '')
    const cleanHash = window.location.hash.replace(/\/+$/, '').toLowerCase()
    return cleanPath === '/admin' || cleanHash === '#admin' || cleanHash === '#/admin'
  }
  const checkUnlockLocation = () => {
    if (typeof window === 'undefined') return false
    const cleanPath = window.location.pathname.replace(/\/+$/, '')
    const cleanHash = window.location.hash.replace(/\/+$/, '').toLowerCase()
    return cleanPath === '/unlock' || cleanHash === '#unlock' || cleanHash === '#/unlock'
  }

  const [isAdminRoute, setIsAdminRoute] = useState(checkAdminLocation)
  const [isUnlockRoute, setIsUnlockRoute] = useState(checkUnlockLocation)

  const auth = useAuth()

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(checkAdminLocation())
      setIsUnlockRoute(checkUnlockLocation())
    }
    window.addEventListener('popstate', syncRoute)
    window.addEventListener('hashchange', syncRoute)
    return () => {
      window.removeEventListener('popstate', syncRoute)
      window.removeEventListener('hashchange', syncRoute)
    }
  }, [])

  const openAdminPortal = useCallback(() => {
    setIsUnlockRoute(false)
    setIsAdminRoute(true)
    if (typeof window !== 'undefined' && window.location.pathname !== '/admin') {
      window.history.pushState(null, '', '/admin')
    }
  }, [])

  const navigateHomeFromSubpage = useCallback(() => {
    setIsAdminRoute(false)
    setIsUnlockRoute(false)
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/')
    }
    auth.refreshAuth()
  }, [auth])

  const enterUnlockPage = useCallback((method = 'upi', gameTitle = null, gameId = null) => {
    setSettingsModal(null)
    setPendingGate(null)
    setUnlockTarget({ method, gameTitle, gameId })
    setIsAdminRoute(false)
    setIsUnlockRoute(true)
    if (typeof window !== 'undefined' && window.location.pathname !== '/unlock') {
      window.history.pushState(null, '', '/unlock')
    }
  }, [])
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      window.innerWidth <= 820
    )
  })

  useEffect(() => {
    const checkTouch = () => {
      setIsTouchDevice(
        Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
          window.innerWidth <= 820
      )
    }
    window.addEventListener('resize', checkTouch)
    return () => window.removeEventListener('resize', checkTouch)
  }, [])

  const particleRef = useRef(null)

  const gameSettingsMap = useMemo(() => {
    const merged = {}
    for (const game of GAMES_REGISTRY) {
      merged[game.id] = {
        ...game.defaultSettings,
        ...(storedGameSettings?.[game.id] || {}),
      }
    }
    return merged
  }, [storedGameSettings])

  const activeGameMeta = activeGameId ? GAMES_MAP[activeGameId] : null
  const isActiveGameUnlocked = !activeGameMeta || Boolean(activeGameMeta.isFree || auth.hasFullAccess)
  const isInGame = Boolean(activeGameId) && isActiveGameUnlocked
  const activeGameSettings = activeGameId
    ? gameSettingsMap[activeGameId]
    : { voiceEnabled: true, sfxEnabled: true }

  const audio = useAudioEngine({
    voiceEnabled: activeGameSettings.voiceEnabled,
    sfxEnabled: activeGameSettings.sfxEnabled,
  })

  const toggleParentShortcut = useCallback(() => {
    setSettingsModal((prev) => (prev ? null : { gameId: activeGameId }))
  }, [activeGameId])

  const isParentOpen = Boolean(settingsModal)
  const isGateOpen = Boolean(pendingGate)
  const isSubpage = isAdminRoute || isUnlockRoute
  const isGameInputLock = isInGame && !isParentOpen && !isGateOpen && !isSubpage

  const { hasStarted, isPaused, isFullscreen, enterPlayground, exitFullscreen, resetSession } =
    useFullscreenLock({
      onResumeAudio: audio.resumeAudio,
      onToggleParentPanel: toggleParentShortcut,
      isLockEnabled: isGameInputLock,
      allowParentShortcut: !isSubpage,
    })

  const isActivePlay = isInGame && hasStarted && !isPaused && !isParentOpen && !isGateOpen && !isSubpage

  const sleepy = useSleepyMoon({
    timerMinutes: sleepyTimerMinutes,
    isActivePlay: (isActivePlay || !isInGame) && !isParentOpen && !isGateOpen && !isSubpage,
  })

  const isModeActive = isActivePlay && !sleepy.isSleepy

  const openUnlock = useCallback(
    (method = 'upi', gameTitle = null, gameId = null, requireParentGate = false) => {
      const gateSolved =
        typeof window !== 'undefined' && sessionStorage.getItem('kids-parent-gate-ok') === '1'
      if (requireParentGate && !gateSolved) {
        setPendingGate({ method, gameTitle, gameId })
        return
      }
      enterUnlockPage(method, gameTitle, gameId)
    },
    [enterUnlockPage]
  )

  const handlePlayGame = useCallback(
    async (gameId, bypassLockCheck = false) => {
      const meta = GAMES_MAP[gameId]
      if (!bypassLockCheck && !meta?.isFree && !auth.hasFullAccess) {
        openUnlock('upi', meta?.title || 'Game', gameId, true)
        return
      }
      setIsUnlockRoute(false)
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.pushState(null, '', '/')
      }
      setActiveGameId(gameId)
      setSettingsModal(null)
      setPendingGate(null)
      await enterPlayground()
    },
    [auth.hasFullAccess, enterPlayground, openUnlock]
  )

  const handleGoHome = useCallback(async () => {
    audio.stopSpeech()
    audio.stopAchievementMusic()
    audio.stopSoundClip()
    setSettingsModal(null)
    setActiveGameId(null)
    resetSession()
    await exitFullscreen()
  }, [audio, exitFullscreen, resetSession])

  const handleUpdateGameSetting = useCallback(
    (gameId, key, value) => {
      setStoredGameSettings((prev) => {
        const defaults = GAMES_MAP[gameId]?.defaultSettings || {}
        return {
          ...prev,
          [gameId]: {
            ...defaults,
            ...(prev?.[gameId] || {}),
            [key]: value,
          },
        }
      })
    },
    [setStoredGameSettings]
  )

  const handleResetGameSettings = useCallback(
    (gameId) => {
      const defaults = GAMES_MAP[gameId]?.defaultSettings
      if (!defaults) return
      setStoredGameSettings((prev) => ({
        ...prev,
        [gameId]: { ...defaults },
      }))
    },
    [setStoredGameSettings]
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

  const allExistingWords = useMemo(
    () => [...DEFAULT_WORDS, ...customWords],
    [customWords]
  )

  const modalGameId = settingsModal?.gameId ?? null
  const modalGameSettings = modalGameId ? gameSettingsMap[modalGameId] : null

  if (isAdminRoute) {
    return <AdminPortal onBackHome={navigateHomeFromSubpage} />
  }

  if (isUnlockRoute) {
    return (
      <UnlockPage
        initialMethod={unlockTarget.method}
        targetGameTitle={unlockTarget.gameTitle}
        onBackHome={navigateHomeFromSubpage}
        onPlayTargetGame={
          unlockTarget.gameId
            ? () => handlePlayGame(unlockTarget.gameId, true)
            : navigateHomeFromSubpage
        }
      />
    )
  }

  const accountSummaryLabel = auth.isLifetime
    ? '🌟 Lifetime Access'
    : auth.hasFullAccess
      ? `⭐ Pass (${auth.user?.daysRemaining || 30}d left)`
      : auth.authenticated
        ? '🔓 Upgrade (₹99/mo)'
        : '👤 Sign In / Unlock ₹99'

  return (
    <div className="app-shell">
      {!isInGame && !sleepy.isSleepy && (
        <HomePage
          games={GAMES_REGISTRY}
          gameSettingsMap={gameSettingsMap}
          customWordsCount={customWords.length}
          sleepyTimerMinutes={sleepyTimerMinutes}
          sleepyRemainingSeconds={sleepy.remainingSeconds}
          hasFullAccess={auth.hasFullAccess}
          isLifetime={auth.isLifetime}
          authenticated={auth.authenticated}
          user={auth.user}
          latestPayment={auth.latestPayment}
          planPriceInr={auth.config.planPriceInr}
          onPlayGame={handlePlayGame}
          onOpenGameSettings={(gameId) => setSettingsModal({ gameId })}
          onOpenSleepySettings={() => setSettingsModal({ gameId: null })}
          onOpenUnlock={openUnlock}
          onOpenAdmin={openAdminPortal}
        />
      )}

      {isInGame && hasStarted && !isPaused && !sleepy.isSleepy && (
        <div className="mode-pill" aria-hidden="true">
          <span>{getGameBadgeLabel(activeGameId, activeGameSettings)}</span>
        </div>
      )}

      {(isInGame && hasStarted && !isPaused) || sleepy.isSleepy ? (
        <ParentCornerControls
          isTouchDevice={isTouchDevice}
          showHome={isInGame && !sleepy.isSleepy}
          onGoHome={handleGoHome}
          onUnlock={() => setSettingsModal({ gameId: activeGameId })}
        />
      ) : null}

      {isInGame && (
        <main className="playground-stage">
          {activeGameId === 'tap-count' && (
            <TapCountMode
              countMax={activeGameSettings.countMax}
              themeFilter={activeGameSettings.themeFilter}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'fill-basket' && (
            <FillBasketMode
              countMax={activeGameSettings.countMax}
              themeFilter={activeGameSettings.themeFilter}
              showHints={activeGameSettings.showHints}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'how-many' && (
            <HowManyMode
              countMax={activeGameSettings.countMax}
              themeFilter={activeGameSettings.themeFilter}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'ten-frame' && (
            <TenFrameMode
              countMax={activeGameSettings.countMax}
              themeFilter={activeGameSettings.themeFilter}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'abc-explore' && (
            <AlphabetMode
              subMode="explore"
              phonicsEnabled={activeGameSettings.phonicsEnabled}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'abc-match' && (
            <AlphabetMode
              subMode="match"
              phonicsEnabled={activeGameSettings.phonicsEnabled}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'word-builder' && (
            <WordBuilderMode
              customWords={customWords}
              themeFilter={activeGameSettings.themeFilter}
              phonicsEnabled={activeGameSettings.phonicsEnabled}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'world-explorer' && (
            <WorldExplorerMode
              initialCategory={activeGameSettings.themeFilter}
              autoSpeak={activeGameSettings.autoSpeak}
              autoSound={activeGameSettings.autoSound}
              shuffleOrder={activeGameSettings.shuffleOrder}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'surprise-type' && (
            <SurpriseRocketMode
              letterPool={activeGameSettings.letterPool}
              keyboardHint={activeGameSettings.keyboardHint}
              phonicsEnabled={activeGameSettings.phonicsEnabled}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'alpha-train' && (
            <AlphaTrainMode
              sequenceMode={activeGameSettings.sequenceMode}
              length={activeGameSettings.length}
              keyboardHint={activeGameSettings.keyboardHint}
              phonicsEnabled={activeGameSettings.phonicsEnabled}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}

          {activeGameId === 'bunny-hop' && (
            <BunnyHopMode
              sequenceMode={activeGameSettings.sequenceMode}
              length={activeGameSettings.length}
              keyboardHint={activeGameSettings.keyboardHint}
              phonicsEnabled={activeGameSettings.phonicsEnabled}
              audio={audio}
              particleRef={particleRef}
              isActive={isModeActive}
            />
          )}
        </main>
      )}

      {sleepy.isSleepy && (
        <SleepyMoon
          audio={audio}
          particleRef={particleRef}
          isParentOpen={isParentOpen}
        />
      )}

      <ParticleCanvas ref={particleRef} />

      {isInGame && (!hasStarted || isPaused) && (
        <StartOverlay
          isPaused={isPaused}
          gameTitle={activeGameMeta?.title}
          buddyKey={activeGameMeta?.buddyKey}
          onStart={enterPlayground}
          onGoHome={handleGoHome}
        />
      )}

      {isParentOpen && (
        <ParentPanel
          targetGameId={modalGameId}
          gameSettings={modalGameSettings}
          onUpdateGameSetting={handleUpdateGameSetting}
          onResetGameSettings={handleResetGameSettings}
          customWords={customWords}
          allExistingWords={allExistingWords}
          onAddCustomWord={handleAddCustomWord}
          onDeleteCustomWord={handleDeleteCustomWord}
          onResetCustomWords={handleResetCustomWords}
          sleepyTimerMinutes={sleepyTimerMinutes}
          onUpdateSleepyTimer={setSleepyTimerMinutes}
          sleepyState={sleepy}
          onTestSleepyMoon={() => {
            audio.resumeAudio()
            sleepy.triggerSleepyNow()
          }}
          onWakeFromSleepyMoon={sleepy.wakeUp}
          isInGame={isInGame}
          onGoHome={handleGoHome}
          isFullscreen={isFullscreen}
          onExitFullscreen={exitFullscreen}
          accountSummary={accountSummaryLabel}
          onOpenAccessModal={() => openUnlock('upi', null, null, false)}
          onClose={() => setSettingsModal(null)}
        />
      )}

      <ParentGateDialog
        isOpen={isGateOpen}
        gameTitle={pendingGate?.gameTitle}
        priceInr={auth.config.planPriceInr}
        onPassed={() => {
          if (pendingGate) {
            enterUnlockPage(pendingGate.method, pendingGate.gameTitle, pendingGate.gameId)
          }
        }}
        onClose={() => setPendingGate(null)}
      />
    </div>
  )
}
