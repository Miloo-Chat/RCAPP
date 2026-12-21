// client/src/components/ControlPill.jsx
//
// Bottom-right home control pill matching the proof:
// [ Morning | Dawn and dusk | Night ] | [ Sound | Snow ]
// Five buttons total, one row, fits cleanly down to 320px.

import { useAtmosphere, MODE_META, MODES } from '../context/AtmosphereContext'
import { ModeIcon, SoundOnIcon, SoundOffIcon, SnowflakeIcon } from './ModeIcons'
import { preloadOtherWallpapers } from './WallpaperStage'

export default function ControlPill({
  muted,
  onToggleSound,
  snowActive,
  showSnowToggle,
  onToggleSnow,
}) {
  const { mode, setMode } = useAtmosphere()

  const handleWarm = () => preloadOtherWallpapers(mode)

  return (
    <div
      className="home-control-pill"
      role="group"
      aria-label="Atmosphere, sound and snow controls"
      onMouseEnter={handleWarm}
      onFocus={handleWarm}
    >
      {MODES.map((m) => {
        const meta = MODE_META[m]
        const active = mode === m
        return (
          <button
            key={m}
            type="button"
            className="pill-ctrl-btn"
            aria-label={meta.label}
            aria-pressed={active}
            title={meta.label}
            data-mode={m}
            onClick={() => setMode(m)}
          >
            <ModeIcon mode={m} size={18} />
          </button>
        )
      })}

      <span className="pill-ctrl-divider" aria-hidden="true" />

      <button
        type="button"
        className="pill-ctrl-btn"
        aria-label={muted ? 'Turn bird chirps on' : 'Mute bird chirps'}
        aria-pressed={!muted}
        title={muted ? 'Sound off' : 'Sound on'}
        onClick={onToggleSound}
      >
        {muted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
      </button>

      {showSnowToggle && (
        <button
          type="button"
          className="pill-ctrl-btn"
          aria-label={snowActive ? 'Turn snow off' : 'Turn snow on'}
          aria-pressed={snowActive}
          title={snowActive ? 'Snow on' : 'Snow off'}
          onClick={onToggleSnow}
        >
          <SnowflakeIcon size={18} />
        </button>
      )}
    </div>
  )
}
