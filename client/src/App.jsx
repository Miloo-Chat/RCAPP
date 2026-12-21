import { useState, useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import AdSenseScript from './components/AdSenseScript'
import CookieBanner from './components/CookieBanner'
import AgeGateModal from './components/AgeGateModal'
import { trackEvent, syncAnalyticsWithRoute, trackPageView, initWebVitals } from './utils/analytics'
import { AtmosphereProvider, useAtmosphere } from './context/AtmosphereContext'
import { VIDEO_CHAT_ENABLED, normalizeChatMode } from './config/features'

// Public pages: code-split in the browser, but imported eagerly during prerender.
// renderToString cannot render lazy() components, which left every inner page body empty.
// import.meta.env.SSR is replaced at build time, so the browser bundle keeps lazy loading
// and only the prerender (server) build imports the pages eagerly.
const pageModules = import.meta.env.SSR
  ? import.meta.glob(['./pages/**/*.jsx', '!./pages/ChatRoom.jsx', '!./pages/AdminModeration.jsx', '!./pages/admin/**'], { eager: true })
  : import.meta.glob(['./pages/**/*.jsx', '!./pages/ChatRoom.jsx', '!./pages/AdminModeration.jsx', '!./pages/admin/**'])
const pageOf = (path) => {
  const entry = pageModules['./pages/' + path + '.jsx']
  if (!entry) throw new Error('Page module not found: ' + path)
  return import.meta.env.SSR ? entry.default : lazy(entry)
}
const HowItWorks = pageOf('HowItWorks')
const Safety = pageOf('Safety')
const FAQ = pageOf('FAQ')
const About = pageOf('About')
const Contact = pageOf('Contact')
const Privacy = pageOf('Privacy')
const Terms = pageOf('Terms')
const CommunityGuidelines = pageOf('CommunityGuidelines')
const CookiePolicy = pageOf('CookiePolicy')
const Transparency = pageOf('Transparency')
const BlogIndex = pageOf('blog/BlogIndex')
const StaySafeOnline = pageOf('blog/StaySafeOnline')
const SpotScams = pageOf('blog/SpotScams')
const PrivacyVideoChat = pageOf('blog/PrivacyVideoChat')
const ReportBlockAbuse = pageOf('blog/ReportBlockAbuse')
const GoodConversations = pageOf('blog/GoodConversations')
const OnlineHarassment = pageOf('blog/OnlineHarassment')
const OmegleAlternative = pageOf('blog/OmegleAlternative')
const RandomVideoChatIndia = pageOf('blog/RandomVideoChatIndia')
const StrangerChatIndia = pageOf('blog/StrangerChatIndia')
const VideoChatNoSignup = pageOf('blog/VideoChatNoSignup')
const HowWebRTCWorks = pageOf('blog/HowWebRTCWorks')
const HowMilooModerationWorks = pageOf('blog/HowMilooModerationWorks')
const SocialAnxietyAnonymousChat = pageOf('blog/SocialAnxietyAnonymousChat')
const LateNightChatLimits = pageOf('blog/LateNightChatLimits')
const ParentGuideTeensChat = pageOf('blog/ParentGuideTeensChat')
const PublicWifiVideoChat = pageOf('blog/PublicWifiVideoChat')
const VideoCallEtiquette = pageOf('blog/VideoCallEtiquette')
const WhyAnonymityMatters = pageOf('blog/WhyAnonymityMatters')
const PracticeLanguageStrangers = pageOf('blog/PracticeLanguageStrangers')
const VoiceChatWithStrangers = pageOf('blog/VoiceChatWithStrangers')
const NotFound = pageOf('NotFound')


// Lazy load real-time ChatRoom and AdminModeration to isolate socket.io and WebRTC from public bundle
// On the server (prerender via renderToString) Suspense is not supported, so a lazy()
// component would abort the whole route tree and leave the page body empty. These two
// pages are private/noindex and are not prerendered, so render a plain placeholder there.
const IS_SERVER = typeof window === 'undefined'
const ServerPlaceholder = () => <div className="page" style={{ minHeight: '100dvh', background: 'var(--bg-0)' }} />
const ChatRoom = IS_SERVER ? ServerPlaceholder : lazy(() => import('./pages/ChatRoom'))
const AdminModeration = IS_SERVER ? ServerPlaceholder : lazy(() => import('./pages/AdminModeration'))

// While video chat is disabled, video-only blog posts redirect to the blog index.
const videoOnly = (el) => (VIDEO_CHAT_ENABLED ? el : <Navigate to="/blog" replace />)

export function AppRoutes() {
  const navigate = useNavigate()
  const location = useLocation()

  const [selectedMood, setSelectedMood] = useState('any')
  const [selectedIntent, setSelectedIntent] = useState('random')
  const [safeMode, setSafeMode] = useState(false)
  const [chatMode, setChatMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const modeParam = new URLSearchParams(window.location.search).get('mode')
      if (modeParam === 'text' || modeParam === 'video' || modeParam === 'voice') return normalizeChatMode(modeParam)
    }
    return 'text'
  })
  const [ageGateOpen, setAgeGateOpen] = useState(false)

  useEffect(() => {
    const modeParam = new URLSearchParams(location.search).get('mode')
    if (modeParam === 'text' || modeParam === 'video' || modeParam === 'voice') {
      setChatMode(normalizeChatMode(modeParam))
    }
  }, [location.search])

  const { isNight, cycleMode } = useAtmosphere()
  const theme = isNight ? 'dark' : 'light'
  const toggleTheme = cycleMode

  useEffect(() => {
    syncAnalyticsWithRoute(location.pathname)
    trackPageView(location.pathname)
  }, [location.pathname])

  useEffect(() => {
    initWebVitals()
  }, [])

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === 'Escape' && location.pathname !== '/') {
        navigate('/')
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [location.pathname, navigate])

  const startTextChat = () => {
    trackEvent('click_text_chat')
    goToChat({ mood: 'any', intent: 'random', safeMode: false, chatMode: 'text' })
  }

  const startVideoChat = () => {
    trackEvent('click_video_chat')
    goToChat({ mood: 'any', intent: 'random', safeMode: false, chatMode: normalizeChatMode('video') })
  }

  const startVoiceChat = () => {
    trackEvent('click_voice_chat')
    goToChat({ mood: 'any', intent: 'random', safeMode: false, chatMode: 'voice' })
  }

  const goToChat = ({ mood, intent, safeMode: safe, chatMode: mode }) => {
    setSelectedMood(mood || 'any')
    setSelectedIntent(intent || 'random')
    setSafeMode(safe || false)
    setChatMode(mode || 'video')
    syncAnalyticsWithRoute('/chat')
    window.location.assign('/chat?mode=' + (mode || 'video')) // miloo-mode-url
  }

  const goHome = () => {
    setChatMode('text')
    navigate('/')
  }

  // Verify age confirmation from localStorage or sessionStorage
  const isAgeVerified = () => {
    try {
      return (
        localStorage.getItem('miloo_age_confirmed') === 'true' ||
        sessionStorage.getItem('miloo_age_confirmed') === 'true'
      )
    } catch {
      return false
    }
  }

  return (
    <>
      {/* AdSense injected exclusively on allowed public content pages */}
      <AdSenseScript />

      {/* Global GDPR/AdSense Cookie & Privacy Consent Banner */}
      <CookieBanner />

      <Suspense fallback={<div className="page" style={{ minHeight: '100dvh', background: 'var(--bg)' }} />}>
      <Routes>
        {/* Core Public Pages */}
        <Route
          path="/"
          element={
            <Home
              onStartText={startTextChat}
              onStartVideo={startVideoChat}
              onStartVoice={startVoiceChat}
              onTerms={() => navigate('/terms')}
              theme={theme}
              onToggleTheme={toggleTheme}
            />
          }
        />
        <Route
          path="/how-it-works"
          element={<HowItWorks theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/safety"
          element={<Safety theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/safety-center"
          element={<Navigate to="/safety" replace />}
        />
        <Route
          path="/faq"
          element={<FAQ theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/about"
          element={<About theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/contact"
          element={<Contact theme={theme} onToggleTheme={toggleTheme} />}
        />

        {/* Legal & Compliance Pages */}
        <Route
          path="/privacy"
          element={<Privacy theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/terms"
          element={<Terms theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/community-guidelines"
          element={<CommunityGuidelines theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/transparency"
          element={<Transparency theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/cookie-policy"
          element={<CookiePolicy theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/cookie"
          element={<Navigate to="/cookie-policy" replace />}
        />

        {/* Blog Publication & Original Articles */}
        <Route
          path="/blog"
          element={<BlogIndex theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/voice-chat-with-strangers"
          element={<VoiceChatWithStrangers theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/stay-safe-talking-to-strangers-online"
          element={<StaySafeOnline theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/how-to-spot-scams-on-chat-sites"
          element={<SpotScams theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/protecting-privacy-in-video-chat"
          element={videoOnly(<PrivacyVideoChat theme={theme} onToggleTheme={toggleTheme} />)}
        />
        <Route
          path="/blog/how-to-report-and-block-abusive-users"
          element={<ReportBlockAbuse theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/tips-for-starting-good-conversation-with-stranger"
          element={<GoodConversations theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/what-to-do-if-someone-harasses-you-online"
          element={<OnlineHarassment theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/omegle-alternative"
          element={<OmegleAlternative theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/random-video-chat-india"
          element={videoOnly(<RandomVideoChatIndia theme={theme} onToggleTheme={toggleTheme} />)}
        />
        <Route
          path="/blog/stranger-chat-india"
          element={<StrangerChatIndia theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/video-chat-no-signup"
          element={videoOnly(<VideoChatNoSignup theme={theme} onToggleTheme={toggleTheme} />)}
        />

        <Route
          path="/blog/how-webrtc-video-chat-works"
          element={videoOnly(<HowWebRTCWorks theme={theme} onToggleTheme={toggleTheme} />)}
        />
        <Route
          path="/blog/how-miloo-moderation-works"
          element={<HowMilooModerationWorks theme={theme} onToggleTheme={toggleTheme} />}
        />

        <Route
          path="/blog/social-anxiety-and-anonymous-conversation"
          element={<SocialAnxietyAnonymousChat theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/healthy-limits-for-late-night-chatting"
          element={<LateNightChatLimits theme={theme} onToggleTheme={toggleTheme} />}
        />

        <Route
          path="/blog/parent-guide-to-teens-and-online-chat"
          element={<ParentGuideTeensChat theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/staying-safe-on-public-wifi-video-chat"
          element={videoOnly(<PublicWifiVideoChat theme={theme} onToggleTheme={toggleTheme} />)}
        />
        <Route
          path="/blog/video-call-etiquette-and-body-language"
          element={videoOnly(<VideoCallEtiquette theme={theme} onToggleTheme={toggleTheme} />)}
        />
        <Route
          path="/blog/why-anonymity-matters-online"
          element={<WhyAnonymityMatters theme={theme} onToggleTheme={toggleTheme} />}
        />
        <Route
          path="/blog/practicing-a-new-language-with-strangers"
          element={<PracticeLanguageStrangers theme={theme} onToggleTheme={toggleTheme} />}
        />

        {/* Private Real-Time Chat Room (Strictly 18+ Gate) */}
        <Route
          path="/chat"
          element={
            isAgeVerified() ? (
              <Suspense fallback={<div className="page" style={{ minHeight: '100dvh', background: 'var(--bg-0)' }} />}>
                <ChatRoom
                  mood={selectedMood || 'any'}
                  intent={selectedIntent || 'random'}
                  safeMode={safeMode}
                  chatMode={chatMode}
                  theme={theme}
                  onToggleTheme={toggleTheme}
                  onExit={goHome}
                />
              </Suspense>
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/call"
          element={<Navigate to="/chat" replace />}
        />

        {/* Admin Moderation Portal */}
        <Route
          path="/admin"
          element={
            <Suspense fallback={<div className="page" style={{ minHeight: '100dvh', background: 'var(--bg-0)' }} />}>
              <AdminModeration theme={theme} onToggleTheme={toggleTheme} />
            </Suspense>
          }
        />

        {/* 404 Route */}
        <Route
          path="/404"
          element={<NotFound theme={theme} onToggleTheme={toggleTheme} />}
        />

        {/* Catch-all 404 Not Found Page */}
        <Route
          path="*"
          element={<NotFound theme={theme} onToggleTheme={toggleTheme} />}
        />
      </Routes>
      </Suspense>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AtmosphereProvider>
        <AppRoutes />
      </AtmosphereProvider>
    </BrowserRouter>
  )
}
