// Feature flags. Flip VIDEO_CHAT_ENABLED to true to bring video chat back.
export const VIDEO_CHAT_ENABLED = false

// Chat modes that are currently available to users.
export const AVAILABLE_CHAT_MODES = VIDEO_CHAT_ENABLED
  ? ['text', 'voice', 'video']
  : ['text', 'voice']

// Blog posts that are only about video chat. Hidden while video is disabled.
export const VIDEO_ONLY_BLOG_SLUGS = [
  'protecting-privacy-in-video-chat',
  'how-webrtc-video-chat-works',
  'staying-safe-on-public-wifi-video-chat',
  'video-call-etiquette-and-body-language',
  'random-video-chat-india',
  'video-chat-no-signup',
]

// Old links such as /chat?mode=video fall back to text chat.
export function normalizeChatMode(mode) {
  return AVAILABLE_CHAT_MODES.includes(mode) ? mode : 'text'
}
