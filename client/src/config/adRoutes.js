// Single source of truth: where Google ads may appear. Default is DENY.
// Chat, call, admin, home, legal, contact, blog index and 404 never get ads.
const VIDEO_ONLY_SLUGS = [
  'how-webrtc-video-chat-works',
  'staying-safe-on-public-wifi-video-chat',
  'video-call-etiquette-and-body-language',
  'random-video-chat-india',
  'video-chat-no-signup',
  'protecting-privacy-in-video-chat',
]

export function isAdRoute(pathname, { videoChatEnabled = false } = {}) {
  const p = String(pathname || '').split('?')[0].split('#')[0]
  const m = p.match(/^\/blog\/([a-z0-9-]+)\/?$/)
  if (!m) return false
  if (!videoChatEnabled && VIDEO_ONLY_SLUGS.includes(m[1])) return false
  return true
}
