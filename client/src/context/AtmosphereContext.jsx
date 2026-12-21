// client/src/context/AtmosphereContext.jsx
//
// Three-Mode Atmosphere Context for Miloo: "day" (morning), "twilight" (dawn & dusk), "night".
// - Automatic by local time:
//     twilight: 05:00-06:59 and 17:00-19:29
//     day:      07:00-16:59
//     night:    19:30-04:59
// - Manual choice saved in localStorage key "miloo-theme" (inside try/catch) and always wins.
// - Migrates old saved values: "morning"/"afternoon" -> "day", "evening" -> "twilight".
// - Supports ?theme=day|twilight|night and ?time=HH:MM query params for QA without overwriting storage.
// - Keeps tab visibility title switching ("come back, a bird is waiting") and <meta name="theme-color">.

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'

export const THEME_STORAGE_KEY = 'miloo-theme'
export const MODES = ['day', 'twilight', 'night']

// Sampled from the bottom edge of each painted wallpaper and darkened to anchor the hero seamlessly
export const MODE_META = {
  day: {
    id: 'day',
    label: 'Morning',
    nextLabel: 'Switch to dusk theme',
    deep: '#102532',
    themeColor: '#102532',
  },
  twilight: {
    id: 'twilight',
    label: 'Dawn and dusk',
    nextLabel: 'Switch to night theme',
    deep: '#1B2433',
    themeColor: '#1B2433',
  },
  night: {
    id: 'night',
    label: 'Night',
    nextLabel: 'Switch to morning theme',
    deep: '#0B0F1A',
    themeColor: '#0B0F1A',
  },
}

export function migrateSavedTheme(raw) {
  if (!raw || typeof raw !== 'string') return null
  const val = raw.trim().toLowerCase()
  if (val === 'day' || val === 'twilight' || val === 'night') return val
  if (val === 'morning' || val === 'afternoon') return 'day'
  if (val === 'evening') return 'twilight'
  return null
}

export function getModeForHour(hour) {
  const h = ((hour % 24) + 24) % 24
  if ((h >= 5 && h < 7) || (h >= 17 && h < 19.5)) return 'twilight'
  if (h >= 7 && h < 17) return 'day'
  return 'night'
}

export function getNextMode(mode) {
  const idx = MODES.indexOf(mode)
  return MODES[(idx + 1) % MODES.length]
}

function parseTimeParam(str) {
  if (!str || typeof str !== 'string') return null
  const m = str.match(/^(\d{1,2})(?::(\d{2}))?$/)
  if (!m) return null
  const h = parseInt(m[1], 10)
  const min = m[2] ? parseInt(m[2], 10) : 0
  if (Number.isNaN(h) || h < 0 || h > 24 || Number.isNaN(min) || min < 0 || min >= 60) return null
  return h + min / 60
}

function getCurrentLocalHour() {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
}

function readInitialState() {
  if (typeof window === 'undefined') {
    return { mode: 'night', isManual: false }
  }

  // 1. Query param overrides (?theme= or ?time=) — used for preview/QA, never persisted
  try {
    const params = new URLSearchParams(window.location.search)
    const themeParam = migrateSavedTheme(params.get('theme'))
    if (themeParam) return { mode: themeParam, isManual: true }

    const timeParam = parseTimeParam(params.get('time'))
    if (timeParam !== null) return { mode: getModeForHour(timeParam), isManual: true }
  } catch {
    // ignore URL parsing errors
  }

  // 2. Saved manual choice (with migration)
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    const migrated = migrateSavedTheme(raw)
    if (migrated) {
      if (migrated !== raw) {
        try { window.localStorage.setItem(THEME_STORAGE_KEY, migrated) } catch { /* ignore */ }
      }
      return { mode: migrated, isManual: true }
    }
  } catch {
    // ignore storage errors
  }

  // 3. Respect pre-paint <html data-theme> if already set, else compute from local time
  const attr = migrateSavedTheme(document.documentElement.getAttribute('data-theme'))
  if (attr) return { mode: attr, isManual: false }

  return { mode: getModeForHour(getCurrentLocalHour()), isManual: false }
}

