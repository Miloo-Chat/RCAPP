// client/src/components/watercolor/Bird.jsx
//
// Hand-authored ink sparrow birds matching the reference painting.
// - On hover (desktop), tap / click, or Enter / Space on an interactive bird:
//   * Small head tilt + tiny hop (380ms, transform only, on an inner <g> so it
//     never fights the floating moon animation).
//   * Tiny drawn music note fades upward from the bird (650ms).
//   * Soft Web Audio chirp (2–4 notes, unique pitch per bird, 600ms cooldown).
// - Only the bird shape itself responds to pointer events (never blocks CTAs/text).
// - Respects prefers-reduced-motion (disables hop + note; sound still plays if unmuted).

import { useState, useEffect, useRef, useCallback } from 'react'
import { playBirdChirp } from './soundEngine'

export const BIRD_SILHOUETTES = [
  // 0: Upright alert sparrow, head looking up-left, downward tapering tail
  {
    d: 'M -2 -25 C -3 -27 -5 -27 -6.5 -25 C -8 -23 -7.5 -21 -6 -20 C -8.5 -18 -11 -13 -11 -7 C -11 -1 -8 1 -3.5 0.5 C -2.5 0.5 -2 3 -2 8 C -2 12 -3 15 -3.5 16.5 C -2.5 16.5 -1.5 14 -1 9 C -0.5 4 0 1 1.5 0.5 C 4.5 -0.5 6 -4 6 -9 C 6 -15 4 -20 0.5 -23 Z',
    beak: 'M -6.5 -24.5 L -10.5 -25 L -6.5 -22.5 Z',
    legs: 'M -3 -1.5 L -3 0 M 0.5 -1.5 L 0.5 0',
    eye: { cx: -4.5, cy: -24 },
    headCenter: '-4px -23px',
    sleepAngle: 4,
  },
  // 1: Upright alert looking right, plump chest, downward tapering tail
  {
    d: 'M 1 -25 C 2 -27 4 -27 5.5 -25 C 7 -23 6.5 -21 5 -20 C 7.5 -18 10 -13 10 -7 C 10 -1 7 1 2.5 0.5 C 1.5 0.5 1 3 0.5 8 C 0 12 -1 15 -1.5 16.5 C -0.5 16.5 0.5 14 1.5 9 C 2 4 2.5 1 0 0.5 C -3 -0.5 -5.5 -4 -5.5 -9 C -5.5 -15 -3.5 -20 0 -23 Z',
    beak: 'M 5.5 -24.5 L 9.5 -24 L 5.5 -22.5 Z',
    legs: 'M -0.5 -1.5 L -0.5 0 M 2 -1.5 L 2 0',
    eye: { cx: 3.5, cy: -24 },
    headCenter: '3px -23px',
    sleepAngle: -4,
  },
  // 2: Hunched and leaning forward with tail flicked UP to the right
  {
    d: 'M -3 -19 C -4.5 -20.5 -6.5 -20 -8 -18.5 C -9.5 -17 -9 -15 -7.5 -14 C -10 -11 -10.5 -6 -9.5 -1 C -8.5 3 -6.5 4.5 -3.5 3.5 C -2.5 3 -1.5 3.5 -1 4 C -0.5 4.5 0.5 4.5 1 3.5 C 2 2 3.5 1 4.5 -1 C 5.5 -3 6 -5.5 6.5 -9 C 7.5 -11 11 -15 15.5 -19.5 C 17.5 -21.5 18.5 -22 18 -22.5 C 17.5 -23 16 -22 12 -19 C 8.5 -16 6.5 -13.5 5 -13.5 C 3 -13.5 1.5 -15.5 0.5 -17.5 C -0.5 -19 -1.5 -19.5 -3 -19 Z',
    beak: 'M -7.5 -18 L -11 -17.5 L -7 -16 Z',
    legs: 'M -4 -1.5 L -4 0 M 0 -1.5 L 0 0',
    eye: { cx: -5, cy: -17 },
    headCenter: '-5px -17px',
    sleepAngle: 4,
  },
  // 3: Tall and thin upright sparrow in center
  {
    d: 'M 0 -28 C 1.5 -29.5 3.5 -29 4.5 -27.5 C 5.5 -26 5 -24.5 4 -23 C 5.5 -20 6 -15 5.5 -10 C 5 -5 4 0 2 0.5 C 1.5 3 1.5 8 1.2 13 C 1 15.5 -0.2 16.5 -0.8 16.5 C -1.4 16.5 -1.5 15 -1.2 12 C -1 7 -1.5 2.5 -2.5 0.5 C -4 0 -4.5 -6 -4.5 -11 C -4.5 -16 -3 -24 -1.5 -27.5 Z',
    beak: 'M 4.5 -27.5 L 8 -27 L 4 -25 Z',
    legs: 'M -1.5 -1.5 L -1.5 0 M 1.5 -1.5 L 1.5 0',
    eye: { cx: 2.5, cy: -26.5 },
    headCenter: '2px -26px',
    sleepAngle: -3,
  },
  // 4: Leaning right, alert posture
  {
    d: 'M 2 -24 C 3.5 -25 5.5 -24.5 6.5 -23 C 7.5 -21.5 7 -20 5.5 -18.5 C 7.5 -15 9 -10 8.5 -5 C 8 0 6 1 4.5 0.5 C 4 3 4.5 8 5 13 C 5.5 16 4.2 17 3.5 16.5 C 2.8 16 1.8 13 1.2 9 C 0.6 5 0 1 -1.5 0.5 C -3.5 0 -5 -6 -4.8 -11 C -4.5 -17 -2 -22.5 0.5 -24 Z',
    beak: 'M 6.5 -23 L 10.5 -22.5 L 6.5 -21 Z',
    legs: 'M 0 -1.5 L 0 0 M 3.5 -1.5 L 3.5 0',
    eye: { cx: 4.5, cy: -22 },
    headCenter: '4px -22px',
    sleepAngle: -4,
  },
  // 5: Singing / looking up-right, arched back, tapered tail
  {
    d: 'M 3 -26 C 4.5 -27 7 -26.5 8 -24.5 C 9 -22.5 8.5 -21 7 -19.5 C 8.5 -16 10 -11 9.5 -5 C 9 0 7.5 1 5.5 0.5 C 5 4 5 9 5.5 14 C 6 17 4.8 17.5 4 16.5 C 3.5 15.5 3 13 2.5 11 C 2 13 1.5 15.5 1 16.5 C 0.2 17.5 -0.8 17 -0.5 15 C 0.5 10 1 5 0.5 0.5 C -1.5 0 -4 -2 -5 -6 C -6.5 -10 -6.5 -15 -5 -19 C -3.5 -24 0 -26.5 2 -26 Z',
    beak: 'M 8 -24.5 L 12.5 -24.5 L 8 -22.5 Z',
    legs: 'M -0.5 -1.5 L -0.5 0 M 3 -1.5 L 3 0',
    eye: { cx: 5.5, cy: -23.5 },
    headCenter: '5px -23px',
    sleepAngle: -5,
  },
  // 6: Upright sparrow just past the sun
  {
    d: 'M -0.5 -25 C 1 -26.5 3 -26 4 -24.5 C 5 -23 4.8 -21.5 3.5 -20 C 5.5 -17 7 -12 6.5 -6 C 6 0 4.5 1 3 0.5 C 2.5 3 2.5 8 2 13 C 1.8 15.5 0.6 16.5 0 16 C -0.5 15.5 -0.5 13 -0.2 9 C 0 5 -0.5 1 -2 0.5 C -4 -0.5 -5.5 -5.5 -5 -11.5 C -4.5 -17 -2.5 -23.5 -1 -24.5 Z',
    beak: 'M 4 -24.5 L 8 -24 L 4 -22 Z',
    legs: 'M -1 -1.5 L -1 0 M 2 -1.5 L 2 0',
    eye: { cx: 2, cy: -23 },
    headCenter: '2px -23px',
    sleepAngle: -3,
  },
  // 7: Lower wire left companion, facing RIGHT
  {
    d: 'M 0 -26 C 1.8 -27.5 4 -27 5.5 -25 C 7 -23 6.5 -21 5 -19.5 C 7.2 -16 8.5 -10 7.8 -4 C 7 1.5 5.5 1.5 3.5 0.5 C 3 4 3 9 2.8 14 C 2.5 16.5 1.3 17 0.6 16.5 C -0.1 16 -0.2 13.5 0 10 C 0.2 5 -0.5 1 -2.5 0.5 C -4.8 0 -6.5 -6 -6 -12 C -5.5 -18 -3.5 -24 -1 -25.5 Z',
    beak: 'M 5.5 -25 L 9.5 -24.5 L 5.5 -22.5 Z',
    legs: 'M -1 -1.5 L -1 0 M 2.5 -1.5 L 2.5 0',
    eye: { cx: 3.5, cy: -23.5 },
    headCenter: '3px -23px',
    sleepAngle: -4,
  },
  // 8: Lower wire right companion, facing LEFT
  {
    d: 'M 0 -25 C -1.8 -26.5 -4 -26 -5.5 -24 C -7 -22 -6.5 -20 -5 -18.5 C -7.2 -15 -8.5 -9 -7.8 -3 C -7 1.5 -5.5 1.5 -3.5 0.5 C -3 4 -3 9 -2.8 14 C -2.5 16.5 -1.3 17 -0.6 16.5 C 0.1 16 0.2 13.5 0 10 C -0.2 5 0.5 1 2.5 0.5 C 4.8 0 6.5 -6 6 -12 C 5.5 -18 3.5 -23.5 1 -24.5 Z',
    beak: 'M -5.5 -24 L -9.5 -23.5 L -5.5 -21.5 Z',
    legs: 'M -2 -1.5 L -2 0 M 1 -1.5 L 1 0',
    eye: { cx: -3.5, cy: -22.5 },
    headCenter: '-3px -22px',
    sleepAngle: 4,
  },
]

