// client/src/components/watercolor/WinterSnow.jsx
//
// Calm, photographic winter snowfall rendered on a single deferred <canvas>.
// - Color: --snow-core (#F3EAD9) with subtle dark halo ring (--snow-halo) pre-rendered
//   onto offscreen sprites (zero shadowBlur per frame) so flakes read cleanly on the
//   bright morning sky as well as twilight and dark night.
// - Far flakes: radius 1.3-2.2px, alpha 0.6-0.85
// - Near flakes: radius 2.4-4.4px, alpha 0.85-1.0
// - Bokeh flakes: 3-5 large out-of-focus flakes (radius 7-11px, alpha 0.16-0.26, slow)
// - Day mode boosts count by +15% and near radius by +10%; night stays gentler.
// - Preserves winter window Dec 1 - Feb 15, ?snow=1/?snow=0, localStorage "miloo-snow",
//   prefers-reduced-motion off, idle start, tab-hidden pause, and slow-frame auto-degrade.

import { useEffect, useRef } from 'react'

export const WINTER_START = { month: 12, day: 1 } // Inclusive (local date)
export const WINTER_END = { month: 2, day: 15 }   // Inclusive (local date)
export const SNOW_STORAGE_KEY = 'miloo-snow'

export function isWinterDate(date = new Date()) {
  const m = date.getMonth() + 1
  const d = date.getDate()
  if (m === WINTER_START.month && d >= WINTER_START.day) return true
  if (m > WINTER_START.month) return true
  if (m < WINTER_END.month) return true
  if (m === WINTER_END.month && d <= WINTER_END.day) return true
  return false
}

export function getSnowPreferences() {
  if (typeof window === 'undefined') return { showToggle: true, active: false }
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) return { showToggle: false, active: false }

  const params = new URLSearchParams(window.location.search)
  const snowParam = params.get('snow')
  const inWinter = isWinterDate()

  if (snowParam === '1') return { showToggle: true, active: true }
  if (snowParam === '0') return { showToggle: true, active: false }

  let saved = null
  try { saved = window.localStorage.getItem(SNOW_STORAGE_KEY) } catch { /* ignore */ }
  if (saved === 'on') return { showToggle: true, active: true }
  if (saved === 'off') return { showToggle: true, active: false }
  return { showToggle: true, active: inWinter }
}

function hexToRgbTuple(val, fallback = '243, 234, 217') {
  if (!val) return fallback
  const s = val.trim()
  if (s.startsWith('#')) {
    const hex = s.slice(1)
    if (hex.length === 3) {
      return `${parseInt(hex[0] + hex[0], 16)}, ${parseInt(hex[1] + hex[1], 16)}, ${parseInt(hex[2] + hex[2], 16)}`
    }
    if (hex.length === 6) {
      return `${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)}`
    }
  }
  const m = s.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (m) return `${m[1]}, ${m[2]}, ${m[3]}`
  return fallback
}

// Pre-render dual-part flake sprite: faint dark halo underneath (~1.5x radius) + soft cream core
function makeFlakeSprite(coreRgb, haloColor, kind) {
  const size = kind === 'bokeh' ? 48 : kind === 'near' ? 28 : 18
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')
  const mid = size / 2

  if (kind === 'bokeh') {
    // Soft out-of-focus foreground bokeh flake with whisper of halo edge
    const halo = g.createRadialGradient(mid, mid, mid * 0.25, mid, mid, mid)
    halo.addColorStop(0, haloColor)
    halo.addColorStop(0.75, 'rgba(10, 24, 34, 0.08)')
    halo.addColorStop(1, 'rgba(10, 24, 34, 0)')
    g.fillStyle = halo
    g.fillRect(0, 0, size, size)

    const grad = g.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.85)
    grad.addColorStop(0, `rgba(${coreRgb}, 0.95)`)
    grad.addColorStop(0.42, `rgba(${coreRgb}, 0.58)`)
    grad.addColorStop(0.78, `rgba(${coreRgb}, 0.16)`)
    grad.addColorStop(1, `rgba(${coreRgb}, 0)`)
    g.fillStyle = grad
    g.fillRect(0, 0, size, size)
    return c
  }

  // 1. Faint feathered dark halo underneath (~1.5x core radius) for pale-sky readability without hard edges
  const haloR = mid
  const haloGrad = g.createRadialGradient(mid, mid, 0, mid, mid, haloR)
  haloGrad.addColorStop(0, haloColor)
  haloGrad.addColorStop(0.55, haloColor)
  haloGrad.addColorStop(1, 'rgba(10, 24, 34, 0)')
  g.fillStyle = haloGrad
  g.fillRect(0, 0, size, size)

  // 2. Soft cream core with smooth photographic falloff
  const coreR = mid * 0.72
  const coreGrad = g.createRadialGradient(mid, mid, 0, mid, mid, coreR)
  coreGrad.addColorStop(0, `rgba(${coreRgb}, 1)`)
  coreGrad.addColorStop(0.45, `rgba(${coreRgb}, 0.88)`)
  coreGrad.addColorStop(0.8, `rgba(${coreRgb}, 0.28)`)
  coreGrad.addColorStop(1, `rgba(${coreRgb}, 0)`)
  g.fillStyle = coreGrad
  g.fillRect(0, 0, size, size)

  return c
}

