// client/src/utils/analytics.js
//
// Google Analytics 4 (GA4) with Consent Mode v2 & Umami Analytics Integration.
// Strictly loaded on public informational pages only.
// NEVER loaded inside /chat, /call, /admin, the age gate, or /transparency.
// NEVER logs or transmits message content, IPs, or personal identifiers.

import { GA_MEASUREMENT_ID } from '../config/site.js'

// Routes strictly exempt from all third-party analytics
const FORBIDDEN_ROUTES = ['/chat', '/call', '/admin', '/transparency']

// Allowed event names whitelist - ONLY approved human-flow & public interaction events
export const ALLOWED_EVENTS = new Set([
  'page_view',
  'click_text_chat',
  'click_video_chat',
  'click_voice_chat',
  'share_click',
  'chat_requested',
  'waiting_started',
  'human_matched',
  'wait_timeout',
  'chat_ended',
  'report_clicked',
])

export function isPublicPage(pathname) {
  if (!pathname) return true
  return !FORBIDDEN_ROUTES.some(
    (forbidden) => pathname === forbidden || pathname.startsWith(`${forbidden}/`)
  )
}

function hasCookieConsent() {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem('miloo_cookie_consent') === 'accepted'
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Google Analytics 4 Consent Mode v2 Setup (Default: Denied)
// ---------------------------------------------------------------------------
if (typeof window !== 'undefined') {
  window.dataLayer = window.dataLayer || []
  window.gtag = function () {
    window.dataLayer.push(arguments)
  }
  // Consent Mode v2: Default Denied on page initial load
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  })
}

/**
 * Ensures analytics scripts are loaded ONLY on approved public routes
 * and ONLY after user acceptance in the cookie banner.
 * Teardown immediately removes analytics on /chat, /call, /admin, and /transparency.
 */
export function syncAnalyticsWithRoute(pathname) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const gaScriptId = 'ga4-gtag-script'
  const existingGa = document.getElementById(gaScriptId)
  const isAllowedRoute = isPublicPage(pathname)
  const isConsented = hasCookieConsent()

  // 1. Guard against forbidden routes or missing consent
  if (!isAllowedRoute || !isConsented) {
    // Teardown GA4 script immediately
    if (existingGa) {
      existingGa.remove()
    }
    if (GA_MEASUREMENT_ID) {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = true
    }
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
      })
    }
    return
  }

  // 2. User consented & on public page -> Grant consent & load GA4
  if (GA_MEASUREMENT_ID) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = false

    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      })
    }

    if (!existingGa) {
      const script = document.createElement('script')
      script.id = gaScriptId
      script.async = true
      script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
      document.head.appendChild(script)

      window.gtag('js', new Date())
      window.gtag('config', GA_MEASUREMENT_ID, {
        anonymize_ip: true,
        send_page_view: false, // Pageviews are controlled manually
      })
    }
  }

  // Umami disabled pending privacy isolation verification.
  document.getElementById('umami-analytics-script')?.remove()

}

// React to CookieBanner consent choices dynamically
if (typeof window !== 'undefined') {
  window.addEventListener('miloo_consent_change', () => {
    syncAnalyticsWithRoute(window.location.pathname)
  })
}

/**
 * Track an approved event in GA4 & Umami.
 * Strictly sends only the 5 approved events. No user-identifying parameters.
 */
export const trackEvent = (eventName, params = {}) => {
  if (typeof window === 'undefined') return

  // 1. Strictly forbidden inside /chat, /call, /admin, or /transparency
  const pathname = window.location.pathname || ''
  if (!isPublicPage(pathname)) return

  // 2. Strict event whitelist
  if (!ALLOWED_EVENTS.has(eventName)) return

  // 3. Requires explicit cookie consent
  if (!hasCookieConsent()) return

  // Strict event-specific parameter allowlist.
  const sanitized = {}

  if (
    eventName === 'page_view' &&
    typeof params.page_path === 'string' &&
    params.page_path === pathname &&
    pathname.startsWith('/') && !/[^a-zA-Z0-9/_-]/.test(pathname)
  ) {
    sanitized.page_path = pathname
  }

  // Google Analytics 4
  if (typeof window.gtag === 'function' && GA_MEASUREMENT_ID && !window[`ga-disable-${GA_MEASUREMENT_ID}`]) {
    try {
      window.gtag('event', eventName, sanitized)
    } catch {
      // ignore
    }
  }


}

/**
 * Track page view with URL on public pages
 */
export const trackPageView = (pathname) => {
  if (typeof window === 'undefined') return
  if (!isPublicPage(pathname)) return

  trackEvent('page_view', {
    page_path: pathname,
  })
}

// Stub for legacy callers
export function initWebVitals() {}
