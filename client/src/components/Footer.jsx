import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from './BrandLogo'
import WireDivider from './watercolor/WireDivider'
import { isSoundMuted, toggleSoundMuted, playBirdChirp } from './watercolor/soundEngine'

export default function Footer() {
  const currentYear = new Date().getFullYear()
  const [muted, setMuted] = useState(() => (typeof window !== 'undefined' ? isSoundMuted() : false))

  const handleToggleSound = () => {
    const next = toggleSoundMuted()
    setMuted(next)
    if (!next) {
      setTimeout(() => playBirdChirp(0, { fromGesture: true }), 100)
    }
  }

  const handleOpenCookieSettings = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('miloo_open_cookie_settings'))
    }
  }

  return (
    <>
      <WireDivider variant={2} className="wire-divider-footer" />
      <footer className="subpage-footer" style={{ borderTop: 'none' }}>
      <div className="container subpage-footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col subpage-footer-col">
            <BrandLogo size="sm" />
            <p className="subpage-footer-text">
              Anonymous voice and text chat for genuine, spontaneous human conversations. Free, private, and strictly 18+.
            </p>
            <div className="subpage-footer-badge">18+ Adults Only</div>
          </div>

          <div className="subpage-footer-col">
            <h3 className="subpage-footer-heading">Explore Miloo</h3>
            <ul className="subpage-footer-list">
              <li><FooterLink to="/about">About</FooterLink></li>
              <li><FooterLink to="/contact">Contact</FooterLink></li>
              <li><FooterLink to="/how-it-works">How it works</FooterLink></li>
              <li><FooterLink to="/safety">Safety Center</FooterLink></li>
              <li><FooterLink to="/faq">FAQ</FooterLink></li>
              <li><FooterLink to="/blog">Blog</FooterLink></li>
            </ul>
          </div>

          <div className="subpage-footer-col">
            <h3 className="subpage-footer-heading">Legal and trust</h3>
            <ul className="subpage-footer-list">
              <li><FooterLink to="/privacy">Privacy Policy</FooterLink></li>
              <li><FooterLink to="/cookie-policy">Cookie Policy</FooterLink></li>
              <li><FooterLink to="/terms">Terms (18+)</FooterLink></li>
              <li><FooterLink to="/community-guidelines">Community Guidelines</FooterLink></li>
              <li><FooterLink to="/transparency">Transparency and Moderation</FooterLink></li>
              <li>
                <button
                  type="button"
                  onClick={handleOpenCookieSettings}
                  className="subpage-footer-btn-link"
                >
                  Cookie settings
                </button>
              </li>
            </ul>
          </div>

          <div className="subpage-footer-col">
            <h3 className="subpage-footer-heading">Experience</h3>
            <p className="subpage-footer-text">
              Miloo currently shows no advertisements. Analytics, where enabled, load only after consent and never inside chat rooms.
            </p>
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={muted ? 'Chirp sound: Muted (Click to enable)' : 'Chirp sound: Active (Click to mute)'}
              className="miloo-btn miloo-btn-secondary miloo-btn-sm subpage-sound-btn"
            >
              <span>Chirp sound: {muted ? 'Muted' : 'On'}</span>
            </button>
          </div>
        </div>

        <div className="subpage-footer-bottom">
          <div>© {currentYear} miloo (miloo.chat). All rights reserved.</div>
          <div className="subpage-footer-meta-row">
            <span>No registration required</span>
            <span aria-hidden="true">·</span>
            <span>Strictly 18+</span>
          </div>
        </div>
      </div>
      </footer>
    </>
  )
}

function FooterLink({ to, children }) {
  return (
    <Link to={to} className="subpage-footer-link">
      {children}
    </Link>
  )
}
