// client/src/pages/Home.jsx
//
// Miloo — Calm Photographic Horizon Homepage
// Built around three painted wallpapers (day, twilight, night), one lettering subset
// ("Miloo Still") for verified hero/nav strings, and one fallback sans (DM Sans 400/500).

import { useState, useCallback, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import SEOHead from '../components/SEOHead'
import LiveCount from '../components/LiveCount'
import BrandLogo from '../components/BrandLogo'
import SendBirdButton from '../components/SendBirdButton'
import ControlPill from '../components/ControlPill'
import WallpaperStage from '../components/WallpaperStage'
import BirdHotspots from '../components/BirdHotspots'
import GoldenHours from '../components/GoldenHours'
import AgeGateModal from '../components/AgeGateModal'
import TurnstileModal from '../components/TurnstileModal'
import ConnectingScene from '../components/watercolor/ConnectingScene'
import WinterSnow, { getSnowPreferences, SNOW_STORAGE_KEY } from '../components/watercolor/WinterSnow'
import Icon from '../components/Icon'
import HeadlineRotator from '../components/HeadlineRotator'
import WireDivider from '../components/watercolor/WireDivider'
import { useAtmosphere } from '../context/AtmosphereContext'
import { VIDEO_CHAT_ENABLED } from '../config/features'
import { ensureVerified, hasFreshVerification } from '../utils/turnstileGate'
import { verifyStillElements } from '../utils/stillFont'
import {
  attachAudioUnlockListeners,
  isSoundMuted,
  subscribeSoundMute,
  toggleSoundMuted,
  playBirdChirp,
  playWaterDrop,
} from '../components/watercolor/soundEngine'

const FACTS_WIRE_CONFIG = {
  y0: 28,
  y1: 37,
  y2: 26,
  birds: [{ t: 0.44, size: 28, flip: false, delay: 1.8, dur: 8.2 }],
}

export default function Home({ onStartText, onStartVideo, onStartVoice }) {
  const { mode } = useAtmosphere()
  const heroRef = useRef(null)
  const scrollYRef = useRef(0)

  const [navScrolled, setNavScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [ageModalOpen, setAgeModalOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState(null)
  const [pendingMode, setPendingMode] = useState('voice')

  // Connecting & Turnstile verification flow (preserved exactly)
  const [connectingMode, setConnectingMode] = useState(null)
  const [turnstileOpen, setTurnstileOpen] = useState(false)
  const modalShownRef = useRef(false)
  const [pendingTurnstileMode, setPendingTurnstileMode] = useState(null)

  // Sound & snow preferences
  const [soundMuted, setSoundMutedState] = useState(() => isSoundMuted())
  const [snowPrefs, setSnowPrefs] = useState({ showToggle: true, active: false })

  useEffect(() => {
    setSnowPrefs(getSnowPreferences())
    attachAudioUnlockListeners()
    const unsub = subscribeSoundMute((muted) => setSoundMutedState(muted))
    if (import.meta.env?.DEV) verifyStillElements()
    return unsub
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onScroll = () => setNavScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Gentle once-only scroll reveal for below-the-fold sections
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const nodes = document.querySelectorAll('.reveal-section')
    if (!nodes.length) return undefined
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n) => n.classList.add('is-visible'))
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    )
    nodes.forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [])

  const handleToggleSound = useCallback(() => {
    const nextMuted = toggleSoundMuted()
    setSoundMutedState(nextMuted)
    if (!nextMuted) {
      setTimeout(() => playBirdChirp(0, { fromGesture: true }), 80)
    }
  }, [])

  const handleToggleSnow = useCallback(() => {
    setSnowPrefs((prev) => {
      const next = !prev.active
      try { window.localStorage.setItem(SNOW_STORAGE_KEY, next ? 'on' : 'off') } catch { /* ignore */ }
      return { ...prev, active: next }
    })
  }, [])

  const warmChatChunk = useCallback(() => {
    import('./ChatRoom').catch(() => {})
  }, [])

  const isAgeVerified = useCallback(() => {
    if (typeof window === 'undefined') return false
    try {
      return (
        localStorage.getItem('miloo_age_confirmed') === 'true' ||
        sessionStorage.getItem('miloo_age_confirmed') === 'true'
      )
    } catch {
      return false
    }
  }, [])

  const showTurnstileFallback = useCallback((targetMode) => {
    if (modalShownRef.current) return
    modalShownRef.current = true
    setConnectingMode(null)
    setPendingTurnstileMode(targetMode)
    setTurnstileOpen(true)
  }, [])

  const startConnectFlow = useCallback((targetMode) => {
    modalShownRef.current = false
    setConnectingMode(targetMode)
    if (!hasFreshVerification()) {
      ensureVerified(8000).then((ok) => {
        if (!ok) showTurnstileFallback(targetMode)
      })
    }
  }, [showTurnstileFallback])

  const triggerChatAction = useCallback((targetMode) => {
    playWaterDrop()
    if (isAgeVerified()) {
      startConnectFlow(targetMode)
    } else {
      setPendingMode(targetMode)
      setPendingAction(() => () => startConnectFlow(targetMode))
      setAgeModalOpen(true)
    }
  }, [isAgeVerified, startConnectFlow])

  const handleAgeConfirm = useCallback(() => {
    try {
      localStorage.setItem('miloo_age_confirmed', 'true')
      sessionStorage.setItem('miloo_age_confirmed', 'true')
    } catch {
      // ignore
    }
    setAgeModalOpen(false)
    if (pendingAction) {
      pendingAction()
      setPendingAction(null)
    } else {
      startConnectFlow(pendingMode)
    }
  }, [pendingAction, pendingMode, startConnectFlow])

  const handleTurnstileSuccess = useCallback(() => {
    modalShownRef.current = false
    setTurnstileOpen(false)
    if (pendingTurnstileMode) {
      setConnectingMode(pendingTurnstileMode)
      setPendingTurnstileMode(null)
    }
  }, [pendingTurnstileMode])

  const handleConfirmConnect = useCallback(() => {
    const targetMode = connectingMode || 'text'
    const proceed = () => {
      setConnectingMode(null)
      if (targetMode === 'text') onStartText?.()
      else if (targetMode === 'voice') onStartVoice?.()
      else onStartVideo?.()
    }
    if (hasFreshVerification()) {
      proceed()
      return
    }
    ensureVerified(8000).then((ok) => {
      if (ok) proceed()
      else showTurnstileFallback(targetMode)
    })
  }, [connectingMode, onStartText, onStartVoice, onStartVideo, showTurnstileFallback])

  const schemaJson = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Miloo',
    url: 'https://miloo.chat',
    description: 'Talk to a real stranger by voice or text. Free, anonymous, no signup.',
    applicationCategory: 'SocialNetworkingApplication',
    operatingSystem: 'Any',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  }

  return (
    <div className="miloo-page">
      <SEOHead
        title="Miloo – Free Random Voice & Text Chat | No Login, 18+"
        description="Talk to a real stranger by voice or text. Free, anonymous, no signup."
        canonicalUrl="https://miloo.chat/"
        schemaJson={schemaJson}
      />

      {/* Full-bleed photographic wallpaper stage (z: 0) */}
      <WallpaperStage mode={mode} scrollYRef={scrollYRef} />

      {/* Photographic snowfall (z: 1 — above wallpaper, below hotspots and all UI) */}
      <WinterSnow active={snowPrefs.active} observeRef={heroRef} />

      {/* Chirp hotspots glued to the 6 painted birds (z: 2 — above snow, below UI text/buttons) */}
      <BirdHotspots mode={mode} />

      {/* ── FLOATING HEADER (72px desktop / 60px mobile) ── */}
      <header className={`home-navbar${navScrolled || mobileMenuOpen ? ' is-scrolled' : ''}`}>
        <div className="home-navbar-inner">
          <div className="home-navbar-logo">
            <BrandLogo size="md" />
          </div>

          <nav aria-label="Main Navigation" className="home-navbar-links">
            <Link to="/how-it-works" className="home-nav-link still">How it works</Link>
            <Link to="/safety" className="home-nav-link still">Safety</Link>
            <Link to="/about" className="home-nav-link still">About</Link>
            <SendBirdButton variant="small" />
          </nav>

          <div className="home-navbar-mobile-right">
            <button
              type="button"
              className="home-mobile-menu-btn"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="home-mobile-nav"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="3" y1="7" x2="21" y2="7" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="17" x2="21" y2="17" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav id="home-mobile-nav" aria-label="Mobile Navigation" className="home-mobile-drawer">
            <Link to="/how-it-works" className="home-mobile-link still" onClick={() => setMobileMenuOpen(false)}>
              How it works
            </Link>
            <Link to="/safety" className="home-mobile-link still" onClick={() => setMobileMenuOpen(false)}>
              Safety
            </Link>
            <Link to="/about" className="home-mobile-link still" onClick={() => setMobileMenuOpen(false)}>
              About
            </Link>
            <div className="home-mobile-cta-wrap">
              <SendBirdButton style={{ width: '100%' }} />
            </div>
          </nav>
        )}
      </header>

      {/* ── HERO VIEWPORT ── */}
      <main ref={heroRef} className="hero-stage">
        <div className="hero-inner">
          <div className="hero-copy">
            <div className="hero-top-slot">
              <LiveCount />
            </div>

            <div className="hero-center-block">
              <HeadlineRotator />

              <p className="hero-sub still">No accounts. No profiles.</p>

              <div className="hero-actions" role="group" aria-label="Start chatting">
                <button
                  type="button"
                  className="hero-btn hero-btn-primary hero-btn-lg still"
                  onClick={() => triggerChatAction('voice')}
                  onMouseEnter={warmChatChunk}
                  onFocus={warmChatChunk}
                  aria-label="Voice chat with a real stranger"
                >
                  <Icon name="phone" size={28} className="btn-icon-shift" />
                  <span>Voice chat</span>
                </button>

                <button
                  type="button"
                  className="hero-btn hero-btn-outline hero-btn-lg still"
                  onClick={() => triggerChatAction('text')}
                  onMouseEnter={warmChatChunk}
                  onFocus={warmChatChunk}
                  aria-label="Text chat with a real stranger"
                >
                  <Icon name="chat" size={28} className="btn-icon-shift" />
                  <span>Text chat</span>
                </button>
              </div>
            </div>

            <div className="hero-facts-block">
              <WireDivider
                className="hero-facts-wire"
                config={FACTS_WIRE_CONFIG}
                viewHeight={40}
                variant={2}
              />
              <dl className="hero-facts-row" aria-label="About Miloo">
                <div className="hero-fact">
                  <dt className="hero-fact-figure">2</dt>
                  <dd className="hero-fact-label">ways to talk, voice or text</dd>
                </div>
                <div className="hero-fact">
                  <dt className="hero-fact-figure">18+</dt>
                  <dd className="hero-fact-label">adults only</dd>
                </div>
                <div className="hero-fact">
                  <dt className="hero-fact-figure">Free</dt>
                  <dd className="hero-fact-label">to start talking</dd>
                </div>
                <div className="hero-fact">
                  <dt className="hero-fact-figure">8 to 11 PM</dt>
                  <dd className="hero-fact-label">golden hours, your time</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="hero-pill-row">
            <ControlPill
              muted={soundMuted}
              onToggleSound={handleToggleSound}
              snowActive={snowPrefs.active}
              showSnowToggle={snowPrefs.showToggle}
              onToggleSnow={handleToggleSnow}
            />
          </div>
        </div>
      </main>

      {/* ── BELOW-THE-FOLD SECTIONS (solid --deep with subtle gradients and plain 1px hairlines) ── */}
      <div className="home-below">
        <section className="home-section reveal-section" aria-labelledby="how-it-works-heading">
          <div className="section-container">
            <h2 id="how-it-works-heading" className="section-h2">
              How it works
            </h2>

            <div className="calm-card-grid">
              <div className="calm-card">
                <div className="calm-card-icon" aria-hidden="true">
                  <span className="icon-circle"><Icon name="phone" size={20} /></span>
                </div>
                <h3>Pick text or voice.</h3>
                <p>
                  Choose quiet typing or a live voice call directly in your browser. Nothing to install.
                </p>
              </div>

              <div className="calm-card">
                <div className="calm-card-icon" aria-hidden="true">
                  <span className="icon-circle"><Icon name="bird" size={20} /></span>
                </div>
                <h3>A bird lands on your wire.</h3>
                <p>
                  Confirm you are 18+ and matchmaking connects you with another available visitor.
                </p>
              </div>

              <div className="calm-card">
                <div className="calm-card-icon" aria-hidden="true">
                  <span className="icon-circle"><Icon name="chat" size={20} /></span>
                </div>
                <h3>Say hello to a real stranger.</h3>
                <p>
                  Talk as long as you both want. Tap Skip anytime to move on, or Report and Block if needed.
                </p>
              </div>
            </div>
          </div>
        </section>

        <WireDivider variant={0} />
        <section className="home-section reveal-section" aria-labelledby="trust-heading">
          <div className="section-container">
            <h2 id="trust-heading" className="section-h2">
              Built for quiet, real conversation.
            </h2>
            <p className="section-lead">
              No algorithms, no follower counts, no tricks. Honest ground rules so talking to someone new feels calm.
            </p>

            <div className="calm-card-grid">
              <div className="calm-card">
                <h3>Free, no signup</h3>
                <p>
                  No account, password, email address, or phone number required. Open Miloo in your browser and start in seconds.
                </p>
              </div>

              <div className="calm-card">
                <h3>Anonymous by design</h3>
                <p>
                  No public profiles or chat histories. Messages stay ephemeral during the active session and clear when you disconnect.
                </p>
              </div>

              <div className="calm-card">
                <h3>No simulated partners</h3>
                <p>
                  Miloo does not create fake chat partners. Human-verification checks and rate limits help reduce automated spam.
                </p>
              </div>
            </div>
          </div>
        </section>

        <WireDivider variant={1} />
        <section className="home-section reveal-section" aria-label="About Miloo Platform">
          <div className="section-container editorial-narrow">
            <h2 className="section-h2">
              A peaceful space for real human conversation
            </h2>

            <p className="editorial-body">
              Miloo is a quiet corner for spontaneous conversation on the open web. Open your browser and connect with a real person somewhere across the globe. There are no logins, no follower metrics, no public histories, and no algorithmic feeds.
            </p>

            <h3 className="editorial-h3">How we keep it safe</h3>
            <ul className="editorial-list">
              <li>
                <strong>Strictly 18+ adults only:</strong> Every visitor must confirm they are 18 or older before entering a room. This is a self-declaration, not identity verification, so we also rely on reports and enforcement.
              </li>
              <li>
                <strong>Instant report and block controls:</strong> Every conversation includes one-click report and block tools. Blocking ends the chat and asks our server not to match you with that person again.
              </li>
              <li>
                <strong>Multi-layered moderation:</strong> Text messages are screened automatically, reports are reviewed by a human moderator, and repeat violations lead to escalating temporary or permanent restrictions tied to a hashed IP and a browser client ID.
              </li>
            </ul>

            <h3 className="editorial-h3">Why we call it Miloo</h3>
            <p className="editorial-body">
              Miloo comes from the Hindi word &ldquo;milo&rdquo;, which means &ldquo;meet&rdquo; or &ldquo;come together&rdquo;. Like birds crossing paths on a wire, you stop for a moment, talk, and move on when you are ready.
            </p>

            <div className="editorial-links-row">
              <Link to="/how-it-works" className="editorial-link">How it works</Link>
              <span className="editorial-sep" aria-hidden="true">·</span>
              <Link to="/safety" className="editorial-link">Safety Center</Link>
              <span className="editorial-sep" aria-hidden="true">·</span>
              <Link to="/faq" className="editorial-link">FAQ</Link>
              <span className="editorial-sep" aria-hidden="true">·</span>
              <Link to="/blog" className="editorial-link">Miloo Blog</Link>
            </div>

            <ul className="editorial-guide-list">
              <li>
                <Link to="/blog/stay-safe-talking-to-strangers-online" className="editorial-link">
                  How to Stay Safe Talking to Strangers Online
                </Link>
              </li>
              <li>
                <Link to="/blog/tips-for-starting-good-conversation-with-stranger" className="editorial-link">
                  10 Tips for Starting a Great Conversation with a Stranger
                </Link>
              </li>
              {VIDEO_CHAT_ENABLED && (
                <li>
                  <Link to="/blog/protecting-privacy-in-video-chat" className="editorial-link">
                    Protecting Your Privacy in Video Chat: Checklist
                  </Link>
                </li>
              )}
              <li>
                <Link to="/blog/how-miloo-moderation-works" className="editorial-link">
                  How Moderation Works on Miloo
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* ── CLOSING CALL TO ACTION (includes GoldenHours moved from hero) ── */}
        <WireDivider variant={2} />
        <section className="home-section home-closing reveal-section" aria-labelledby="closing-cta-heading">
          <div className="section-container">
            <h2 id="closing-cta-heading" className="section-h2">
              Your bird is waiting.
            </h2>

            <div className="hero-actions closing-actions" role="group" aria-label="Start chatting">
              <button
                type="button"
                className="hero-btn hero-btn-primary hero-btn-lg still"
                onClick={() => triggerChatAction('voice')}
                onMouseEnter={warmChatChunk}
                onFocus={warmChatChunk}
                aria-label="Voice chat with a real stranger"
              >
                <Icon name="phone" size={28} className="btn-icon-shift" />
                <span>Voice chat</span>
              </button>

              <button
                type="button"
                className="hero-btn hero-btn-outline hero-btn-lg still"
                onClick={() => triggerChatAction('text')}
                onMouseEnter={warmChatChunk}
                onFocus={warmChatChunk}
                aria-label="Text chat with a real stranger"
              >
                <Icon name="chat" size={28} className="btn-icon-shift" />
                <span>Text chat</span>
              </button>
            </div>

            <GoldenHours align="left" />
          </div>
        </section>

        {/* ── FOOTER ── */}
        <WireDivider variant={3} />
        <footer className="home-site-footer">
          <div className="section-container home-site-footer-inner">
            <div className="home-footer-brand">
              <BrandLogo size="sm" />
              <span className="home-footer-age">18+ only</span>
            </div>

            <nav aria-label="Footer Navigation" className="home-footer-links">
              <Link to="/how-it-works" className="home-footer-link">How it works</Link>
              <Link to="/safety" className="home-footer-link">Safety</Link>
              <Link to="/about" className="home-footer-link">About</Link>
              <Link to="/terms" className="home-footer-link">Terms</Link>
              <Link to="/privacy" className="home-footer-link">Privacy</Link>
              <Link to="/faq" className="home-footer-link">FAQ</Link>
            </nav>
          </div>
        </footer>
      </div>

      {/* Modals & Matchmaking overlay (flows preserved verbatim) */}
      <ConnectingScene
        active={connectingMode !== null}
        mode={connectingMode || 'text'}
        wireColor="var(--ink)"
        isNight={true}
        onConfirmConnect={handleConfirmConnect}
        onCancel={() => setConnectingMode(null)}
      />

      <TurnstileModal
        isOpen={turnstileOpen}
        onSuccess={handleTurnstileSuccess}
        onCancel={() => {
          setTurnstileOpen(false)
          setPendingTurnstileMode(null)
        }}
      />

      <AgeGateModal
        isOpen={ageModalOpen}
        targetMode={pendingMode}
        onConfirm={handleAgeConfirm}
        onCancel={() => {
          setAgeModalOpen(false)
          setPendingAction(null)
        }}
      />
    </div>
  )
}