function createFlake(w, h, kind, isDay, randomY = true) {
  const nearScale = isDay ? 1.1 : 1.0
  if (kind === 'bokeh') {
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -22 - Math.random() * 40,
      r: 7 + Math.random() * 4, // 7-11px
      vy: 14 + Math.random() * 10,
      alpha: 0.16 + Math.random() * 0.1, // 0.16-0.26
      phase: Math.random() * Math.PI * 2,
      amp: 18 + Math.random() * 14,
      freq: 0.25 + Math.random() * 0.2,
      kind,
    }
  }
  if (kind === 'near') {
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -12 - Math.random() * 28,
      r: (2.4 + Math.random() * 2.0) * nearScale, // 2.4-4.4px (+10% on day)
      vy: 30 + Math.random() * 22,
      alpha: 0.85 + Math.random() * 0.15, // 0.85-1.0
      phase: Math.random() * Math.PI * 2,
      amp: 12 + Math.random() * 12,
      freq: 0.45 + Math.random() * 0.4,
      kind,
    }
  }
  return {
    x: Math.random() * w,
    y: randomY ? Math.random() * h : -10 - Math.random() * 24,
    r: 1.3 + Math.random() * 0.9, // 1.3-2.2px
    vy: 16 + Math.random() * 12,
    alpha: 0.6 + Math.random() * 0.25, // 0.6-0.85
    phase: Math.random() * Math.PI * 2,
    amp: 6 + Math.random() * 8,
    freq: 0.35 + Math.random() * 0.35,
    kind: 'far',
  }
}