export const BIRD_POSES = BIRD_SILHOUETTES

export default function Bird({
  id,
  x,
  y,
  scale = 1,
  color = '#1A1A1A',
  isAsleep = false,
  isNight = false,
  mousePos = null,
  onDipWire = null,
  wireAngle = 0,
  svgBoundsRef = null,
  interactive = false,
}) {
  const [headAngle, setHeadAngle] = useState(0)
  const [isBlinking, setIsBlinking] = useState(false)
  const [chirpTick, setChirpTick] = useState(0)
  const [showNote, setShowNote] = useState(false)
  const noteTimerRef = useRef(null)
  const lastTriggerRef = useRef(0)

  const bird = BIRD_SILHOUETTES[id] || BIRD_SILHOUETTES[0]

  useEffect(() => () => {
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
  }, [])

  // Calm idle blinks & slight head turns
  useEffect(() => {
    if (isAsleep) return
    const blinkTimer = setInterval(() => {
      if (Math.random() < 0.25) {
        setIsBlinking(true)
        setTimeout(() => setIsBlinking(false), 140)
      }
    }, 4800 + (id % 5) * 900)
    const headTimer = setInterval(() => {
      if (Math.random() < 0.3) {
        const angle = (Math.random() - 0.5) * 8
        setHeadAngle(angle)
        setTimeout(() => setHeadAngle(0), 1200 + Math.random() * 800)
      }
    }, 4600 + (id % 6) * 950)
    return () => {
      clearInterval(blinkTimer)
      clearInterval(headTimer)
    }
  }, [id, isAsleep])

  // Gentle head tilt toward cursor proximity
  useEffect(() => {
    if (!mousePos || isAsleep || typeof window === 'undefined') return
    let birdScreenX = (x / 1440) * window.innerWidth
    let birdScreenY = (y / 450) * window.innerHeight
    const svgEl = svgBoundsRef?.current
    if (svgEl) {
      const rect = svgEl.getBoundingClientRect()
      const vb = svgEl.viewBox?.baseVal
      if (vb && vb.width > 0 && vb.height > 0 && rect.width > 0 && rect.height > 0) {
        const s = Math.min(rect.width / vb.width, rect.height / vb.height)
        const offsetX = (rect.width - vb.width * s) / 2
        const offsetY = (rect.height - vb.height * s) / 2
        birdScreenX = rect.left + offsetX + (x - vb.x) * s
        birdScreenY = rect.top + offsetY + (y - vb.y) * s
      }
    }
    const dist = Math.hypot(mousePos.x - birdScreenX, mousePos.y - birdScreenY)
    if (dist < 90) {
      const dx = mousePos.x - birdScreenX
      setHeadAngle(Math.max(-10, Math.min(10, dx * 0.16)))
    }
  }, [mousePos, x, y, isAsleep, svgBoundsRef])

  // Hover / tap / click / Enter / Space reaction + soft chirp (600ms cooldown)
  const triggerChirp = useCallback((fromGesture = false) => {
    if (!interactive) return
    const now = Date.now()
    if (now - lastTriggerRef.current < 600) return
    lastTriggerRef.current = now

    playBirdChirp(id, { fromGesture })
    onDipWire?.(1.4)

    setChirpTick((t) => t + 1)
    setShowNote(true)
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    noteTimerRef.current = setTimeout(() => setShowNote(false), 680)
  }, [id, interactive, onDipWire])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      triggerChirp(true)
    }
  }, [triggerChirp])

  // Night silhouette stays crisp on the moon: #080B18 with faint cream rim
  const birdColor = color || (isNight ? '#080B18' : '#1A1A1A')
  const birdRimColor = isNight ? 'rgba(228, 232, 243, 0.48)' : 'none'
  const rimWidth = isNight ? 0.9 : 0

  const sleepHunchStyle = isAsleep ? 'scale(0.97, 0.90) translateY(1.5px)' : ''
  const effectiveHeadAngle = isAsleep ? (bird.sleepAngle || -4) : headAngle
  const noteColor = isNight ? '#F28B74' : '#B83A1B'

  return (
    <g
      className={`ink-bird bird-${id} ${isAsleep ? 'bird-asleep' : ''} ${interactive ? 'bird-interactive' : ''}`}
      filter="url(#ink-nib-tooth)"
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? 'Bird, press to hear it chirp' : undefined}
      onPointerEnter={interactive ? (e) => { if (e.pointerType === 'mouse') triggerChirp(false) } : undefined}
      onClick={interactive ? () => triggerChirp(true) : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      style={{
        transform: `translate(${x}px, ${y}px) rotate(${wireAngle}deg) scale(${scale}) ${sleepHunchStyle}`,
        transition: 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)',
        pointerEvents: interactive ? 'auto' : 'none',
        outline: 'none',
      }}
    >
      {/* Generous invisible hit circle only on the bird itself */}
      {interactive && (
        <circle cx="0" cy="-12" r="20" fill="transparent" />
      )}

      {/* Floating drawn music note (positioned via outer <g> so CSS transform won't overwrite translate) */}
      {showNote && (
        <g transform="translate(8, -32)" style={{ pointerEvents: 'none' }} aria-hidden="true">
          <g key={`note-${chirpTick}`} className="bird-chirp-note">
            <path
              d="M 2 9 L 2 1 L 8 -0.5 L 8 7.5"
              fill="none"
              stroke={noteColor}
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="0.6" cy="9.2" r="1.9" fill={noteColor} />
            <circle cx="6.6" cy="7.7" r="1.9" fill={noteColor} />
          </g>
        </g>
      )}

      {/* Inner reaction layer (chirp hop/tilt doesn't fight floating moon animation) */}
      <g
        key={chirpTick > 0 && showNote ? `chirp-${chirpTick}` : 'rest'}
        className={
          showNote
            ? 'bird-chirp-react'
            : (!isAsleep ? `bird-idle-${id % 9}` : undefined)
        }
      >
        <path
          d={bird.d}
          fill={birdColor}
          stroke={birdRimColor}
          strokeWidth={rimWidth}
          strokeLinejoin="round"
          style={{ paintOrder: 'stroke fill' }}
        />

        {bird.legs && (
          <path
            d={bird.legs}
            stroke={birdColor}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        )}

        <g
          style={{
            transformOrigin: bird.headCenter || '0px -22px',
            transform: `rotate(${effectiveHeadAngle}deg)`,
            transition: 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
        >
          {bird.beak && (
            <path
              d={bird.beak}
              fill={birdColor}
              stroke={birdRimColor}
              strokeWidth={isNight ? 0.8 : 0}
              strokeLinejoin="round"
              style={{ paintOrder: 'stroke fill' }}
            />
          )}

          {!isAsleep && !isBlinking && bird.eye && (
            <circle
              cx={bird.eye.cx}
              cy={bird.eye.cy}
              r="0.55"
              fill={isNight ? 'rgba(255, 255, 255, 0.78)' : '#ffffff'}
            />
          )}
        </g>
      </g>
    </g>
  )
}
