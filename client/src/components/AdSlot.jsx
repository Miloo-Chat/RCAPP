import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { isAdRoute } from '../config/adRoutes'
import { ADS_ENABLED, ADSENSE_CLIENT, ARTICLE_SLOT } from '../config/ads'
import { VIDEO_CHAT_ENABLED } from '../config/features'
import { adConsentGranted } from '../utils/adConsent'

/** One labeled ad unit with reserved height (no layout shift). Renders nothing when ads are off. */
export default function AdSlot({ slot = ARTICLE_SLOT, minHeight = 280 }) {
  const { pathname } = useLocation()
  const ok =
    ADS_ENABLED && !!slot &&
    isAdRoute(pathname, { videoChatEnabled: VIDEO_CHAT_ENABLED }) &&
    adConsentGranted()

  useEffect(() => {
    if (!ok) return
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}) } catch { /* ignore */ }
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
