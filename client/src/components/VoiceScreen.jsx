// client/src/components/VoiceScreen.jsx
// Voice-chat screen for Miloo. Uses the site's existing theme variables only.
// Matching / WebRTC / reporting all live in ChatRoom.jsx; this file is UI only.
import { notifyTyping, stopTyping } from '../utils/typingBus'
import { useCallback, useEffect, useRef, useState } from 'react'

const FRIENDS_KEY = 'miloo_voice_friends'
const MAX_FRIENDS = 50

function loadFriends() {
  try {
    const raw = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((f) => f && typeof f.name === 'string') : []
  } catch {
    return []
  }
}

function saveFriends(list) {
  try {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(list.slice(0, MAX_FRIENDS)))
  } catch {
    /* storage unavailable: friends simply won't persist */
  }
}

// Single-stroke line icons only (no filled shapes, no flags, no emojis)
const Icon = {
  phone: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  ),
  end: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
      <line x1="23" y1="1" x2="1" y2="23" />
    </svg>
  ),
  skip: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="5 4 15 12 5 20 5 4" />
      <line x1="19" y1="5" x2="19" y2="19" />
    </svg>
  ),
  mic: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
    </svg>
  ),
  micOff: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
      <line x1="12" y1="19" x2="12" y2="23" />
    </svg>
  ),
  userPlus: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="8.5" cy="7" r="4" />
      <line x1="20" y1="8" x2="20" y2="14" />
      <line x1="23" y1="11" x2="17" y2="11" />
    </svg>
  ),
  send: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  ),
  close: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  ),
}

function formatTime(total) {
  const m = Math.floor(total / 60)
  const s = String(total % 60).padStart(2, '0')
  return `${m}:${s}`
}