const AtmosphereContext = createContext(null)

export function AtmosphereProvider({ children }) {
  const initial = useMemo(() => readInitialState(), [])
  const [mode, setModeState] = useState(initial.mode)
  const [isManual, setIsManual] = useState(initial.isManual)

  // Re-evaluate local time every 30s when in automatic mode
  useEffect(() => {
    if (typeof window === 'undefined' || isManual) return
    const check = () => {
      const next = getModeForHour(getCurrentLocalHour())
      setModeState((prev) => (prev === next ? prev : next))
    }
    check()
    const timer = setInterval(check, 30000)
    return () => clearInterval(timer)
  }, [isManual])

  // Apply data-theme attribute, <meta name="theme-color">, and color-scheme
  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const meta = MODE_META[mode] || MODE_META.night
    root.setAttribute('data-theme', meta.id)
    root.style.colorScheme = 'dark'

    let metaTheme = document.querySelector("meta[name='theme-color']")
    if (!metaTheme) {
      metaTheme = document.createElement('meta')
      metaTheme.name = 'theme-color'
      document.head.appendChild(metaTheme)
    }
    metaTheme.setAttribute('content', meta.themeColor)
  }, [mode])

  // Tab visibility title change (preserved exactly as required)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const activeTitle = document.title || 'miloo · Meet a real stranger'
    const handleVisibility = () => {
      document.documentElement.dataset.tabHidden = document.hidden ? 'true' : 'false'
      if (document.hidden) {
        document.title = 'come back, a bird is waiting'
      } else {
        document.title = 'miloo · Meet a real stranger'
      }
    }
    document.documentElement.dataset.tabHidden = document.hidden ? 'true' : 'false'
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      delete document.documentElement.dataset.tabHidden
      if (document.hidden && activeTitle) {
        document.title = activeTitle
      }
    }
  }, [])

  const setMode = useCallback((nextMode) => {
    const valid = migrateSavedTheme(nextMode)
    if (!valid) return
    setIsManual(true)
    setModeState(valid)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, valid)
    } catch {
      // ignore storage errors
    }
  }, [])

  const cycleMode = useCallback(() => {
    setMode(getNextMode(mode))
  }, [mode, setMode])

  const resetToAuto = useCallback(() => {
    setIsManual(false)
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY)
    } catch {
      // ignore storage errors
    }
    setModeState(getModeForHour(getCurrentLocalHour()))
  }, [])

  const meta = MODE_META[mode] || MODE_META.night

  const value = useMemo(() => ({
    mode,
    meta,
    isManual,
    setMode,
    cycleMode,
    resetToAuto,
    // Compatibility flags: all three modes use light #FFFDF7 ink over deep scrims
    isNight: mode !== 'day',
    isDark: true,
    atmosphere: {
      phaseName: meta.label,
      paperBg: meta.deep,
      textColor: '#FFFDF7',
      subtextColor: 'rgba(255, 253, 247, 0.88)',
      wireColor: 'rgba(255, 253, 247, 0.77)',
      isNight: mode !== 'day',
    },
    timeEngine: {
      isAuto: !isManual,
      setManualMode: setMode,
      resetToAuto,
    },
  }), [mode, meta, isManual, setMode, cycleMode, resetToAuto])

  return (
    <AtmosphereContext.Provider value={value}>
      {children}
    </AtmosphereContext.Provider>
  )
}

export function useAtmosphere() {
  const ctx = useContext(AtmosphereContext)
  if (!ctx) {
    return {
      mode: 'night',
      meta: MODE_META.night,
      isManual: false,
      setMode: () => {},
      cycleMode: () => {},
      resetToAuto: () => {},
      isNight: true,
      isDark: true,
      atmosphere: {
        phaseName: 'Night',
        paperBg: '#0B0F1A',
        textColor: '#FFFDF7',
        subtextColor: 'rgba(255, 253, 247, 0.88)',
        wireColor: 'rgba(255, 253, 247, 0.77)',
        isNight: true,
      },
      timeEngine: {
        isAuto: true,
        setManualMode: () => {},
        resetToAuto: () => {},
      },
    }
  }
  return ctx
}
