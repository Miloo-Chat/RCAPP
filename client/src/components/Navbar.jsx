// client/src/components/Navbar.jsx
//
// Shared subpage Navigation Bar for Miloo.
// Transparent at top, frosted --deep surface after scrolling past 8px,
// optimized Miloo logo left, single ThemeToggle mode cycler right.

import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BrandLogo from './BrandLogo'
import ThemeToggle from './ThemeToggle'

const NAV_LINKS = [
  { label: 'How it works', path: '/how-it-works' },
  { label: 'Safety', path: '/safety' },
  { label: 'FAQ', path: '/faq' },
  { label: 'Blog', path: '/blog' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
]

export default function Navbar({ rightSlot }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`site-navbar${scrolled || mobileMenuOpen ? ' is-scrolled' : ''}`}>
      <div className="subpage-navbar-inner">
        <div className="home-navbar-logo">
          <BrandLogo size="sm" />
        </div>

        <nav aria-label="Main Navigation" className="desktop-nav subpage-nav-links">
          {NAV_LINKS.map((item) => {
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`home-nav-link${isActive ? ' is-active' : ''}`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="home-navbar-actions">
          {rightSlot}
          <ThemeToggle />

          <button
            type="button"
            className="mobile-menu-btn home-mobile-menu-btn"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="subpage-mobile-nav"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="3" y1="7" x2="21" y2="7" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="17" x2="21" y2="17" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav id="subpage-mobile-nav" aria-label="Mobile Navigation" className="home-mobile-drawer">
          {NAV_LINKS.map((item) => {
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`home-mobile-link${isActive ? ' is-active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      )}
    </header>
  )
}
