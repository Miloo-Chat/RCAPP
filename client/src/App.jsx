import { useState, useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import Home from './pages/Home'
const HowItWorks = lazy(() => import('./pages/HowItWorks'))
const Safety = lazy(() => import('./pages/Safety'))
const FAQ = lazy(() => import('./pages/FAQ'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
const CommunityGuidelines = lazy(() => import('./pages/CommunityGuidelines'))
const CookiePolicy = lazy(() => import('./pages/CookiePolicy'))
const Transparency = lazy(() => import('./pages/Transparency'))
const BlogIndex = lazy(() => import('./pages/blog/BlogIndex'))
const StaySafeOnline = lazy(() => import('./pages/blog/StaySafeOnline'))
const SpotScams = lazy(() => import('./pages/blog/SpotScams'))
const PrivacyVideoChat = lazy(() => import('./pages/blog/PrivacyVideoChat'))
const ReportBlockAbuse = lazy(() => import('./pages/blog/ReportBlockAbuse'))
const GoodConversations = lazy(() => import('./pages/blog/GoodConversations'))
const OnlineHarassment = lazy(() => import('./pages/blog/OnlineHarassment'))
const OmegleAlternative = lazy(() => import('./pages/blog/OmegleAlternative'))
const RandomVideoChatIndia = lazy(() => import('./pages/blog/RandomVideoChatIndia'))
const StrangerChatIndia = lazy(() => import('./pages/blog/StrangerChatIndia'))
const VideoChatNoSignup = lazy(() => import('./pages/blog/VideoChatNoSignup'))
const HowWebRTCWorks = lazy(() => import('./pages/blog/HowWebRTCWorks'))
const HowMilooModerationWorks = lazy(() => import('./pages/blog/HowMilooModerationWorks'))
const SocialAnxietyAnonymousChat = lazy(() => import('./pages/blog/SocialAnxietyAnonymousChat'))
const LateNightChatLimits = lazy(() => import('./pages/blog/LateNightChatLimits'))
const ParentGuideTeensChat = lazy(() => import('./pages/blog/ParentGuideTeensChat'))
const PublicWifiVideoChat = lazy(() => import('./pages/blog/PublicWifiVideoChat'))
const VideoCallEtiquette = lazy(() => import('./pages/blog/VideoCallEtiquette'))
const WhyAnonymityMatters = lazy(() => import('./pages/blog/WhyAnonymityMatters'))
const PracticeLanguageStrangers = lazy(() => import('./pages/blog/PracticeLanguageStrangers'))
const VoiceChatWithStrangers = lazy(() => import('./pages/blog/VoiceChatWithStrangers'))
const NotFound = lazy(() => import('./pages/NotFound'))
import AdSenseScript from './components/AdSenseScript'
import CookieBanner from './components/CookieBanner'
import AgeGateModal from './components/AgeGateModal'
import { trackEvent, syncAnalyticsWithRoute, trackPageView, initWebVitals } from './utils/analytics'
import { AtmosphereProvider, useAtmosphere } from './context/AtmosphereContext'
import { VIDEO_CHAT_ENABLED, normalizeChatMode } from './config/features'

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
