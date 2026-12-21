// client/src/components/HeadlineRotator.jsx
//
// Calm poetic hero headline rotator with smooth word-by-word stagger.
// All phrases stack in a single bottom-anchored CSS grid cell so nothing below ever shifts.
// Phrase 12 ("No faces. No names. / Just you and a stranger.") was intentionally dropped
// because ChatRoom.jsx still contains camera permission copy and <video> elements
// (even though gated behind VIDEO_CHAT_ENABLED = false).

import { useEffect, useRef, useState } from 'react'
import { isStillSupported } from '../utils/stillFont'

export const HEADLINE_PHRASES = [
  ['It starts', 'with a hello.'],
  ['A stranger today.', 'A story tomorrow.'],
  ['Different lives.', 'One conversation.'],
  ['Under the same sky,', "we're not so far apart."],
  ['The world is closer', 'than you think.'],
  ['A little less silence.', 'A little more human.'],
  ['Somewhere between', 'strangers and friends.'],
  ['Two strangers.', 'One little moment.'],
  ['Meet a', 'real stranger.'],
  ['Strangers.', 'Not for long.'],
  ['Talk to', 'someone real.'],
]

export const START_DELAY_MS = 4000
export const HOLD_MS = 3800
export const TRANSITION_TOTAL_MS = 1200 // out + beat + in => 3800 + 1200 = 5000ms cadence
export const OUT_BASE_MS = 260
export const OUT_STAGGER_MS = 28
export const BEAT_MS = 140
export const TOTAL_LOOPS = 2

const MAX_STEPS = TOTAL_LOOPS * HEADLINE_PHRASES.length

export function getPhraseTier(lines) {
  const joined = lines.join(' ')
  if (joined === 'Talk to someone real.') return 'tier-m' // lowered 1 tier to clear bird 0
  const longest = Math.max(...lines.map((l) => l.length))
  if (longest <= 13) return 'tier-l'
  if (longest <= 19) return 'tier-m'
  return 'tier-s'
}

export function getPhraseFontClass(lines) {
  return isStillSupported(lines.join(' ')) ? 'still' : 'is-fallback-sans'
}

function countWords(lines) {
  return lines.reduce((sum, l) => sum + l.split(' ').length, 0)
}

