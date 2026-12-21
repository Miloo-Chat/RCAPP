// client/src/components/WallpaperStage.jsx
//
// Full-bleed photographic wallpaper stage with two stacked layers for smooth
// 600ms opacity-only crossfade (instant under prefers-reduced-motion).
// - Only the active mode's image loads initially (LCP element, fetchpriority="high").
// - The other two modes load on idle (requestIdleCallback) or when triggered by hover/focus.
// - Real <img> inside <picture> (AVIF + WebP srcset, 1672x941 intrinsic size, zero CLS).

import { useEffect, useRef, useState } from 'react'
import { MODES } from '../context/AtmosphereContext'

export function getAvifSrcSet(mode) {
  return [
    `/wallpapers/${mode}-640.avif 640w`,
    `/wallpapers/${mode}-960.avif 960w`,
    `/wallpapers/${mode}-1280.avif 1280w`,
    `/wallpapers/${mode}-1672.avif 1672w`,
  ].join(', ')
}

export function getWebpSrcSet(mode) {
  return [
    `/wallpapers/${mode}-640.webp 640w`,
    `/wallpapers/${mode}-960.webp 960w`,
    `/wallpapers/${mode}-1280.webp 1280w`,
    `/wallpapers/${mode}-1672.webp 1672w`,
  ].join(', ')
}

const preloadedSet = new Set()
export function preloadWallpaperMode(mode) {
  if (typeof document === 'undefined' || !mode || preloadedSet.has(mode)) return
  preloadedSet.add(mode)
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'image'
  link.type = 'image/avif'
  link.setAttribute('imagesrcset', getAvifSrcSet(mode))
  link.setAttribute('imagesizes', '100vw')
  document.head.appendChild(link)
}

export function preloadOtherWallpapers(activeMode) {
  MODES.forEach((m) => {
    if (m !== activeMode) preloadWallpaperMode(m)
  })
}

export default function WallpaperStage({ mode, scrollYRef }) {
  const [layers, setLayers] = useState(() => ({ current: mode, prev: null, fading: false }))
  const timerRef = useRef(null)
  const stageRef = useRef(null)

  // Mark active mode as already requested so idle preload skips it
  useEffect(() => {
    preloadedSet.add(mode)
  }, [mode])

  // Idle-load the other two wallpapers after first paint
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const loadRest = () => preloadOtherWallpapers(mode)
    let idleId = 0
    let timeoutId = 0
    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(loadRest, { timeout: 2600 })
    } else {
      timeoutId = setTimeout(loadRest, 1800)
    }
    return () => {
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId)
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [mode])

  // Trigger 600ms opacity crossfade when mode changes (instant under reduced motion)
  useEffect(() => {
    setLayers((prev) => {
      if (prev.current === mode) return prev
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (reduced) {
        return { current: mode, prev: null, fading: false }
      }
      return { current: mode, prev: prev.current, fading: true }
    })

    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setLayers((prev) => ({ current: prev.current, prev: null, fading: false }))
    }, 640)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [mode])

  // Gentle fade of wallpaper scrim as the user scrolls past the hero
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const el = stageRef.current
    if (!el) return undefined
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        const y = window.scrollY || 0
        const vh = window.innerHeight || 900
        const p = Math.min(1, Math.max(0, y / (vh * 0.72)))
        el.style.setProperty('--hero-scroll-fade', p.toFixed(3))
        if (scrollYRef) scrollYRef.current = y
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [scrollYRef])

  return (
    <div ref={stageRef} className="wallpaper-stage" aria-hidden="true">
      {layers.prev && (
        <picture
          key={`prev-${layers.prev}`}
          className="wallpaper-layer is-prev"
          data-wallpaper={layers.prev}
        >
          <source type="image/avif" srcSet={getAvifSrcSet(layers.prev)} sizes="100vw" />
          <source type="image/webp" srcSet={getWebpSrcSet(layers.prev)} sizes="100vw" />
          <img
            src={`/wallpapers/${layers.prev}-1280.webp`}
            alt=""
            width={1672}
            height={941}
            decoding="async"
            className="wallpaper-img"
          />
        </picture>
      )}

      <picture
        key={`cur-${layers.current}`}
        className={`wallpaper-layer is-current${layers.fading ? ' is-crossfading' : ''}`}
        data-wallpaper={layers.current}
      >
        <source type="image/avif" srcSet={getAvifSrcSet(layers.current)} sizes="100vw" />
        <source type="image/webp" srcSet={getWebpSrcSet(layers.current)} sizes="100vw" />
        <img
          src={`/wallpapers/${layers.current}-1280.webp`}
          alt=""
          width={1672}
          height={941}
          decoding="async"
          fetchPriority="high"
          className="wallpaper-img"
        />
      </picture>

      {/* Legibility scrims (per mode via CSS variables) */}
      <div className="wallpaper-scrim wallpaper-scrim-desktop" />
      <div className="wallpaper-scrim wallpaper-scrim-mobile" />
      {/* Smooth below-the-fold fade into --deep */}
      <div className="wallpaper-scroll-veil" />
    </div>
  )
}
