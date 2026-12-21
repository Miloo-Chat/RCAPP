import { useEffect, useState } from 'react'
import { isStillSupported } from '../utils/stillFont'

const SERVER_URL = import.meta.env.VITE_SERVER_URL || ''

export default function LiveCount() {
  const [count, setCount] = useState(null)

  useEffect(() => {
    let active = true
    let intervalId = null
    let idleId = null
    let timerId = null

    const load = async () => {
      if (typeof document !== 'undefined' && document.hidden) return
      try {
        const res = await fetch(`${SERVER_URL}/api/health`)
        if (!res.ok) throw new Error('bad status')
        const data = await res.json()
        if (active && typeof data.onlineUsers === 'number') setCount(data.onlineUsers)
      } catch {
        if (active) setCount(null)
      }
    }

    const start = () => {
      if (!active) return
      load()
      intervalId = setInterval(load, 30000)
    }

    // Defer fetch until after first paint / idle
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(start, { timeout: 1200 })
    } else {
      timerId = setTimeout(start, 800)
    }

    return () => {
      active = false
      if (idleId && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId)
      }
      if (timerId) clearTimeout(timerId)
      if (intervalId) clearInterval(intervalId)
    }
  }, [])

  const formatted = count !== null && count > 0 ? count.toLocaleString() : ''
  const noun = count === 1 ? 'bird here now' : 'birds here now'
  const fullText = formatted ? `${formatted} ${noun}` : ''
  // Use Miloo Still ONLY when every character in the whole label is supported (e.g. "1 bird here now")
  const useStill = fullText ? isStillSupported(fullText) : false

  return (
    <div className="home-live-count-slot" aria-live="polite">
      {count !== null && count > 0 && (
        <div
          className="hero-live-pill home-live-count"
          aria-label={`${formatted} ${count === 1 ? 'person' : 'people'} online now`}
        >
          <span className="home-live-count-dot" aria-hidden="true" />
          <span className={useStill ? 'still live-count-text' : 'live-count-text is-fallback'}>
            {fullText}
          </span>
        </div>
      )}
    </div>
  )
}
