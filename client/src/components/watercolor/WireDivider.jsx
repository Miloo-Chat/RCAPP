// client/src/components/watercolor/WireDivider.jsx
//
// Full-width hand-drawn style sagging wire divider with 1-2 two-tone perched birds.
// Uses quadratic Bezier M0,y0 Q500,y1 1000,y2 inside viewBox="0 0 1000 64" with
// preserveAspectRatio="none" and vectorEffect="non-scaling-stroke".
// Because the control point x=500 sits at exact midpoint, x(t) is strictly linear at
// every viewport width so birds positioned via wireY(t) rest on the wire within <= 1px.

import { useCallback, useState } from 'react'
import { attachAudioUnlockListeners, playBirdChirp } from './soundEngine'

const VIEW_H = 64

// 4 distinct wire + perched bird variants (rotate so neighboring dividers never match)
export const WIRE_VARIANTS = [
  {
    y0: 36, y1: 58, y2: 32,
    birds: [
      { t: 0.72, size: 32, flip: false, delay: 0.8, dur: 7.4 },
    ],
  },
  {
    y0: 32, y1: 56, y2: 38,
    birds: [
      { t: 0.24, size: 30, flip: true, delay: 2.1, dur: 8.6 },
      { t: 0.78, size: 28, flip: false, delay: 4.3, dur: 6.9 },
    ],
  },
  {
    y0: 38, y1: 60, y2: 30,
    birds: [
      { t: 0.61, size: 34, flip: false, delay: 1.4, dur: 9.2 },
      { t: 0.68, size: 28, flip: true, delay: 3.7, dur: 7.8 },
    ],
  },
  {
    y0: 34, y1: 54, y2: 36,
    birds: [
      { t: 0.34, size: 32, flip: false, delay: 0.4, dur: 8.1 },
    ],
  },
]

export function getWireY(t, y0, y1, y2) {
  const u = 1 - t
  return u * u * y0 + 2 * u * t * y1 + t * t * y2
}

// Reusable side-view songbird SVG (feet precisely at y=29.5 in 32x32 viewBox)
function PerchedBirdSvg({ size, flip, delay, dur, onChirp }) {
  return (
    <span
      className="wire-bird-btn"
      onClick={onChirp}
      onMouseEnter={() => {
        if (
          typeof window !== 'undefined' &&
          window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
        ) {
          onChirp(false)
        }
      }}
      style={{
        width: `${size}px`,
        height: `${size}px`,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        className="wire-bird-svg"
        style={{
          transform: flip ? 'scaleX(-1)' : undefined,
        }}
        aria-hidden="true"
      >
        <g
          className="wire-bird-body-group"
          style={{
            '--tilt-delay': `${delay}s`,
            '--tilt-dur': `${dur}s`,
          }}
        >
          {/* Tail pointing gently down behind feet */}
          <path d="M12.5 23.2 L8.2 30.8 L11.4 30.8 L15.2 24.4 Z" fill="var(--bird-back)" />
          {/* Two-tone body: back & belly */}
          <path
            d="M11.6 22.8 C10.6 17.5 13.4 13 17.8 12.6 C20.4 12.3 22.6 14.5 22.4 17.8 C22.1 21.8 18.8 25.0 14.2 25.2 C12.8 25.2 11.9 24.3 11.6 22.8 Z"
            fill="var(--bird-back)"
            stroke="var(--bird-rim)"
            strokeWidth="0.9"
          />
          <path
            d="M15.8 16.4 C18.2 15.6 21.4 16.6 21.7 19.2 C21.9 21.6 19.6 24.4 15.6 24.7 C14.9 22.2 14.9 18.8 15.8 16.4 Z"
            fill="var(--bird-belly)"
          />
          {/* Head + beak + tiny eye */}
          <g className="wire-bird-head">
            <circle cx="19.8" cy="11.8" r="3.9" fill="var(--bird-back)" stroke="var(--bird-rim)" strokeWidth="0.8" />
            <path d="M23.1 10.9 L26.9 11.8 L23.1 12.8 Z" fill="var(--bird-back)" />
            <circle cx="20.9" cy="11.1" r="0.7" fill="var(--bird-belly)" />
          </g>
        </g>
        {/* Legs/feet grounded at exact y=29.5 (matches bottom anchor) */}
        <path d="M14.9 24.8 L14.5 29.5 M18.1 24.8 L17.9 29.5" stroke="var(--bird-back)" strokeWidth="1.35" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export default function WireDivider({ variant = 0, className = '', config = null, viewHeight = VIEW_H }) {
  const cfg = config || WIRE_VARIANTS[Math.abs(variant) % WIRE_VARIANTS.length]
  const [notes, setNotes] = useState([])

  const handleChirp = useCallback((birdIdx, fromGesture = true) => {
    attachAudioUnlockListeners()
    const played = playBirdChirp((variant * 2 + birdIdx) % 9, { fromGesture })
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if ((played || fromGesture) && !reduced) {
      const id = Date.now() + Math.random()
      setNotes((prev) => [...prev.slice(-3), { id, birdIdx }])
      setTimeout(() => {
        setNotes((prev) => prev.filter((n) => n.id !== id))
      }, 900)
    }
  }, [variant])

  return (
    <div
      className={`wire-divider ${className}`.trim()}
      data-wire-variant={variant % WIRE_VARIANTS.length}
      data-y0={cfg.y0}
      data-y1={cfg.y1}
      data-y2={cfg.y2}
      aria-hidden="true"
    >
      <svg
        className="wire-divider-svg"
        viewBox={`0 0 1000 ${viewHeight}`}
        preserveAspectRatio="none"
      >
        <path
          d={`M0,${cfg.y0} Q500,${cfg.y1} 1000,${cfg.y2}`}
          fill="none"
          stroke="var(--wire)"
          strokeWidth="1.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {cfg.birds.map((b, idx) => {
        const yPct = (getWireY(b.t, cfg.y0, cfg.y1, cfg.y2) / viewHeight) * 100
        const footOffsetPct = (29.5 / 32) * 100
        const activeNotes = notes.filter((n) => n.birdIdx === idx)
        return (
          <span
            key={idx}
            className="wire-bird-anchor"
            data-bird-t={b.t}
            style={{
              left: `${b.t * 100}%`,
              top: `${yPct}%`,
              transform: `translate(-50%, -${footOffsetPct}%)`,
            }}
          >
            <PerchedBirdSvg
              size={b.size}
              flip={b.flip}
              delay={b.delay}
              dur={b.dur}
              onChirp={(isGesture = true) => handleChirp(idx, isGesture !== false)}
            />
            {activeNotes.map((n) => (
              <svg
                key={n.id}
                className="wire-bird-note"
                width="12"
                height="12"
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
            ))}
          </span>
        )
      })}
    </div>
  )
}
