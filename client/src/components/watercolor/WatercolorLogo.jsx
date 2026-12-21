// client/src/components/watercolor/WatercolorLogo.jsx
//
// Brand wordmark "miloo" in Cormorant Garamond with coral dot,
// and an optional delicate underline wire + perched tiny bird (never through the letters).

import { Link } from 'react-router-dom'

export default function WatercolorLogo({
  color = 'var(--text-primary)',
  isNight = false,
  size = 28,
  showDetail = undefined,
}) {
  const hasDetail = showDetail !== undefined ? showDetail : size >= 28
  const textColor = color || 'var(--text)'
  const wireColor = isNight ? 'rgba(243, 238, 227, 0.42)' : 'rgba(30, 27, 24, 0.42)'
  const birdColor = isNight ? 'var(--text)' : '#1E1B18'
  const dotColor = 'var(--accent)'

  const vbWidth = hasDetail ? 124 : 108
  const vbHeight = 46

  return (
    <Link
      to="/"
      aria-label="miloo · Meet a real stranger"
      className="watercolor-logo-link"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        textDecoration: 'none',
        outline: 'none',
        userSelect: 'none',
      }}
    >
      <svg
        aria-hidden="true"
        width={Math.round(size * (vbWidth / vbHeight))}
        height={size}
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ overflow: 'visible', display: 'block' }}
      >
        <text
          aria-hidden="true"
          x="0"
          y="32"
          fontFamily="var(--font-serif)"
          fontSize="38"
          fontWeight="600"
          letterSpacing="-0.02em"
          fill={textColor}
        >
          miloo
        </text>
        {/* Coral dot sitting snugly after the wordmark */}
        <circle cx="92" cy="30" r="3.4" fill={dotColor} />

        {/* Delicate decorative wire gracefully BELOW the letters (never striking through) */}
        {hasDetail && (
          <>
            <path
              d="M 1 40.5 Q 58 43.5 114 40"
              stroke={wireColor}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            {/* Tiny perched bird sitting just past the coral dot on the wire */}
            <g transform="translate(106, 40.3) scale(0.8)">
              <path
                d="M -1 -7 C -2 -7.5 -3.5 -7.5 -4 -6 C -4.5 -5 -4 -4 -3 -3.5 C -4.5 -3 -5 -1.5 -4.8 0 C -4.5 1 -3.5 1 -2 0.5 C -1.5 1.5 -1.2 3.5 -1.5 5 C -1 5 -0.5 4 -0.2 2.5 C 0.5 0.5 1.5 0 2 -0.2 C 3.2 -0.8 3.5 -2.2 3.2 -3.8 C 2.8 -5.5 1.5 -6.8 -1 -7 Z"
                fill={birdColor}
              />
              <path d="M -4 -6 L -6 -6 L -4 -5.2 Z" fill={birdColor} />
              <circle cx="-2.6" cy="-5.8" r="0.45" fill={isNight ? '#0A0D20' : '#F3EEE3'} />
              <line x1="-1.5" y1="-0.8" x2="-1.5" y2="0" stroke={birdColor} strokeWidth="0.65" strokeLinecap="round" />
              <line x1="0.5" y1="-0.8" x2="0.5" y2="0" stroke={birdColor} strokeWidth="0.65" strokeLinecap="round" />
            </g>
          </>
        )}
      </svg>
    </Link>
  )
}
