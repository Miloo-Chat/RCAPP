// Single source of truth: where Google ads may appear. Default is DENY.
// Chat, call, admin, home, legal, contact, blog index and 404 never get ads.

// Video-only posts: redirected/hidden while video chat is off.
const VIDEO_ONLY_SLUGS = [
  'how-webrtc-video-chat-works',
  'staying-safe-on-public-wifi-video-chat',
  'video-call-etiquette-and-body-language',
  'random-video-chat-india',
  'video-chat-no-signup',
  'protecting-privacy-in-video-chat',
]

// Posts kept noindex (SHOW_SEO_POSTS = false): never show ads on them.
const NOINDEX_SLUGS = ['omegle-alternative', 'stranger-chat-india']

export function isAdRoute(pathname, { videoChatEnabled = false } = {}) {
  const p = String(pathname || '').split('?')[0].split('#')[0]
  const m = p.match(/^\/blog\/([a-z0-9-]+)\/?$/)
  if (!m) return false
  const slug = m[1]
  if (NOINDEX_SLUGS.includes(slug)) return false
  if (!videoChatEnabled && VIDEO_ONLY_SLUGS.includes(slug)) return false
  return true
}
