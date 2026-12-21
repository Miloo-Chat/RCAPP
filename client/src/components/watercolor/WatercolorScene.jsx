// client/src/components/watercolor/WatercolorScene.jsx
//
// Master Watercolor Scene Component for Miloo.
// Renders the authentic watercolor-and-ink painting aesthetic matching the reference painting:
// - Grey-cream textured paper (#EFECE5 range) with strong, visible rough cold-press paper grain
// - ONE centered watercolor sun (~420px wide) / pale grey-blue moon at night
// - Two smooth, thin ink lines (2px, #1A1A1A, cubic Beziers, round caps, full width edge-to-edge)
// - Exactly 9 ink sparrow birds in reference poses (7 on upper wire, 2 on lower wire facing each other)
// - Centered under the art: Two main buttons ("Text chat" transparent fill, "Video chat" pale wash)
// - Connecting matchmaking scene and developer controls (?dev=1)

import { useState, useEffect, useRef, useCallback } from 'react'
import SunMoon from './SunMoon'
import Wires, { getWireY } from './Wires'
import Bird from './Bird'
import ChatButtons from './ChatButtons'
import Stars from './Stars'
import InkClouds from './InkClouds'
import RainEffect from './RainEffect'
import ConnectingScene from './ConnectingScene'
import DevControls from './DevControls'
import GoldenHours from '../GoldenHours'
import TurnstileModal from '../TurnstileModal'
import { ensureVerified, hasFreshVerification } from '../../utils/turnstileGate'
import { isSoundMuted, toggleSoundMuted, subscribeSoundMute, attachAudioUnlockListeners } from './soundEngine'
import WinterSnow, { getSnowPreferences, SNOW_STORAGE_KEY } from './WinterSnow'

const SPLIT_VIEWBOX = '430 -25 580 500'
const SPLIT_WIDTH = 580
const SPLIT_HEIGHT = 500

// Deterministic multi-depth stars for zero-JS calm nocturnal sky
const HERO_STARS = [
  { top: '9%', left: '6%', s: 1.5, d: '0s', t: '5.6s' },
  { top: '14%', left: '14%', s: 2, d: '1.1s', t: '6.8s' },
  { top: '26%', left: '21%', s: 1, d: '2.4s', t: '5.1s' },
  { top: '18%', left: '31%', s: 1.5, d: '0.7s', t: '7.2s' },
  { top: '11%', left: '42%', s: 1, d: '3.2s', t: '6.0s' },
  { top: '15%', left: '61%', s: 1.5, d: '1.8s', t: '5.9s' },
  { top: '8%', left: '72%', s: 2, d: '0.5s', t: '7.4s' },
  { top: '22%', left: '83%', s: 1.5, d: '2.9s', t: '6.3s' },
  { top: '13%', left: '92%', s: 1, d: '1.4s', t: '5.4s' },
  { top: '34%', left: '8%', s: 1.5, d: '3.8s', t: '6.7s' },
  { top: '42%', left: '89%', s: 1.5, d: '0.9s', t: '7.0s' },
  { top: '54%', left: '17%', s: 1, d: '2.1s', t: '5.8s' },
  { top: '58%', left: '78%', s: 1.5, d: '4.1s', t: '6.5s' },
  { top: '72%', left: '11%', s: 1.5, d: '1.6s', t: '7.6s' },
  { top: '76%', left: '87%', s: 1, d: '2.8s', t: '5.5s' },
  { top: '84%', left: '36%', s: 1, d: '0.4s', t: '6.9s' },
  { top: '86%', left: '64%', s: 1.5, d: '3.5s', t: '6.2s' },
]

