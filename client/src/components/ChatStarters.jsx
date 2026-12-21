// client/src/components/ChatStarters.jsx
// Shows 5 random conversation starters once per connected chat.
// Clicking a chip fills the existing message input and focuses it (never auto-sends).

import { useMemo } from 'react'

const STARTER_POOL = [
  'Night owl or early bird?',
  'Tea, coffee or neither?',
  'Mountains or sea?',
  "What's the best thing that happened today?",
  'What song is stuck in your head?',
  'If you could live anywhere, where would it be?',
  'What are you doing tonight?',
  'Last thing that made you laugh?',
  'Cats, dogs or neither?',
  'Morning person or night person?',
  "What's a small thing you're looking forward to?",
  'Pick a superpower, any superpower.',
]

function pickRandomFive() {
  const copy = [...STARTER_POOL]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, 5)
}

export default function ChatStarters({ visible, onSelect }) {
  // Picked once per component mount (one connection)
  const starters = useMemo(() => pickRandomFive(), [])

  return (
    <div
      className={`chat-starters-wrap${visible ? ' is-visible' : ' is-fading'}`}
      role="group"
      aria-label="Conversation starters"
    >
      <h2 className="chat-starters-title">You're connected.</h2>
      <p className="chat-starters-sub">Say hi to your stranger.</p>
      <p className="chat-starters-label">Not sure what to say?</p>
      <div className="chat-starters-chips">
        {starters.map((text) => (
          <button
            key={text}
            type="button"
            className="chat-starter-chip"
            onClick={() => onSelect?.(text)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
