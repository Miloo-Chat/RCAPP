import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { isAdRoute } from '../config/adRoutes'
import { ADS_ENABLED, ADSENSE_CLIENT } from '../config/ads'
import { VIDEO_CHAT_ENABLED } from '../config/features'
import { adConsentGranted } from '../utils/adConsent'

const SCRIPT_ID = 'adsense-public-script'

function removeAds() {
  document.getElementById(SCRIPT_ID)?.remove()
  document.querySelectorAll('ins.adsbygoogle').forEach((n) => n.remove())
}

/**
 * Loads the AdSense script only on allowlisted editorial routes
 * (see config/adRoutes.js), only when ads are enabled and consent allows.
 * Anywhere else it removes the script and any ad containers.
 */
export default function AdSenseScript() {
  const { pathname } = useLocation()

  useEffect(() => {
    const allowed =
      ADS_ENABLED &&
      isAdRoute(pathname, { videoChatEnabled: VIDEO_CHAT_ENABLED }) &&
      adConsentGranted()
    if (!allowed) {
      removeAds()
      return
    }
    if (document.getElementById(SCRIPT_ID)) return
    const s = document.createElement('script')
    s.id = SCRIPT_ID
    s.async = true
    s.crossOrigin = 'anonymous'
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE_CLIENT
    document.head.appendChild(s)
  }, [pathname])

  return null
}
