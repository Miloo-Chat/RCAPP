// Run after npm run build. Checks the deployed static output, not account settings.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')
const publisher = 'google.com, pub-4205636224784725, DIRECT, f08c47fec0942fa0'
const ads = read('client/dist/ads.txt').trim()
assert.equal(ads, publisher)
assert.equal(read('ads.txt').trim(), ads)
assert.equal(read('client/public/ads.txt').trim(), ads)

const config = read('client/src/config/site.js')
assert.match(config, /export const ADS_ENABLED = false/)
assert.match(config, /export const SHOW_SEO_POSTS = false/)

const routes = ['/', '/chat', '/call', '/safety', '/about', '/privacy', '/terms', '/contact', '/community-guidelines', '/cookie-policy', '/transparency']
for (const route of routes) {
  const filename = route === '/' ? 'client/dist/index.html' : `client/dist${route}/index.html`
  const html = read(filename)
  assert.match(html, /google-adsense-account[^>]*ca-pub-4205636224784725/, `${route}: verification meta missing`)
  assert.doesNotMatch(html, /pagead2\.googlesyndication\.com|<ins[^>]*adsbygoogle/i, `${route}: ad code present`)
  assert.doesNotMatch(html, /clarity\.ms\/tag\//i, `${route}: session recorder present`)
}

const risky = ['omegle-alternative', 'random-video-chat-india', 'stranger-chat-india', 'video-chat-no-signup']
const sitemap = read('client/dist/sitemap.xml')
for (const slug of risky) {
  const route = `/blog/${slug}`
  const html = read(`client/dist${route}/index.html`)
  assert.match(html, /<meta name="robots" content="noindex"/, `${route}: noindex missing`)
  assert.match(html, new RegExp(`<link rel="canonical" href="https://miloo.chat${route}"`), `${route}: canonical mismatch`)
  assert.ok(!sitemap.includes(route), `${route}: present in sitemap`)
}

// The build writes dist/vercel.json only when production backend origins are supplied.
const headers = JSON.parse(read('client/vercel.json')).headers
for (const route of ['/chat(.*)', '/call(.*)']) {
  const rule = headers.find((item) => item.source === route)
  assert.ok(rule, `${route}: route header missing`)
  assert.ok(!JSON.stringify(rule).includes('pagead2.googlesyndication.com'), `${route}: ad domain allowed`)
}
for (const slug of risky) {
  const rule = headers.find((item) => item.source === `/blog/${slug}(.*)`)
  assert.ok(rule?.headers.some((header) => header.key === 'X-Robots-Tag' && header.value.includes('noindex')))
}

const analytics = read('client/src/utils/analytics.js')
assert.doesNotMatch(analytics, /ad_(?:storage|user_data|personalization): 'granted'/)
// Verify actual analytics parameter filtering.
const vm = require('node:vm')
const events = []

const context = {
  window: {
    location: { pathname: '/about' },
    addEventListener() {},
  },
  localStorage: {
    getItem: () => 'accepted',
  },
  GA_MEASUREMENT_ID: 'G-TEST000000',
}

const executable = analytics
  .replace(/^import .*$/gm, '')
  .replace(/^export /gm, '')

vm.createContext(context)
vm.runInContext(executable, context)

context.window.gtag = (...args) => events.push(args)

vm.runInContext(`
  trackEvent('page_view', {
    page_path: '/about',
    message: 'synthetic-message',
    content: 'synthetic-content',
    transcript: 'synthetic-transcript',
    email: 'test@example.invalid',
    token: 'synthetic-token',
    arbitrary: 'unexpected-value'
  })

  trackEvent('click_video_chat', {
    message: 'synthetic-message',
    arbitrary: 'unexpected-value'
  })

  trackEvent('unapproved_event', {
    content: 'synthetic-content'
  })

  window.location.pathname = '/chat'
  trackEvent('page_view', { page_path: '/chat' })

  window.location.pathname = '/about'
  localStorage.getItem = () => 'essential'
  trackEvent('page_view', { page_path: '/about' })
`, context)

assert.deepEqual(JSON.parse(JSON.stringify(events)), [
  ['event', 'page_view', { page_path: '/about' }],
  ['event', 'click_video_chat', {}],
])

console.log('PASS: Analytics parameter and consent isolation')
assert.doesNotMatch(analytics.match(/ALLOWED_EVENTS = new Set\(\[([\s\S]*?)\]\)/)?.[1] || '', /age_gate_result/)
assert.match(read('client/src/pages/ChatRoom.jsx'), /data-clarity-mask="true"/)

const rejected = spawnSync(process.execPath, ['client/prerender.js'], {
  cwd: root,
  env: { ...process.env, VITE_ADS_ENABLED: 'true' },
  encoding: 'utf8',
  timeout: 10000,
})
assert.notEqual(rejected.status, 0, 'ad-enable flag must fail closed')
assert.match(`${rejected.stdout}${rejected.stderr}`, /Ad serving is disabled/)

console.log('AdSense preflight passed: publisher ID, ad isolation, consent defaults, risky-page indexing, and fail-closed build flag.')
