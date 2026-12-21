import { useState } from 'react'
import { trackEvent } from '../utils/analytics'
import { stillClass } from '../utils/stillFont'
import { BirdLineIcon } from './ModeIcons'

export default function SendBirdButton({ style = {}, label = 'Send a bird', variant = 'default' }) {
  const [copied, setCopied] = useState(false)

  const handleShare = async () => {
    trackEvent('share_click')
    const shareData = {
      title: 'Miloo — Meet a real stranger',
      text: 'Someone out there wants to talk.',
      url: 'https://miloo.chat/?ref=share',
    }

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData)
        return
      } catch (err) {
        if (err.name === 'AbortError') return
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText('https://miloo.chat/?ref=share')
        setCopied(true)
        setTimeout(() => setCopied(false), 2400)
      }
    } catch {
      // ignore
    }
  }

  const isNav = variant === 'small'
  const text = copied ? 'Link copied' : label

  return (
    <button
      type="button"
      className={`send-bird-btn ${isNav ? 'is-nav' : 'is-drawer'}`}
      onClick={handleShare}
      aria-label="Send a bird: share Miloo link with a friend"
      style={style}
    >
      <BirdLineIcon size={18} className="btn-icon-shift" />
      <span className={stillClass(text)}>{text}</span>
    </button>
  )
}