export default function WatercolorScene({
  atmosphere,
  moonPhase,
  timeEngine,
  onStartText,
  onStartVideo,
  onStartVoice,
  isAgeVerified,
  onRequestAgeModal,
  leftSlot = null,
  leftFooterSlot = null,
  horizonAnchorSlot = null,
  horizonTrustSlot = null,
  actionsRef = null,
  layout = 'centered',
}) {
  const wiresRef = useRef(null)
  const containerRef = useRef(null)
  const birdsSvgRef = useRef(null)
  const isSplit = layout === 'split'
  const isHorizon = layout === 'horizon'
  const isInteractiveBirds = isSplit || isHorizon
  const sceneViewBox = isSplit ? SPLIT_VIEWBOX : '0 0 1440 450'
  const sceneWidth = isSplit ? SPLIT_WIDTH : 1440
  const sceneHeight = isSplit ? SPLIT_HEIGHT : 450

  // Mouse coordinates for subtle parallax
  const [mousePos, setMousePos] = useState(null)
  const [parallax, setParallax] = useState({ x: 0, y: 0 })

  // Page Initial Bloom moment state
  const [isBloomActive, setIsBloomActive] = useState(false)

  // Connecting Matchmaking state ('text' | 'video' | null)
  const [snowPrefs, setSnowPrefs] = useState({ showToggle: false, active: false })
  useEffect(() => {
    setSnowPrefs(getSnowPreferences())
  }, [])

  const handleToggleSnow = useCallback(() => {
    setSnowPrefs((prev) => {
      const next = !prev.active
      try { window.localStorage.setItem(SNOW_STORAGE_KEY, next ? 'on' : 'off') } catch {}
      return { ...prev, active: next }
    })
  }, [])
  const [connectingMode, setConnectingMode] = useState(null)

  // Sound mute toggle state (default ON, persisted in localStorage)
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted())

  useEffect(() => {
    attachAudioUnlockListeners()
    return subscribeSoundMute((muted) => {
      setSoundMutedState(muted)
    })
  }, [])

  // Initial Bloom trigger on mount
  useEffect(() => {
    if (typeof window === 'undefined') return
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!prefersReducedMotion) {
      setIsBloomActive(true)
      const timer = setTimeout(() => setIsBloomActive(false), 2200)
      return () => clearTimeout(timer)
    }
  }, [])

  const replayBloom = useCallback(() => {
    setIsBloomActive(true)
    setTimeout(() => setIsBloomActive(false), 2200)
  }, [])

  // Mouse move handler for subtle parallax
  const handleMouseMove = useCallback((e) => {
    const { clientX, clientY } = e
    setMousePos({ x: clientX, y: clientY })

    const px = (clientX / window.innerWidth - 0.5) * 2
    const py = (clientY / window.innerHeight - 0.5) * 2
    setParallax({ x: px * 4, y: py * 3 })
  }, [])

  // Wire dip callbacks
  const handleDipTopWire = useCallback((amount = 2.5) => {
    wiresRef.current?.dipTopWire(amount)
  }, [])

  const handleDipBottomWire = useCallback((amount = 2.5) => {
    wiresRef.current?.dipBottomWire(amount)
  }, [])

  // Turnstile security verification state
  const [turnstileOpen, setTurnstileOpen] = useState(false)
  const [pendingMode, setPendingMode] = useState(null)

  // Silent verification: tapping a chat button starts the connecting animation IMMEDIATELY
  // while the invisible Cloudflare check finishes in the background. The visible modal
  // only appears if Cloudflare really needs the human, or the silent check failed.
  const modalShownRef = useRef(false)

  const showTurnstileFallback = useCallback((mode) => {
    if (modalShownRef.current) return
    modalShownRef.current = true
    setConnectingMode(null)
    setPendingMode(mode)
    setTurnstileOpen(true)
  }, [])

  const startConnectFlow = useCallback((mode) => {
    modalShownRef.current = false
    setConnectingMode(mode)
    if (!hasFreshVerification()) {
      ensureVerified(8000).then((ok) => {
        if (!ok) showTurnstileFallback(mode)
      })
    }
  }, [showTurnstileFallback])

  const handleTurnstileSuccess = useCallback(() => {
    modalShownRef.current = false
    setTurnstileOpen(false)
    if (pendingMode) {
      setConnectingMode(pendingMode)
      setPendingMode(null)
    }
  }, [pendingMode])

  // Click handlers for the two main buttons
  const handleInitiateText = useCallback(() => {
    if (isAgeVerified?.()) {
      startConnectFlow('text')
    } else {
      onRequestAgeModal?.('text', () => startConnectFlow('text'))
    }
  }, [isAgeVerified, onRequestAgeModal, startConnectFlow])

  const handleInitiateVideo = useCallback(() => {
    if (isAgeVerified?.()) {
      startConnectFlow('video')
    } else {
      onRequestAgeModal?.('video', () => startConnectFlow('video'))
    }
  }, [isAgeVerified, onRequestAgeModal, startConnectFlow])

  const handleInitiateVoice = useCallback(() => {
    if (isAgeVerified?.()) {
      startConnectFlow('voice')
    } else {
      onRequestAgeModal?.('voice', () => startConnectFlow('voice'))
    }
  }, [isAgeVerified, onRequestAgeModal, startConnectFlow])

  // Expose identical age-gate + Turnstile + connect handlers to the closing CTA band
  if (actionsRef) {
    actionsRef.current = {
      startText: handleInitiateText,
      startVoice: handleInitiateVoice,
      startVideo: handleInitiateVideo,
    }
  }

  const handleConfirmConnect = useCallback(async (mode) => {
    // Make sure the background check is done before entering the chat room
    if (!hasFreshVerification()) {
      const ok = await ensureVerified(8000)
      if (!ok) {
        showTurnstileFallback(mode)
        return
      }
    }
    setConnectingMode(null)
    if (mode === 'text') onStartText?.()
    else if (mode === 'voice') onStartVoice?.()
    else onStartVideo?.()
  }, [onStartText, onStartVideo, onStartVoice, showTurnstileFallback])

  // ── 9 Ink Birds Exactly Matching Reference Painting Arrangement ──
  // Sun is centered at cx = 720, cy = 225, r = 210 (sun spans x: 510 to 930)
  // Scale 1.0 renders each bird ~40-45px tall (40% bigger than previous 30px)
  //
  // Upper Wire Birds (7 total):
  // - Left group of 3:
  //   * Bird 0: outside left of sun (x: 485)
  //   * Bird 1: just inside left sun border (x: 535)
  //   * Bird 2: hunched sparrow with tail flicked UP to the right (x: 615)
  // - Middle bird:
  //   * Bird 3: tall and thin upright sparrow (x: 712)
  // - Right group of 3:
  //   * Bird 4: leaning right, alert (x: 835)
  //   * Bird 5: singing / looking right near rim (x: 895)
  //   * Bird 6: upright just past the sun (x: 955, outside right)
  const topBirds = [
    { id: 0, x: 485, yOffset: 0, scale: 1.15 },
    { id: 1, x: 535, yOffset: 0, scale: 1.15 },
    { id: 2, x: 615, yOffset: 0, scale: 1.15 },
    { id: 3, x: 712, yOffset: 0, scale: 1.15 },
    { id: 4, x: 835, yOffset: 0, scale: 1.15 },
    { id: 5, x: 895, yOffset: 0, scale: 1.15 },
    { id: 6, x: 955, yOffset: 0, scale: 1.15 },
  ]

  // Lower Wire Birds (2 companion birds close together, left of centre, facing each other):
  // - Bird 7: inside sun lower-left (x: 590, facing right towards Bird 8)
  // - Bird 8: inside sun lower-left (x: 638, facing left towards Bird 7)
  const bottomBirds = [
    { id: 7, x: 590, yOffset: 0, scale: 1.15 },
    { id: 8, x: 638, yOffset: 0, scale: 1.15 },
  ]

  const soundToggleButton = (
    <button
      type="button"
      className={isHorizon ? 'horizon-sound-toggle compact icon-btn' : 'hero-sound-toggle compact icon-btn'}
      onClick={() => toggleSoundMuted()}
      aria-pressed={!soundMuted}
      aria-label={soundMuted ? 'Unmute bird chirps' : 'Mute bird chirps'}
      title={soundMuted ? 'Bird chirps muted (click to turn on)' : 'Hover or tap a bird to hear it chirp'}
    >
      {soundMuted ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
    </button>
  )

  const artworkBlock = (
    <div
      className={`watercolor-hero-artwork ${isSplit ? 'is-split-artwork' : ''} ${isHorizon ? 'is-horizon-artwork' : ''}`}
      style={{
        position: 'relative',
        width: isSplit || isHorizon ? undefined : '100vw',
        aspectRatio: isSplit || isHorizon ? `${sceneWidth} / ${sceneHeight}` : undefined,
        height: isHorizon ? undefined : (isSplit ? 'auto' : 'min(420px, 46vh)'),
        minHeight: isSplit || isHorizon ? 0 : '260px',
        overflow: 'visible',
        transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
        transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        zIndex: 8,
        margin: isSplit || isHorizon ? '0 auto' : undefined,
      }}
    >
      {/* Subtle sound toggle in corner only for legacy split mode (horizon puts it on the bottom rail) */}
      {isSplit && soundToggleButton}

      {/* Luminous radial moon corona behind moon/sun */}
      {(isSplit || isHorizon) && (
        <div
          className={isHorizon ? 'horizon-moon-glow' : 'hero-moon-glow'}
          aria-hidden="true"
          style={{
            background: atmosphere.isNight
              ? 'radial-gradient(circle, rgba(224, 230, 246, 0.24) 0%, rgba(164, 178, 214, 0.08) 38%, transparent 68%)'
              : 'radial-gradient(circle, rgba(244, 215, 122, 0.30) 0%, rgba(244, 215, 122, 0.08) 44%, transparent 70%)',
          }}
        />
      )}

      <div className={isSplit || isHorizon ? 'hero-moon-float' : undefined} style={!(isSplit || isHorizon) ? { width: '100%', height: '100%', position: 'relative' } : undefined}>
      {/* Pale translucent Watercolor Sun & Muted pale grey-blue Moon */}
      <SunMoon
        atmosphere={atmosphere}
        isBloomActive={isBloomActive}
        viewBox={sceneViewBox}
        svgWidth={sceneWidth}
        svgHeight={sceneHeight}
      />

      {/* Diagonal sagging ink wires & perched ink birds */}
      <svg
        ref={birdsSvgRef}
        viewBox={sceneViewBox}
        width={sceneWidth}
        height={sceneHeight}
        preserveAspectRatio="xMidYMid meet"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          overflow: 'visible',
          zIndex: 10,
          display: 'block',
          pointerEvents: 'none',
        }}
        aria-hidden={isInteractiveBirds ? undefined : 'true'}
        role={isInteractiveBirds ? 'group' : undefined}
        aria-label={isInteractiveBirds ? 'Interactive birds perched on wires — hover or tap to hear them chirp' : undefined}
      >
        {isSplit && (
          <defs>
            <linearGradient id="split-wire-fade-grad" x1="350" y1="0" x2="1460" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fff" stopOpacity="0" />
              <stop offset="8%" stopColor="#fff" stopOpacity="1" />
              <stop offset="100%" stopColor="#fff" stopOpacity="1" />
            </linearGradient>
            <mask id="split-wire-fade-mask" maskUnits="userSpaceOnUse" x="340" y="0" width="1140" height="460">
              <rect x="340" y="0" width="1140" height="460" fill="url(#split-wire-fade-grad)" />
            </mask>
          </defs>
        )}

        {/* Tangent continuation wires so horizon wires run infinitely edge-to-edge on ultrawide monitors */}
        {isHorizon && (
          <g stroke={atmosphere.wireColor} strokeWidth="1.6" strokeLinecap="round" style={{ pointerEvents: 'none' }}>
            <line x1="-820" y1="-38.45" x2="-20" y2="100" />
            <line x1="1460" y1="348" x2="2260" y2="479.43" />
            <line x1="-820" y1="131.67" x2="-20" y2="220" />
            <line x1="1460" y1="376" x2="2260" y2="457.47" />
          </g>
        )}

        {/* Smooth, thin cubic Bezier ink wires (exact original geometry) */}
        <g mask={isSplit ? 'url(#split-wire-fade-mask)' : undefined}>
          <Wires
            ref={wiresRef}
            wireColor={atmosphere.wireColor}
            isBloomActive={isBloomActive}
          />
        </g>

        {/* Top Wire Perched Birds (7 total, slope ~9.5 deg) */}
        {topBirds.map((b, idx) => {
          const isAsleep = atmosphere.isNight && idx > 2
          const wireY = getWireY(0, b.x)

          return (
            <Bird
              key={b.id}
              id={b.id}
              x={b.x}
              y={wireY + (b.yOffset || 0)}
              scale={b.scale}
              color={atmosphere.birdSilhouette}
              isAsleep={isAsleep}
              isNight={atmosphere.isNight}
              mousePos={mousePos}
              onDipWire={handleDipTopWire}
              wireAngle={b.wireAngle || 9.5}
              svgBoundsRef={birdsSvgRef}
              interactive={isInteractiveBirds}
            />
          )
        })}

        {/* Bottom Wire Perched Birds (2 companion birds facing each other, slope ~6.0 deg) */}
        {bottomBirds.map((b, idx) => {
          const isAsleep = atmosphere.isNight && idx > 0
          const wireY = getWireY(1, b.x)

          return (
            <Bird
              key={b.id}
              id={b.id}
              x={b.x}
              y={wireY + (b.yOffset || 0)}
              scale={b.scale}
              color={atmosphere.birdSilhouette}
              isAsleep={isAsleep}
              isNight={atmosphere.isNight}
              mousePos={mousePos}
              onDipWire={handleDipBottomWire}
              wireAngle={b.wireAngle || 6.0}
              svgBoundsRef={birdsSvgRef}
              interactive={isInteractiveBirds}
            />
          )
        })}
      </svg>
      </div>
    </div>
  )

  const buttonsBlock = (
    <div
      className={`watercolor-buttons-wrapper ${isSplit ? 'hero-stagger-3' : ''}`}
      style={{
        width: '100%',
        marginTop: isSplit ? undefined : 'clamp(14px, 2.5vh, 26px)',
        zIndex: 22,
      }}
    >
      <ChatButtons
        onStartText={handleInitiateText}
        onStartVideo={handleInitiateVideo}
        onStartVoice={handleInitiateVoice}
        atmosphere={atmosphere}
        align={isSplit ? 'left' : 'center'}
      />
      <div className={isSplit ? 'hero-stagger-4' : undefined}>
        <GoldenHours isNight={atmosphere.isNight} align={isSplit ? 'left' : 'center'} />
      </div>
    </div>
  )

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={`watercolor-scene-container ${isSplit ? 'is-split-scene' : ''} ${isHorizon ? 'is-horizon-scene' : ''}`}
      style={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        flex: isHorizon ? '1 1 auto' : undefined,
        userSelect: 'none',
      }}
    >
      {/* ── 1. STARS (Tiny, sparse, soft at night) ── */}
      <Stars starsOpacity={atmosphere.starsOpacity} />

      {/* Deterministic CSS-only twinkling stars for instant night/dusk depth */}
      {(isSplit || isHorizon) && atmosphere.isNight && (
        <div className="css-twinkle-stars" aria-hidden="true">
          {HERO_STARS.map((st, idx) => (
            <span
              key={idx}
              className="css-star-dot"
              style={{
                top: st.top,
                left: st.left,
                width: `${st.s}px`,
                height: `${st.s}px`,
                animationDelay: st.d,
                animationDuration: st.t,
              }}
            />
          ))}
        </div>
      )}

      {/* Soft distant atmospheric horizon ridge lines (split mode only; horizon stays quiet) */}
      {isSplit && (
        <svg
          className="ambient-wave-layer"
          viewBox="0 0 1440 800"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M -60 600 C 260 545, 580 680, 980 605 C 1220 560, 1360 595, 1500 572"
            fill="none"
            stroke={atmosphere.isNight ? 'rgba(228, 232, 243, 0.045)' : 'rgba(26, 26, 26, 0.04)'}
            strokeWidth="1.2"
          />
          <path
            d="M -60 690 C 300 640, 680 745, 1100 682 C 1290 652, 1410 685, 1500 668"
            fill="none"
            stroke={atmosphere.isNight ? 'rgba(228, 232, 243, 0.03)' : 'rgba(26, 26, 26, 0.028)'}
            strokeWidth="1"
          />
        </svg>
      )}

      {/* ── 4. HORIZONTAL WATERCOLOR STREAKS (Sunset theme) ── */}
      <InkClouds
        sunsetWashOpacity={atmosphere.sunsetWashOpacity}
        isNight={atmosphere.isNight}
      />

      {/* ── 5. RAIN EFFECT (Optional toggle via dev scrubber) ── */}
      <RainEffect active={timeEngine.rainMode} isNight={atmosphere.isNight} />
      {isHorizon && <WinterSnow active={snowPrefs.active} observeRef={containerRef} />}

      {isHorizon ? (
        <>
          {/* 1. Moon illustration + full-bleed wires + 9 chirping birds; 44px controls at top-right */}
          <div className="horizon-stage-wrap">
            <div className="horizon-sound-anchor">
              {snowPrefs.showToggle && (
                <button
                  type="button"
                  onClick={handleToggleSnow}
                  className="horizon-sound-toggle compact icon-btn"
                  aria-label={snowPrefs.active ? 'Turn snow off' : 'Turn snow on'}
                  aria-pressed={snowPrefs.active}
                  title={snowPrefs.active ? 'Turn snow off' : 'Turn snow on'}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
                    <path d="M9 5l3 3 3-3M9 19l3-3 3 3M5 9l3 3-3 3M19 9l-3 3 3 3" />
                    {!snowPrefs.active && <line x1="3" y1="3" x2="21" y2="21" strokeWidth="2.1" />}
                  </svg>
                </button>
              )}
              {soundToggleButton}
            </div>
            {artworkBlock}
          </div>

          {/* 2–6. Centered stack inside shared 1200px container with fixed 8px vertical rhythm */}
          <div className="horizon-stack">
            {horizonAnchorSlot}

            <div className="horizon-cta-row hero-stagger-3">
              <ChatButtons
                onStartText={handleInitiateText}
                onStartVideo={handleInitiateVideo}
                onStartVoice={handleInitiateVoice}
                atmosphere={atmosphere}
                align="center"
              />
            </div>

            {horizonTrustSlot && (
              <div className="horizon-trust-wrap hero-stagger-4">
                {horizonTrustSlot}
              </div>
            )}

            <div className="horizon-golden-wrap hero-stagger-4">
              <GoldenHours isNight={atmosphere.isNight} align="inline" />
            </div>
          </div>
        </>
      ) : isSplit ? (
        <div className="split-hero-grid">
          <div className="split-hero-left">
            {leftSlot}
            {buttonsBlock}
            {leftFooterSlot}
          </div>
          <div className="split-hero-right">
            {artworkBlock}
          </div>
        </div>
      ) : (
        <>
          {artworkBlock}
          {buttonsBlock}
        </>
      )}

      {/* Cloudflare Turnstile Verification Modal */}
      <TurnstileModal
        isOpen={turnstileOpen}
        onSuccess={handleTurnstileSuccess}
        onCancel={() => {
          setTurnstileOpen(false)
          setPendingMode(null)
        }}
      />

      {/* ── 8. CONNECTING / MATCHMAKING SEARCH OVERLAY ── */}
      <ConnectingScene
        active={connectingMode !== null}
        mode={connectingMode || 'video'}
        wireColor={atmosphere.wireColor}
        isNight={atmosphere.isNight}
        onConfirmConnect={handleConfirmConnect}
        onCancel={() => setConnectingMode(null)}
      />

      {/* ── 9. DEV CONTROLS TIME SCRUBBER (Hidden unless ?dev=1) ── */}
      <DevControls
        hour={timeEngine.hour}
        formattedTime={timeEngine.formattedTime}
        atmosphere={atmosphere}
        moonPhase={moonPhase}
        isAuto={timeEngine.isAuto}
        onSetHour={timeEngine.setManualHour}
        onResetAuto={timeEngine.resetToAuto}
        rainMode={timeEngine.rainMode}
        onToggleRain={() => timeEngine.setRainMode((r) => !r)}
        onReplayBloom={replayBloom}
      />
    </div>
  )
}
