// client/src/components/ThemeToggle.jsx
//
// Single 44px icon button (48px tap area) for non-home pages.
// Shows the current mode icon and cycles day -> twilight -> night.
// aria-label names the NEXT mode (e.g. "Switch to dusk theme").

import { useAtmosphere, MODE_META } from '../context/AtmosphereContext'
import { ModeIcon } from './ModeIcons'

export default function ThemeToggle({ style = {}, className = '' }) {
  const { mode, cycleMode } = useAtmosphere()
  const meta = MODE_META[mode] || MODE_META.night

  return (
    <button
      type="button"
      onClick={cycleMode}
      aria-label={meta.nextLabel}
      title={meta.nextLabel}
      className={`mode-cycle-btn ${className}`}
      style={style}
    >
      <ModeIcon mode={mode} size={18} />
    </button>
  )
}