export default function WinterSnow({ active, observeRef }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined

    let disposed = false
    let rafId = 0
    let idleId = 0
    let timerId = 0
    let resizeTimer = 0
    let mo = null
    let io = null
    let inView = true
    let tabHidden = document.hidden
    let stoppedForSession = false
    let halvedOnce = false
    let slowFrames = 0
    let lastTs = 0
    let elapsed = 0
    let width = window.innerWidth
    let height = window.innerHeight
    let currentTheme = document.documentElement.getAttribute('data-theme') || 'night'
    let sprites = { far: null, near: null, bokeh: null }
    let flakes = []

    const computeCounts = (w, h, theme) => {
      const mobile = w < 768
      const base = Math.round((w * h) / 21000)
      let clamped = Math.min(mobile ? 48 : 96, Math.max(mobile ? 26 : 42, base))
      if (theme === 'day') clamped = Math.round(clamped * 1.15) // +15% on day
      else if (theme === 'night') clamped = Math.round(clamped * 0.85) // gentler at night
      const count = halvedOnce ? Math.max(12, Math.round(clamped / 2)) : clamped
      const bokehCount = mobile ? 3 : 4
      return { count, bokehCount }
    }

    const rebuildFlakes = (scaleX = 1, scaleY = 1) => {
      const isDay = currentTheme === 'day'
      const { count, bokehCount } = computeCounts(width, height, currentTheme)
      const regular = flakes.filter((f) => f.kind !== 'bokeh')
      const bokeh = flakes.filter((f) => f.kind === 'bokeh')
      const next = []

      for (let i = 0; i < regular.length && next.length < count; i += 1) {
        const f = regular[i]
        f.x = ((f.x * scaleX) % width + width) % width
        f.y = Math.min(height + 14, f.y * scaleY)
        next.push(f)
      }
      while (next.length < count) {
        const kind = next.length % 3 === 0 ? 'near' : 'far'
        next.push(createFlake(width, height, kind, isDay, true))
      }

      const nextBokeh = []
      for (let i = 0; i < bokeh.length && nextBokeh.length < bokehCount; i += 1) {
        const f = bokeh[i]
        f.x = ((f.x * scaleX) % width + width) % width
        f.y = Math.min(height + 24, f.y * scaleY)
        nextBokeh.push(f)
      }
      while (nextBokeh.length < bokehCount) {
        nextBokeh.push(createFlake(width, height, 'bokeh', isDay, true))
      }

      flakes = [...next, ...nextBokeh]
    }

    const readThemeTokens = () => {
      currentTheme = document.documentElement.getAttribute('data-theme') || 'night'
      const cs = getComputedStyle(document.documentElement)
      const coreHex = (cs.getPropertyValue('--snow-core') || '').trim() || '#F3EAD9'
      const haloColor = (cs.getPropertyValue('--snow-halo') || '').trim() || 'rgba(10, 24, 34, 0.34)'
      const coreRgb = hexToRgbTuple(coreHex, '243, 234, 217')

      sprites = {
        far: makeFlakeSprite(coreRgb, haloColor, 'far'),
        near: makeFlakeSprite(coreRgb, haloColor, 'near'),
        bokeh: makeFlakeSprite(coreRgb, haloColor, 'bokeh'),
      }
      rebuildFlakes()
    }

    const start = () => {
      if (disposed || !canvasRef.current) return
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d', { alpha: true })
      if (!ctx) return

      const sizeCanvas = () => {
        const prevW = width || window.innerWidth
        const prevH = height || window.innerHeight
        width = window.innerWidth
        height = window.innerHeight
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        if (flakes.length) {
          rebuildFlakes(width / Math.max(1, prevW), height / Math.max(1, prevH))
        }
      }

      sizeCanvas()
      readThemeTokens()

      const tick = (ts) => {
        if (disposed || stoppedForSession || tabHidden || !inView) {
          rafId = 0
          return
        }
        const dtMs = lastTs ? Math.min(80, ts - lastTs) : 16.67
        lastTs = ts
        const dt = dtMs / 1000
        elapsed += dt

        if (dtMs > 40) {
          slowFrames += 1
          if (slowFrames >= 6) {
            slowFrames = 0
            if (!halvedOnce) {
              halvedOnce = true
              rebuildFlakes()
            } else {
              stoppedForSession = true
              ctx.clearRect(0, 0, width, height)
              rafId = 0
              return
            }
          }
        } else if (slowFrames > 0) {
          slowFrames = 0
        }

        const isDay = currentTheme === 'day'
        ctx.clearRect(0, 0, width, height)

        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i]
          f.y += f.vy * dt
          const swayX = Math.sin(elapsed * f.freq + f.phase) * f.amp
          const drawX = f.x + swayX

          if (f.y > height + f.r * 3) {
            Object.assign(f, createFlake(width, height, f.kind, isDay, false))
          }

          const sprite = sprites[f.kind] || sprites.far
          const drawR = f.kind === 'bokeh' ? f.r * 2 : f.r * 1.5
          ctx.globalAlpha = f.alpha
          ctx.drawImage(sprite, drawX - drawR, f.y - drawR, drawR * 2, drawR * 2)
        }
        ctx.globalAlpha = 1
        rafId = window.requestAnimationFrame(tick)
      }

      const ensureRunning = () => {
        if (disposed || stoppedForSession || tabHidden || !inView) return
        if (!rafId) {
          lastTs = 0
          rafId = window.requestAnimationFrame(tick)
        }
      }

      const onVisibility = () => {
        tabHidden = document.hidden
        if (tabHidden && rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        } else if (!tabHidden) {
          ensureRunning()
        }
      }

      const onResize = () => {
        if (resizeTimer) clearTimeout(resizeTimer)
        resizeTimer = setTimeout(sizeCanvas, 150)
      }

      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('resize', onResize, { passive: true })

      mo = new MutationObserver(() => {
        readThemeTokens()
        ensureRunning()
      })
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

      if (observeRef?.current && 'IntersectionObserver' in window) {
        io = new IntersectionObserver(
          (entries) => {
            inView = entries.some((e) => e.isIntersecting)
            if (!inView && rafId) {
              window.cancelAnimationFrame(rafId)
              rafId = 0
            } else if (inView) {
              ensureRunning()
            }
          },
          { threshold: 0.01 }
        )
        io.observe(observeRef.current)
      }

      ensureRunning()

      canvasRef.current._cleanupSnow = () => {
        document.removeEventListener('visibilitychange', onVisibility)
        window.removeEventListener('resize', onResize)
      }
    }

    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(start, { timeout: 1400 })
    } else {
      timerId = setTimeout(start, 450)
    }

    const canvasEl = canvasRef.current
    return () => {
      disposed = true
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId)
      if (timerId) clearTimeout(timerId)
      if (resizeTimer) clearTimeout(resizeTimer)
      if (rafId) window.cancelAnimationFrame(rafId)
      if (mo) mo.disconnect()
      if (io) io.disconnect()
      canvasEl?._cleanupSnow?.()
    }
  }, [active, observeRef])

  if (!active) return null

  return (
    <canvas
      ref={canvasRef}
      className="winter-snow-canvas"
      aria-hidden="true"
    />
  )
}
