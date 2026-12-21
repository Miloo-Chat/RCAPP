// client/src/components/ModeIcons.jsx
// Re-exports from the unified Icon component so existing imports stay intact.

import Icon from './Icon'

export function PhoneIcon({ className = '', size = 20 }) {
  return <Icon name="phone" size={size} className={className} />
}
export function ChatBubbleIcon({ className = '', size = 20 }) {
  return <Icon name="chat" size={size} className={className} />
}
export function BirdLineIcon({ className = '', size = 18 }) {
  return <Icon name="send-bird" size={size} className={className} />
}
export function SunIcon({ className = '', size = 18 }) {
  return <Icon name="sun" size={size} className={className} />
}
export function HorizonSunIcon({ className = '', size = 18 }) {
  return <Icon name="horizon" size={size} className={className} />
}
export function MoonIcon({ className = '', size = 18 }) {
  return <Icon name="moon" size={size} className={className} />
}
export function SoundOnIcon({ className = '', size = 18 }) {
  return <Icon name="sound" size={size} className={className} />
}
export function SoundOffIcon({ className = '', size = 18 }) {
  return <Icon name="sound-off" size={size} className={className} />
}
export function SnowflakeIcon({ className = '', size = 18 }) {
  return <Icon name="snow" size={size} className={className} />
}
export function ModeIcon({ mode, size = 18, className = '' }) {
  const iconName = mode === 'day' ? 'sun' : mode === 'twilight' ? 'horizon' : 'moon'
  return <Icon name={iconName} size={size} className={className} />
}
