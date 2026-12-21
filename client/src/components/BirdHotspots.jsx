// client/src/components/BirdHotspots.jsx
//
// Invisible circular <button> hotspots glued to the 6 painted birds in each wallpaper.
// Computes the EXACT rendered image rectangle using ResizeObserver so hotspots stay
// locked to every bird at every viewport size (320px..1920px+, portrait & landscape),
// including the cropped mobile top-73svh / 75% horizontal anchor layout.

import { useCallback, useEffect, useRef, useState } from 'react'
import { attachAudioUnlockListeners, playBirdChirp } from './watercolor/soundEngine'

const NATURAL_W = 1672
const NATURAL_H = 941
const IMG_RATIO = NATURAL_W / NATURAL_H

// Visually verified coordinates (% of the 1672x941 painted image)
const BIRD_COORDS = {
  day: [
    { x: 47.8, y: 40.5 },
    { x: 54.2, y: 44.8 },
    { x: 69.1, y: 51.0 },
    { x: 75.3, y: 52.3 },
    { x: 87.7, y: 56.5 },
    { x: 94.6, y: 58.6 },
  ],
  twilight: [
    { x: 47.8, y: 40.5 },
    { x: 54.2, y: 44.8 },
    { x: 69.1, y: 51.0 },
    { x: 75.3, y: 52.3 },
    { x: 87.7, y: 56.5 },
    { x: 94.6, y: 58.6 },
  ],
  night: [
    { x: 48.0, y: 39.7 },
    { x: 54.5, y: 43.8 },
    { x: 69.4, y: 48.6 },
    { x: 75.7, y: 51.6 },
    { x: 87.8, y: 55.5 },
    { x: 94.4, y: 57.6 },
  ],
}

function isMobileWallpaperLayout(vw, vh) {
  return vw <= 850 || vw / Math.max(1, vh) <= 11 / 10
}

function computeRenderedRect(containerW, containerH) {
  const mobile = isMobileWallpaperLayout(containerW, containerH)
  const boxW = containerW
  // Matches CSS .wallpaper-img: 100% height on desktop, 73% height on mobile/portrait
  const boxH = mobile ? containerH * 0.73 : containerH
  const posX = mobile ? 0.75 : 0.5
  const posY = mobile ? 0.0 : 0.5

  const boxRatio = boxW / Math.max(1, boxH)
  let renderW
  let renderH
  if (boxRatio > IMG_RATIO) {
    renderW = boxW
    renderH = boxW / IMG_RATIO
  } else {
    renderH = boxH
    renderW = boxH * IMG_RATIO
  }

  const offsetX = (boxW - renderW) * posX
  const offsetY = (boxH - renderH) * posY
  return { left: offsetX, top: offsetY, width: renderW, height: renderH }
}

export default function BirdHotspots({ mode }) {
  const containerRef = useRef(null)
  const [rect, setRect] = useState({ left: 0, top: 0, width: 1440, height: 900 })
  const [fx, setFx] = useState([])
  const fxIdRef = useRef(0)
  const timersRef = useRef([])
  const debug =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debugBirds') === '1'

  useEffect(() => {
    attachAudioUnlockListeners()
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t))
      timersRef.current = []
    }
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof window === 'undefined') return undefined

    const update = () => {
      const w = el.clientWidth || window.innerWidth
      const h = el.clientHeight || window.innerHeight
      setRect(computeRenderedRect(w, h))
    }

    update()
    let ro = null
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(update)
      ro.observe(el)
    }
    window.addEventListener('resize', update, { passive: true })
    window.addEventListener('orientationchange', update, { passive: true })
    return () => {
      if (ro) ro.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  const triggerChirp = useCallback((idx, fromGesture = false) => {
    const played = playBirdChirp(idx, { fromGesture })
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    // Show soft ring + floating music note even if muted state skips audio? No, only when chirp plays OR user explicitly clicked/tapped
    if ((played || fromGesture) && !reduced) {
      const id = (fxIdRef.current += 1)
      setFx((prev) => [...prev.slice(-5), { id, idx }])
      const timer = setTimeout(() => {
        setFx((prev) => prev.filter((item) => item.id !== id))
      }, 950)
      timersRef.current.push(timer)
    }
  }, [])

  const birds = BIRD_COORDS[mode] || BIRD_COORDS.night

  return (
    <div
      ref={containerRef}
      className="bird-hotspots-layer"
      aria-label="Painted birds on the wire"
    >
      <div
        className="bird-hotspots-frame"
        style={{
          transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
        }}
      >
        {birds.map((b, idx) => {
          const activeFx = fx.filter((item) => item.idx === idx)
          return (
            <div
              key={`${mode}-${idx}`}
              className="bird-hotspot-anchor"
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
            >
              <button
                type="button"
                className={`bird-hotspot-btn${debug ? ' is-debug' : ''}`}
                aria-label="Bird, press to hear it chirp"
                onMouseEnter={() => {
                  if (
                    typeof window !== 'undefined' &&
                    window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
                  ) {
                    triggerChirp(idx, false)
                  }
                }}
                onClick={() => triggerChirp(idx, true)}
              />
              {activeFx.map((item) => (
                <span key={item.id} className="bird-chirp-fx" aria-hidden="true">
                  <span className="bird-chirp-ring" />
                  <svg
                    className="bird-chirp-note"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 18V5l12-2v13" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="18" cy="16" r="3" />
                  </svg>
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