export default function VoiceScreen({
  status,
  hasPartner,
  matchSeconds = 0,
  iceState = 'new',
  remoteStream,
  remoteStreamVersion,
  messages = [],
  sendText,
  scrollRef,
  isStrangerTyping,
  isMuted,
  onToggleMute,
  autoCall,
  onToggleAuto,
  onCall,
  onEnd,
  onSkip,
  onReport, // kept in props for compatibility; Report lives in the shared header
}) {
  const phase =
    status === 'connected'
      ? 'connected'
      : status === 'waiting'
        ? hasPartner
          ? 'linking'
          : 'searching'
        : status === 'connecting'
          ? 'asking'
          : status === 'partner_left'
            ? 'left'
            : status === 'cam_error'
              ? 'error'
              : 'idle'

  const unstable = phase === 'connected' && (iceState === 'disconnected' || iceState === 'failed')

  // ── remote audio playback ──
  const audioRef = useRef(null)
  const [soundBlocked, setSoundBlocked] = useState(false)
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    if (remoteStream) {
      if (el.srcObject !== remoteStream) el.srcObject = remoteStream
      const p = el.play()
      if (p && typeof p.then === 'function') {
        p.then(() => setSoundBlocked(false)).catch(() => setSoundBlocked(true))
      }
    } else {
      el.srcObject = null
    }
  }, [remoteStream, remoteStreamVersion])

  const enableSound = useCallback(() => {
    const el = audioRef.current
    if (!el) return
    el.play().then(() => setSoundBlocked(false)).catch(() => {})
  }, [])

  // ── call timer ──
  const [secs, setSecs] = useState(0)
  useEffect(() => {
    if (phase !== 'connected') {
      setSecs(0)
      return undefined
    }
    const t0 = Date.now()
    const id = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 1000)
    return () => clearInterval(id)
  }, [phase])

  const [draft, setDraft] = useState('')
  const submitDraft = (e) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text || phase !== 'connected') return
    sendText(text)
    setDraft('')
  }

  // ── friends (device-only, no database) ──
  const [friends, setFriends] = useState(loadFriends)
  const [naming, setNaming] = useState(false)
  const [nickname, setNickname] = useState('')
  const [friendsOpen, setFriendsOpen] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (phase !== 'connected') setNaming(false)
  }, [phase])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(id)
  }, [toast])

  const saveFriend = (e) => {
    e.preventDefault()
    const name = nickname.trim().slice(0, 20)
    if (!name) return
    if (friends.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      setToast('That nickname is already saved.')
      return
    }
    const next = [{ id: `f_${Date.now()}`, name, savedAt: Date.now() }, ...friends].slice(0, MAX_FRIENDS)
    setFriends(next)
    saveFriends(next)
    setNickname('')
    setNaming(false)
    setToast(`Saved ${name}.`)
  }

  const removeFriend = (id) => {
    const next = friends.filter((f) => f.id !== id)
    setFriends(next)
    saveFriends(next)
  }

  // ── copy (matches voice rules: plain, calm, no emojis, no ellipses, no em dashes) ──
  const copy = {
    idle: ['Ready when you are', 'Tap Call to talk to someone new.'],
    asking: ['Allow microphone', 'Choose Allow in your browser.'],
    searching: ['Your bird is on the wire.', "We'll let you know when someone lands."],
    linking: ['Connecting', 'Setting up audio.'],
    connected: unstable
      ? ['Lost the connection.', 'Try again.']
      : ["You're talking.", 'Say hi.'],
    left: ['They flew off.', 'Ready to talk to someone new?'],
    error: ['Microphone blocked', "Can't use your microphone. Allow it in your browser settings, then try again."],
  }[phase]

  const live = phase === 'connected' || phase === 'searching' || phase === 'linking'
  const inCall = phase === 'connected'
  const showEnd = phase === 'asking' || phase === 'searching' || phase === 'linking' || phase === 'connected'
  const canSend = inCall && !!draft.trim()

  return (
    <div className="vs-root">
      <style>{VS_CSS}</style>
      <audio ref={audioRef} autoPlay playsInline />

      <section className="vs-stage" aria-label="Voice chat">
        {/* Theme-aware pale moon disc with perched bird silhouette on a thin wire */}
        <div className={`vs-moon-wrap${live ? ' live' : ''}${inCall ? ' speaking' : ''}`} aria-hidden="true">
          <span className="vs-ring vs-ring-1" />
          <span className="vs-ring vs-ring-2" />
          <span className="vs-ring vs-ring-3" />
          <div className="vs-moon">
            <svg viewBox="0 0 220 220" className="vs-moon-svg">
              <path
                d="M -6 116 Q 110 128 226 116"
                fill="none"
                stroke="var(--wire-color, var(--text-2))"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.7"
              />
              <g>
                <line x1="108" y1="120" x2="108" y2="124" stroke="var(--bird-color, #0E1128)" strokeWidth="1.6" />
                <line x1="113" y1="120" x2="113" y2="124" stroke="var(--bird-color, #0E1128)" strokeWidth="1.6" />
                <ellipse cx="110" cy="109" rx="10" ry="12" fill="var(--bird-color, #0E1128)" />
                <circle cx="113" cy="96" r="6" fill="var(--bird-color, #0E1128)" />
                <polygon points="118,95 125,97 118,99" fill="var(--ink)" />
                <circle cx="115" cy="95" r="1.1" fill="var(--sun-moon-wash, #E4E8F3)" />
                <path d="M 102 114 L 92 126 L 105 118 Z" fill="var(--bird-color, #0E1128)" />
              </g>
            </svg>
          </div>
        </div>

        <div className="vs-copy">
          <h2 className="vs-title" role="status" aria-live="polite">{copy[0]}</h2>
          <p className="vs-sub">{copy[1]}</p>
          {(phase === 'searching' || inCall) && (
            <p className="vs-timer" aria-live="off">
              {phase === 'searching' ? `Waiting ${formatTime(matchSeconds)}` : formatTime(secs)}
            </p>
          )}
        </div>

        {phase === 'left' && (
          <button type="button" className="vs-primary-pill" onClick={onCall}>
            Find someone new
          </button>
        )}

        {soundBlocked && inCall && (
          <button type="button" className="vs-outline-pill" onClick={enableSound}>
            Turn on sound
          </button>
        )}

        <div className="vs-controls">
          <div className="vs-ctrl-item">
            {showEnd ? (
              <button
                type="button"
                className="vs-round vs-round-end"
                onClick={onEnd}
                aria-label={inCall ? 'End call' : 'Cancel'}
              >
                {Icon.end}
              </button>
            ) : (
              <button
                type="button"
                className="vs-round vs-round-call"
                onClick={onCall}
                aria-label="Call"
              >
                {Icon.phone}
              </button>
            )}
            <span className="vs-ctrl-label vs-ctrl-label-primary">{showEnd ? (inCall ? 'End' : 'Cancel') : 'Call'}</span>
          </div>

          <div className="vs-ctrl-item">
            <button
              type="button"
              className="vs-round vs-round-outline"
              onClick={() => { if (inCall) onSkip() }}
              aria-disabled={!inCall}
              aria-label="Skip"
            >
              {Icon.skip}
            </button>
            <span className="vs-ctrl-label">Skip</span>
          </div>

          <div className="vs-ctrl-item">
            <button
              type="button"
              className={`vs-round vs-round-outline${isMuted ? ' is-muted' : ''}`}
              onClick={() => { if (inCall) onToggleMute() }}
              aria-disabled={!inCall}
              aria-pressed={isMuted}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? Icon.micOff : Icon.mic}
            </button>
            <span className="vs-ctrl-label">{isMuted ? 'Unmute' : 'Mute'}</span>
          </div>

          <div className="vs-ctrl-item">
            <button
              type="button"
              className="vs-round vs-round-outline"
              onClick={() => { if (inCall) setNaming((v) => !v) }}
              aria-disabled={!inCall}
              aria-label="Add friend"
            >
              {Icon.userPlus}
            </button>
            <span className="vs-ctrl-label">Add friend</span>
          </div>
        </div>

        {naming && (
          <form className="vs-name" onSubmit={saveFriend}>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
              placeholder="Any nickname (not a real name)"
              aria-label="Any nickname (not a real name)"
              autoFocus
            />
            <button type="submit" disabled={!nickname.trim()}>
              Save
            </button>
          </form>
        )}

        <div className="vs-row">
          <label className="vs-switch">
            <input
              type="checkbox"
              role="switch"
              checked={autoCall}
              onChange={onToggleAuto}
              aria-label="Auto connect"
            />
            <span className="track" aria-hidden="true">
              <span className="thumb" />
            </span>
            <span>Auto connect</span>
          </label>
          <button type="button" className="vs-link" onClick={() => setFriendsOpen(true)}>
            <span>Friends</span>
            <span className="vs-count">{friends.length}</span>
          </button>
        </div>

        {toast && <div className="vs-toast" role="status">{toast}</div>}
      </section>

      <aside className="vs-chat" aria-label="Chat">
        <div className="vs-chat-head">
          <span>Chat</span>
        </div>
        <div className="vs-msgs" ref={scrollRef}>
          {messages.length === 0 && (
            <div className="vs-empty">
              {inCall ? 'A bird landed. Say hi.' : 'Messages show up here once someone lands.'}
            </div>
          )}
          {messages.map((m, i) => (
            <div key={m.id || i} className={`vs-msg ${m.from}`}>
              <span>{m.text}</span>
              <time>{m.time}</time>
            </div>
          ))}
          {isStrangerTyping && (
            <div className="vs-typing">
              <span className="vs-dots"><i></i><i></i><i></i></span>
              Typing
            </div>
          )}
        </div>
        <form className="vs-compose" onSubmit={(e) => { stopTyping(); submitDraft(e) }}>
          <div className="vs-input-pill">
            <input
              value={draft}
              onChange={(e) => { setDraft(e.target.value); if (inCall) notifyTyping(e.target.value) }}
              placeholder={inCall ? 'Say hi' : 'Say hi. It sends when someone lands.'}
              maxLength={500}
              aria-label={inCall ? 'Say hi' : 'Say hi. It sends when someone lands.'}
            />
            <button
              type="submit"
              className={`vs-send${canSend ? ' ready' : ''}`}
              disabled={!canSend}
              aria-label="Send message"
            >
              {Icon.send}
            </button>
          </div>
        </form>
      </aside>

      {friendsOpen && (
        <div className="vs-overlay" onClick={() => setFriendsOpen(false)}>
          <div className="vs-modal" role="dialog" aria-label="Friends" onClick={(e) => e.stopPropagation()}>
            <div className="vs-chat-head">
              <span>Friends</span>
              <button type="button" className="vs-x" onClick={() => setFriendsOpen(false)} aria-label="Close">
                {Icon.close}
              </button>
            </div>
            <p className="vs-note">
              Nicknames stay on this device. Use any nickname, never a real name.
            </p>
            <ul className="vs-flist">
              {friends.length === 0 && <li className="vs-empty">No friends saved yet.</li>}
              {friends.map((f) => (
                <li key={f.id}>
                  <span>{f.name}</span>
                  <button type="button" onClick={() => removeFriend(f.id)} aria-label={`Remove ${f.name}`}>
                    {Icon.close}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

const VS_CSS = `
.vs-root{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:16px;padding:12px clamp(16px,4vw,48px) max(12px,env(safe-area-inset-bottom));overflow-y:auto;overscroll-behavior:contain;width:100%;max-width:1200px;margin:0 auto;box-sizing:border-box}
@media(min-width:900px){.vs-root{flex-direction:row;align-items:center;justify-content:center;gap:clamp(32px,5vw,64px);padding:clamp(16px,3vw,32px) clamp(16px,4vw,48px);overflow:hidden}}

.vs-stage{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;flex:0 0 auto;min-width:0;width:100%;max-width:480px}
@media(min-width:900px){.vs-stage{flex:1 1 420px;gap:20px}}

/* Pale moon disc with perched bird silhouette & concentric rings */
.vs-moon-wrap{position:relative;width:clamp(120px,22vh,280px);aspect-ratio:1;display:grid;place-items:center;flex-shrink:0}
@media(max-width:899px){.vs-moon-wrap{width:clamp(96px,16dvh,156px)}.vs-title{font-size:clamp(1.375rem,5.5vw,1.75rem)}.vs-chat{min-height:220px;flex:1 1 auto;height:auto}}
@media(max-height:520px){.vs-moon-wrap{display:none}.vs-sub{display:none}.vs-stage{gap:8px}.vs-controls{gap:10px}.vs-chat{min-height:150px}}
.vs-moon{position:relative;z-index:2;width:100%;height:100%;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 38% 32%,color-mix(in srgb,var(--sun-moon-wash,#E4E8F3) 96%,#ffffff 4%),var(--sun-moon-wash,#E4E8F3));border:2px solid color-mix(in srgb,var(--text) 16%,transparent);box-shadow:0 0 40px color-mix(in srgb,var(--sun-moon-wash,#E4E8F3) 18%,transparent);animation:vsMoonBreath 5.5s ease-in-out infinite}
.vs-moon-svg{width:100%;height:100%;display:block}
.vs-ring{position:absolute;inset:0;border-radius:50%;border:1px solid rgba(255,253,247,0.45);opacity:0;pointer-events:none;z-index:1}
.vs-moon-wrap.live .vs-ring-1{animation:vsRing 3.6s ease-out infinite}
.vs-moon-wrap.live .vs-ring-2{animation:vsRing 3.6s ease-out 1.2s infinite}
.vs-moon-wrap.speaking .vs-ring-3{animation:vsRing 3.6s ease-out 2.4s infinite}
@keyframes vsMoonBreath{0%,100%{transform:scale(0.985)}50%{transform:scale(1.015)}}
@keyframes vsRing{0%{transform:scale(1);opacity:0.35}100%{transform:scale(1.38);opacity:0}}

.vs-copy{display:flex;flex-direction:column;align-items:center;gap:6px}
.vs-title{margin:0;font-family:var(--font-sans);font-size:clamp(1.75rem,3vw,2.25rem);font-weight:500;line-height:1.15;color:var(--text);text-wrap:balance}
.vs-sub{margin:0;font-family:var(--font-body);font-size:1rem;line-height:1.5;color:var(--text-2);max-width:34ch;text-wrap:pretty}
.vs-timer{margin:4px 0 0;font-family:var(--font-body);font-size:0.875rem;color:var(--text-2);font-variant-numeric:tabular-nums}

/* Controls row: Call/End, Skip, Mute, Add friend (no Report here) */
.vs-controls{display:flex;align-items:flex-start;justify-content:center;gap:16px;flex-wrap:wrap}
.vs-ctrl-item{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:64px}
.vs-round{width:56px;height:56px;min-width:56px;min-height:56px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.vs-round:focus-visible{outline:2px solid #FFFFFF;outline-offset:3px}
.vs-round-call{background-color:var(--btn-primary-bg);border:1px solid var(--ink);color:var(--btn-primary-text)}
.vs-round-end{background-color:var(--danger);border:1px solid transparent;color:var(--danger-text)}
.vs-round-outline{background-color:transparent;border:1px solid var(--border-strong);color:var(--text)}
.vs-round-outline.is-muted{background-color:rgba(255,253,247,0.12);color:var(--text)}
.vs-round[aria-disabled="true"]{opacity:0.55;cursor:not-allowed}
.vs-ctrl-label{font-family:var(--font-sans);font-size:0.875rem;font-weight:500;color:var(--text-2);line-height:1.2}
.vs-ctrl-label-primary{color:var(--text)}

.vs-primary-pill{min-height:48px;padding:0 24px;border-radius:999px;border:1px solid var(--ink);background-color:var(--btn-primary-bg);color:var(--btn-primary-text);font-family:var(--font-sans);font-size:var(--fs-button);font-weight:500;cursor:pointer}
.vs-outline-pill{min-height:48px;padding:0 20px;border-radius:999px;border:1px solid var(--border-strong);background-color:transparent;color:var(--text);font-family:var(--font-sans);font-size:0.9375rem;font-weight:500;cursor:pointer}

/* Auto connect + Friends row */
.vs-row{display:flex;align-items:center;justify-content:center;gap:20px;flex-wrap:wrap;font-family:var(--font-body);font-size:0.875rem;color:var(--text-2)}
.vs-switch{display:inline-flex;align-items:center;gap:10px;cursor:pointer;position:relative;min-height:44px}
.vs-switch input{position:absolute;opacity:0;width:1px;height:1px}
.vs-switch .track{width:38px;height:22px;border-radius:999px;background:transparent;border:1.5px solid var(--text-2);position:relative;transition:background-color .2s}
.vs-switch .thumb{position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:var(--text-2);transition:transform .2s,background-color .2s}
.vs-switch input:checked + .track{background:var(--btn-primary-bg);border-color:var(--btn-primary-bg)}
.vs-switch input:checked + .track .thumb{transform:translateX(16px);background:var(--btn-primary-text)}
.vs-switch input:focus-visible + .track{outline:2px solid var(--text);outline-offset:3px}

.vs-link{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:44px;background:none;border:none;color:var(--text-2);font:500 0.875rem var(--font-body);cursor:pointer;padding:0 2px;text-decoration:none}
.vs-link::after{content:'';position:absolute;left:0;right:0;bottom:10px;height:1px;background:currentColor;transform:scaleX(0);transform-origin:center;transition:transform 200ms var(--ease)}
@media(hover:hover) and (pointer:fine){.vs-link:hover::after{transform:scaleX(1)}}
.vs-count{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 6px;border-radius:999px;border:1px solid var(--border);background:var(--bg-raised);font-size:0.75rem;color:var(--text-2);font-variant-numeric:tabular-nums}

.vs-name{display:flex;gap:8px;width:100%;max-width:320px}
.vs-name input{flex:1;min-width:0;min-height:44px;padding:0 16px;border-radius:9999px;border:1px solid var(--border);background:var(--bg-raised);color:var(--text);font:0.9375rem var(--font-body)}
.vs-name button{min-height:44px;padding:0 18px;border-radius:9999px;border:none;background:var(--btn-primary-bg);color:var(--btn-primary-text);font:600 0.9375rem var(--font-body);cursor:pointer}
.vs-toast{padding:8px 14px;border-radius:9999px;background:var(--bg-raised);border:1px solid var(--border);color:var(--text);font-size:0.875rem}

/* Chat panel (stacked min-height 320px below 900px) */
.vs-chat{display:flex;flex-direction:column;flex:1 1 420px;width:100%;max-width:480px;min-width:0;min-height:320px;height:min(540px,68dvh);background:var(--bg-raised);border:1px solid var(--border);border-radius:20px;overflow:hidden}
.vs-chat-head{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--border);font:600 1rem var(--font-body);color:var(--text)}
.vs-x{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;background:none;border:none;color:var(--text-2);cursor:pointer;padding:0;border-radius:50%}
.vs-msgs{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:16px;display:flex;flex-direction:column;gap:8px;min-height:0}
.vs-empty{margin:auto;color:var(--text-2);font-size:0.9375rem;text-align:center;padding:16px;max-width:26ch;line-height:1.5}
.vs-msg{max-width:80%;padding:8px 12px;border-radius:16px;font-size:0.9375rem;line-height:1.45;word-break:break-word;display:flex;flex-direction:column;gap:2px}
.vs-msg time{font-size:0.75rem;opacity:.65}
.vs-msg.me{align-self:flex-end;background:var(--btn-primary-bg);color:var(--btn-primary-text);border-bottom-right-radius:4px}
.vs-msg.stranger{align-self:flex-start;background:var(--bg);border:1px solid var(--border);color:var(--text);border-bottom-left-radius:4px}
.vs-msg.system,.vs-msg.system_warning{align-self:center;background:none;color:var(--text-2);font-size:0.8125rem;text-align:center}
.vs-typing{font-size:0.8125rem;color:var(--text-2);display:flex;align-items:center;gap:6px;align-self:flex-start;padding:6px 12px;border-radius:14px;background:var(--bg);border:1px solid var(--border)}
.vs-dots{display:inline-flex;gap:3px}
.vs-dots i{width:5px;height:5px;border-radius:50%;background:var(--accent);animation:vsDot 1.2s ease-in-out infinite}
.vs-dots i:nth-child(2){animation-delay:.15s}.vs-dots i:nth-child(3){animation-delay:.3s}
@keyframes vsDot{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-4px);opacity:1}}

.vs-compose{padding:12px 16px max(12px,env(safe-area-inset-bottom));border-top:1px solid var(--border)}
.vs-input-pill{display:flex;align-items:center;gap:8px;height:52px;padding:0 6px 0 18px;border-radius:9999px;background:var(--bg);border:1px solid var(--border);transition:border-color 180ms ease-out,box-shadow 180ms ease-out;box-sizing:border-box}
.vs-input-pill:focus-within{border-color:rgba(255,253,247,0.70);border-width:1.5px;box-shadow:0 0 0 3px rgba(255,253,247,0.14)}
.vs-input-pill input{flex:1;min-width:0;border:none;background:transparent;color:var(--text);font:1rem var(--font-sans);outline:none;padding:0}
.vs-input-pill input::placeholder{color:var(--text-2)}
.vs-send{width:44px;height:44px;min-width:44px;min-height:44px;border-radius:50%;border:none;background:rgba(255,253,247,0.14);color:var(--ink-muted);display:inline-flex;align-items:center;justify-content:center;cursor:not-allowed;flex-shrink:0;padding:0}
.vs-send.ready{background:var(--btn-primary-bg);color:var(--btn-primary-text);cursor:pointer}

.vs-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);display:grid;place-items:center;padding:16px;z-index:60}
.vs-modal{width:100%;max-width:380px;max-height:80dvh;display:flex;flex-direction:column;background:var(--bg-raised);border:1px solid var(--border);border-radius:20px;overflow:hidden}
.vs-note{margin:0;padding:12px 18px 0;font-size:0.875rem;line-height:1.5;color:var(--text-2)}
.vs-flist{list-style:none;margin:0;padding:12px 14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}
.vs-flist li{display:flex;align-items:center;justify-content:space-between;padding:8px 14px;border-radius:12px;background:var(--bg);border:1px solid var(--border);color:var(--text);font-size:0.9375rem}
.vs-flist li.vs-empty{justify-content:center;border:none;background:none;color:var(--text-2)}
.vs-flist button{background:none;border:none;color:var(--text-2);cursor:pointer;display:inline-flex;min-width:44px;min-height:44px;align-items:center;justify-content:center}

@media(max-width:899px){
  .vs-chat{flex:1 1 auto;min-height:0;height:auto;max-height:100%}
  .vs-chat-head{padding:10px 16px}
  .vs-compose{padding:8px 12px max(8px,env(safe-area-inset-bottom))}
  .vs-msgs{padding:10px 12px}
}
@media(max-height:640px) and (max-width:899px){
  .vs-root{gap:10px;padding:8px 12px}
  .vs-stage{gap:8px}
  .vs-moon-wrap{width:60px}
  .vs-sub{display:none}
  .vs-ctrl-label{font-size:0.75rem}
  .vs-round{width:44px;height:44px;min-width:44px;min-height:44px}
  .vs-chat-head{padding:6px 14px}
  .vs-empty{padding:8px;font-size:0.875rem}
}
@media(max-height:520px){
  .vs-root{gap:8px;padding:8px 12px}
  .vs-moon-wrap,.vs-sub,.vs-row,.vs-ctrl-label{display:none}
  .vs-title{font-size:1.125rem}
  .vs-round{width:44px;height:44px;min-width:44px;min-height:44px}
  .vs-chat{min-height:0;flex:1 1 auto;height:auto}
  .vs-empty{padding:6px;font-size:0.875rem}
  .vs-chat-head{padding:6px 14px;font-size:0.875rem}
}

@media(prefers-reduced-motion:reduce){
  .vs-moon,.vs-moon-wrap.live .vs-ring-1,.vs-moon-wrap.live .vs-ring-2,.vs-moon-wrap.speaking .vs-ring-3,.vs-dots i{animation:none}
  .vs-round:hover,.vs-primary-pill:hover,.vs-outline-pill:hover,.vs-send.ready:hover,.vs-round:active{transform:none}
  .vs-link::after{transition:none}
}
`