export default function HeadlineRotator() {
  const [activeIndex, setActiveIndex] = useState(0)
  // 'idle' = first paint (zero animation, instant LCP), 'in' = entering, 'out' = exiting
  const [phase, setPhase] = useState('idle')
  const rootRef = useRef(null)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined

    let disposed = false
    let started = false
    let transitioning = false
    let timerId = 0
    let startFallbackId = 0
    let idleId = 0
    let step = 0
    let remaining = START_DELAY_MS
    let timerStart = 0

    const pauseState = {
      hover: false,
      focus: false,
      hidden: document.hidden,
      blur: !document.hasFocus(),
    }

    const isPaused = () =>
      pauseState.hover || pauseState.focus || pauseState.hidden || pauseState.blur

    const clearHoldTimer = () => {
      if (timerId && !transitioning) {
        clearTimeout(timerId)
        timerId = 0
        if (timerStart) {
          remaining = Math.max(250, remaining - (Date.now() - timerStart))
          timerStart = 0
        }
      }
    }

    const scheduleHold = () => {
      if (disposed || !started || transitioning || step >= MAX_STEPS || isPaused() || timerId) return
      timerStart = Date.now()
      timerId = window.setTimeout(() => {
        timerId = 0
        timerStart = 0
        if (disposed || step >= MAX_STEPS || isPaused()) return
        runTransition()
      }, remaining)
    }

    const runTransition = () => {
      transitioning = true
      const currentIdx = step % HEADLINE_PHRASES.length
      const nextStep = step + 1
      const nextIdx = nextStep % HEADLINE_PHRASES.length
      const outDuration = Math.min(520, OUT_BASE_MS + countWords(HEADLINE_PHRASES[currentIdx]) * OUT_STAGGER_MS)
      const inSettleMs = Math.max(300, TRANSITION_TOTAL_MS - outDuration - BEAT_MS)

      setPhase('out')

      timerId = window.setTimeout(() => {
        if (disposed) return
        timerId = window.setTimeout(() => {
          if (disposed) return
          step = nextStep
          setActiveIndex(nextIdx)
          setPhase('in')
          timerId = window.setTimeout(() => {
            if (disposed) return
            transitioning = false
            timerId = 0
            if (step < MAX_STEPS) {
              remaining = HOLD_MS
              if (!isPaused()) scheduleHold()
            }
          }, inSettleMs)
        }, BEAT_MS)
      }, outDuration)
    }

    const syncPause = () => {
      if (isPaused()) clearHoldTimer()
      else scheduleHold()
    }

    const pauseZone = rootRef.current?.closest('.hero-copy') || rootRef.current
    const onMouseEnter = () => { pauseState.hover = true; syncPause() }
    const onMouseLeave = () => { pauseState.hover = false; syncPause() }
    const onFocusIn = () => { pauseState.focus = true; syncPause() }
    const onFocusOut = () => { pauseState.focus = false; syncPause() }
    const onVisibility = () => { pauseState.hidden = document.hidden; syncPause() }
    const onBlur = () => { pauseState.blur = true; syncPause() }
    const onFocus = () => { pauseState.blur = false; syncPause() }

    pauseZone?.addEventListener('mouseenter', onMouseEnter)
    pauseZone?.addEventListener('mouseleave', onMouseLeave)
    pauseZone?.addEventListener('focusin', onFocusIn)
    pauseZone?.addEventListener('focusout', onFocusOut)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)

    const beginAfterReady = () => {
      if (disposed || started) return
      const fontsReady = document.fonts?.ready ? document.fonts.ready : Promise.resolve()
      fontsReady.then(() => {
        if (disposed || started) return
        started = true
        remaining = START_DELAY_MS
        scheduleHold()
      })
    }

    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(beginAfterReady, { timeout: 1500 })
    } else {
      startFallbackId = window.setTimeout(beginAfterReady, 400)
    }

    return () => {
      disposed = true
      if (timerId) clearTimeout(timerId)
      if (startFallbackId) clearTimeout(startFallbackId)
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId)
      pauseZone?.removeEventListener('mouseenter', onMouseEnter)
      pauseZone?.removeEventListener('mouseleave', onMouseLeave)
      pauseZone?.removeEventListener('focusin', onFocusIn)
      pauseZone?.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  return (
    <h1 ref={rootRef} className="hero-title hero-rotator-h1">
      <span className="sr-only">It starts with a hello.</span>
      <span className="headline-rotator" aria-hidden="true">
        {HEADLINE_PHRASES.map((lines, idx) => {
          const isActive = idx === activeIndex
          const tier = getPhraseTier(lines)
          const fontCls = getPhraseFontClass(lines)
          const stateCls = !isActive ? 'is-hidden' : phase === 'idle' ? 'is-static' : phase === 'in' ? 'is-in' : 'is-out'
          let wordIdx = 0
          return (
            <span
              key={idx}
              className={`headline-phrase ${tier} ${fontCls} ${stateCls}`}
              data-phrase-index={idx}
            >
              {lines.map((line, lIdx) => (
                <span key={lIdx} className="headline-line">
                  {line.split(' ').map((word, wIdx, arr) => {
                    const i = wordIdx
                    wordIdx += 1
                    return (
                      <span
                        key={`${lIdx}-${wIdx}`}
                        className="hl-word"
                        style={{ '--wi': i }}
                      >
                        {fontCls === 'is-fallback-sans' ? word.replace(/'/g, '\u2019') : word}
                        {wIdx < arr.length - 1 ? '\u00A0' : ''}
                      </span>
                    )
                  })}
                </span>
              ))}
            </span>
          )
        })}
      </span>
    </h1>
  )
}
