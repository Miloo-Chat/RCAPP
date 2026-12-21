// client/src/components/watercolor/soundEngine.js
//
// Procedural Web Audio API chirp generator for Miloo.
// Zero audio files, zero external libraries.
// - Soft bird chirps (2–4 notes, distinct pitch/rhythm per bird).
// - Gain ~0.06, 600ms per-bird cooldown, max 3 chirps playing at once.
// - AudioContext created/resumed only after the user's first gesture.
// - Default ON (remembers user choice in localStorage inside try/catch).
// - Silent fallback if Web Audio isn't supported.

let audioCtx = null
let userHasInteracted = false
let isMutedState = false
let activeChirpCount = 0
const lastChirpByBird = new Map()
const muteListeners = new Set()

const STORAGE_KEY = 'miloo-sound-enabled'
const PER_BIRD_COOLDOWN_MS = 600
const MAX_CONCURRENT_CHIRPS = 3
const CHIRP_GAIN = 0.06

if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    isMutedState = saved === 'false'
  } catch {
    isMutedState = false
  }
}

function getAudioContext(fromGesture = false) {
  if (typeof window === 'undefined') return null
  if (!fromGesture && !userHasInteracted) return null
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return null
      audioCtx = new AudioContextClass()
    }
    if (audioCtx.state === 'suspended' && (fromGesture || userHasInteracted)) {
      audioCtx.resume().catch(() => {})
    }
    return audioCtx
  } catch {
    return null
  }
}

let gestureListenersAttached = false
export function attachAudioUnlockListeners() {
  if (typeof window === 'undefined' || gestureListenersAttached) return
  gestureListenersAttached = true
  const unlock = () => {
    userHasInteracted = true
    getAudioContext(true)
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
    window.removeEventListener('click', unlock)
  }
  window.addEventListener('pointerdown', unlock, { passive: true, once: true })
  window.addEventListener('keydown', unlock, { passive: true, once: true })
  window.addEventListener('click', unlock, { passive: true, once: true })
}

export function isSoundMuted() {
  return isMutedState
}

export function subscribeSoundMute(fn) {
  muteListeners.add(fn)
  return () => muteListeners.delete(fn)
}

export function setSoundMuted(muted) {
  isMutedState = Boolean(muted)
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, isMutedState ? 'false' : 'true')
    } catch {
      // ignore storage errors
    }
  }
  if (!isMutedState) {
    userHasInteracted = true
    getAudioContext(true)
  }
  muteListeners.forEach((fn) => {
    try { fn(isMutedState) } catch { /* ignore */ }
  })
}

export function toggleSoundMuted() {
  setSoundMuted(!isMutedState)
  return isMutedState
}

// 9 distinct sparrow voices (2–4 notes, varied pitch, waveform, and cadence)
const BIRD_VOICES = [
  { base: 2650, wave: 'sine',     notes: [1.0, 1.18],              dur: 0.072, gap: 0.078 },
  { base: 3050, wave: 'triangle', notes: [1.0, 1.24, 1.12],        dur: 0.064, gap: 0.072 },
  { base: 2420, wave: 'sine',     notes: [1.0, 1.14, 1.28],        dur: 0.058, gap: 0.064 },
  { base: 3350, wave: 'sine',     notes: [1.06, 0.94],             dur: 0.076, gap: 0.086 },
  { base: 2800, wave: 'triangle', notes: [0.96, 1.16, 1.26, 1.1],  dur: 0.052, gap: 0.058 },
  { base: 3500, wave: 'sine',     notes: [1.0, 1.22, 1.12],        dur: 0.056, gap: 0.062 },
  { base: 2540, wave: 'sine',     notes: [1.0, 1.20],              dur: 0.074, gap: 0.080 },
  { base: 2940, wave: 'triangle', notes: [1.0, 1.16, 1.03, 1.18],  dur: 0.054, gap: 0.062 },
  { base: 3200, wave: 'sine',     notes: [1.02, 1.22],             dur: 0.064, gap: 0.070 },
]

/**
 * Play a soft 2–4 note chirp for the given bird.
 * Enforces 600ms per-bird cooldown, max 3 concurrent chirps, and low volume (0.06).
 */
export function playBirdChirp(birdId = 0, options = {}) {
  const { fromGesture = false } = options
  if (isMutedState) return false

  const id = Math.abs(Math.floor(birdId))
  const nowMs = Date.now()
  const prevMs = lastChirpByBird.get(id) || 0
  if (nowMs - prevMs < PER_BIRD_COOLDOWN_MS) return false
  if (activeChirpCount >= MAX_CONCURRENT_CHIRPS) return false

  if (fromGesture) userHasInteracted = true
  const ctx = getAudioContext(fromGesture)
  if (!ctx || ctx.state !== 'running') return false

  lastChirpByBird.set(id, nowMs)
  activeChirpCount += 1

  try {
    const now = ctx.currentTime
    const voice = BIRD_VOICES[id % BIRD_VOICES.length]

    const master = ctx.createGain()
    master.gain.setValueAtTime(CHIRP_GAIN, now)
    master.connect(ctx.destination)

    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.setValueAtTime(1600, now)
    hp.connect(master)

    voice.notes.forEach((mult, idx) => {
      const t = now + idx * voice.gap
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      const f0 = voice.base * mult

      osc.type = voice.wave
      osc.frequency.setValueAtTime(f0 * 0.92, t)
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.32, t + voice.dur * 0.42)
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.98, t + voice.dur)

      env.gain.setValueAtTime(0.0008, t)
      env.gain.linearRampToValueAtTime(0.9, t + voice.dur * 0.22)
      env.gain.exponentialRampToValueAtTime(0.0008, t + voice.dur)

      osc.connect(env)
      env.connect(hp)
      osc.start(t)
      osc.stop(t + voice.dur + 0.01)
    })

    const totalMs = Math.ceil((voice.notes.length * voice.gap + voice.dur) * 1000) + 60
    setTimeout(() => {
      activeChirpCount = Math.max(0, activeChirpCount - 1)
      try { master.disconnect() } catch { /* ignore */ }
    }, totalMs)

    return true
  } catch {
    activeChirpCount = Math.max(0, activeChirpCount - 1)
    return false
  }
}

export function playWaterDrop() {
  if (isMutedState) return
  const ctx = getAudioContext(true)
  if (!ctx || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(800, now)
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.04)
    osc.frequency.exponentialRampToValueAtTime(450, now + 0.12)
    gain.gain.setValueAtTime(0.0008, now)
    gain.gain.linearRampToValueAtTime(0.055, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.13)
  } catch { /* silent fallback */ }
}
