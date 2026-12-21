// client/src/components/watercolor/ChatButtons.jsx
//
// Primary & secondary chat action buttons:
// - Left / first on mobile: "Start voice chat" (solid cream fill, dark ink, mic icon)
// - Right / second on mobile: "Start text chat" (outline, chat icon)
// - Font: DM Sans 600 (--fs-button: 1.0625rem) on ALL buttons.
// - Captions: Caveat 500 (--fs-caption: 1.25rem) centered directly beneath each button.

import { useState, useCallback } from 'react'
import { VIDEO_CHAT_ENABLED } from '../../config/features'
import { playWaterDrop } from './soundEngine'

export default function ChatButtons({
  onStartText,
  onStartVideo,
  onStartVoice,
  atmosphere,
  align = 'center',
}) {
  const isNight = atmosphere?.isNight ?? false
  const [hoveredBtn, setHoveredBtn] = useState(null)
  const [clickedBtn, setClickedBtn] = useState(null)

  const warmChatChunk = useCallback(() => {
    import('../../pages/ChatRoom').catch(() => {})
  }, [])

  const handleClickText = useCallback(() => {
    setClickedBtn('text')
    playWaterDrop()
    setTimeout(() => {
      onStartText?.()
      setClickedBtn(null)
    }, 280)
  }, [onStartText])

  const handleClickVideo = useCallback(() => {
    setClickedBtn('video')
    playWaterDrop()
    setTimeout(() => {
      onStartVideo?.()
      setClickedBtn(null)
    }, 280)
  }, [onStartVideo])

  const handleClickVoice = useCallback(() => {
    setClickedBtn('voice')
    playWaterDrop()
    setTimeout(() => {
      onStartVoice?.()
      setClickedBtn(null)
    }, 280)
  }, [onStartVoice])

  const isDarkPaper = (Array.isArray(atmosphere?.paperBgRgb)
    ? (atmosphere.paperBgRgb[0] * 0.299 + atmosphere.paperBgRgb[1] * 0.587 + atmosphere.paperBgRgb[2] * 0.114)
    : (Array.isArray(atmosphere?.paperBg)
      ? (atmosphere.paperBg[0] * 0.299 + atmosphere.paperBg[1] * 0.587 + atmosphere.paperBg[2] * 0.114)
      : (isNight ? 50 : 240))) < 128

  const isLeft = align === 'left'
  const birdFill = isDarkPaper ? 'var(--text)' : '#1E1B18'
  const eyeFill = isDarkPaper ? 'var(--bg)' : '#F3EEE3'

  const perchedBirdIcon = (
    <svg width="28" height="26" viewBox="0 0 28 26" fill={birdFill}>
      <path d="M 6 18 C 3 12 5 6 11 5 C 14 4 18 6 17 10 C 16 13 13 16 9 18 Z" />
      <circle cx="13" cy="6.5" r="3.2" />
      <path d="M 15 5.5 L 21 6.5 L 15 8 Z" />
      <path d="M 5 17 C 3 20 2 23 1 25 C 3 24 5 21 7 18 Z" />
      <path d="M 7 19 L 6 24 M 11 19 L 10 24" stroke={birdFill} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="14" cy="6" r="0.6" fill={eyeFill} />
    </svg>
  )

  return (
    <div
      className={`miloo-main-action-buttons ${isLeft ? 'is-split-left' : 'is-centered'}`}
      role="group"
      aria-label="Start chatting"
    >
      {/* ── BUTTON 1 (PRIMARY, LEFT / FIRST ON MOBILE): START VOICE CHAT ── */}
      <div className="btn-column-wrapper">
        <div className="btn-perch-wrapper">
          <div
            className={`btn-perched-bird ${hoveredBtn === 'voice' ? 'visible' : ''} ${clickedBtn === 'voice' ? 'flying' : ''}`}
            aria-hidden="true"
          >
            {perchedBirdIcon}
          </div>

          <button
            type="button"
            onClick={handleClickVoice}
            onMouseEnter={() => { setHoveredBtn('voice'); warmChatChunk() }}
            onFocus={warmChatChunk}
            onMouseLeave={() => setHoveredBtn((c) => (c === 'voice' ? null : c))}
            aria-label="Start voice chat with a real stranger"
            className={`miloo-chat-btn voice-chat-btn ${isDarkPaper ? 'is-dark' : 'is-light'}`}
          >
            <span className="btn-ink-icon btn-icon-shift" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </span>
            <span className="btn-label-text">Start voice chat</span>
          </button>
        </div>

        <div className="btn-handwritten-caption">just your voice</div>
      </div>

      {/* ── BUTTON 2 (SECONDARY, RIGHT / SECOND ON MOBILE): START TEXT CHAT ── */}
      <div className="btn-column-wrapper">
        <div className="btn-perch-wrapper">
          <div
            className={`btn-perched-bird ${hoveredBtn === 'text' ? 'visible' : ''} ${clickedBtn === 'text' ? 'flying' : ''}`}
            aria-hidden="true"
          >
            {perchedBirdIcon}
          </div>

          <button
            type="button"
            onClick={handleClickText}
            onMouseEnter={() => { setHoveredBtn('text'); warmChatChunk() }}
            onFocus={warmChatChunk}
            onMouseLeave={() => setHoveredBtn((c) => (c === 'text' ? null : c))}
            aria-label="Start text chat with a real stranger"
            className={`miloo-chat-btn text-chat-btn ${isDarkPaper ? 'is-dark' : 'is-light'}`}
          >
            <span className="btn-ink-icon btn-icon-shift" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <span className="btn-label-text">Start text chat</span>
          </button>
        </div>

        <div className="btn-handwritten-caption">chat with words</div>
      </div>

      {VIDEO_CHAT_ENABLED && (
        <div className="btn-column-wrapper">
          <div className="btn-perch-wrapper">
            <div
              className={`btn-perched-bird ${hoveredBtn === 'video' ? 'visible' : ''} ${clickedBtn === 'video' ? 'flying' : ''}`}
              aria-hidden="true"
            >
              {perchedBirdIcon}
            </div>

            <button
              type="button"
              onClick={handleClickVideo}
              onMouseEnter={() => setHoveredBtn('video')}
              onMouseLeave={() => setHoveredBtn((c) => (c === 'video' ? null : c))}
              aria-label="Start video chat with a real stranger"
              className={`miloo-chat-btn video-chat-btn ${isDarkPaper ? 'is-dark' : 'is-light'}`}
            >
              <span className="btn-ink-icon btn-icon-shift" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="5" width="13" height="14" rx="2.5" ry="2.5" />
                  <path d="M15 10l5-3v10l-5-3v-4z" />
                </svg>
              </span>
              <span className="btn-label-text">Start video chat</span>
            </button>
          </div>

          <div className="btn-handwritten-caption">see a face</div>
        </div>
      )}
    </div>
  )
}
