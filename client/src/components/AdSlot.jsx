import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { isAdRoute } from '../config/adRoutes'
import { ADS_ENABLED, ADSENSE_CLIENT, ARTICLE_SLOT } from '../config/ads'
import { VIDEO_CHAT_ENABLED } from '../config/features'
import { adConsentGranted } from '../utils/adConsent'

/**
 * One labeled ad unit with reserved height (no layout shift).
 * Renders nothing on the server and until after mount, so it never causes a
 * hydration mismatch. Renders nothing when ads are off, the route is not
 * allowlisted, or consent is not granted.
 */
export default function AdSlot({ slot = ARTICLE_SLOT, minHeight = 280 }) {
  const { pathname } = useLocation()
  const [ok, setOk] = useState(false)

  useEffect(() => {
    const check = () =>
      setOk(
        ADS_ENABLED &&
          !!slot &&
          isAdRoute(pathname, { videoChatEnabled: VIDEO_CHAT_ENABLED }) &&
          adConsentGranted()
      )
    check()
    window.addEventListener('miloo_consent_change', check)
    return () => window.removeEventListener('miloo_consent_change', check)
  }, [pathname, slot])

  useEffect(() => {
    if (!ok) return
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      /* ignore */
    }
  }, [ok])

  if (!ok) return null
  return (
    <aside aria-label="Advertisement" style={{ margin: '32px auto', maxWidth: 728, textAlign: 'center' }}>
      <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>Advertisement</div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block', minHeight }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  )
}
