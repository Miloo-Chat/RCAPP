import assert from 'node:assert/strict'
import { isAdRoute } from '../src/config/adRoutes.js'

const deny = ['/', '/chat', '/chat?mode=text', '/call', '/admin', '/cookie', '/privacy', '/terms',
  '/cookie-policy', '/contact', '/faq', '/about', '/safety', '/how-it-works', '/transparency',
  '/community-guidelines', '/404', '/blog', '/blog/', '/blog/x/chat',
  '/blog/video-chat-no-signup', '/blog/how-webrtc-video-chat-works', '/blog/random-video-chat-india',
  '/blog/omegle-alternative', '/blog/stranger-chat-india']
const allow = ['/blog/stay-safe-talking-to-strangers-online', '/blog/how-miloo-moderation-works/']

deny.forEach((p) => assert.equal(isAdRoute(p), false, 'must be ad-free: ' + p))
allow.forEach((p) => assert.equal(isAdRoute(p), true, 'should allow: ' + p))
console.log('ad-route tests passed:', deny.length + allow.length)
