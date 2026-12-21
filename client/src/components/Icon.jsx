// client/src/components/Icon.jsx
//
// Unified handcrafted single-stroke line-icon set for Miloo.
// Every icon uses viewBox="0 0 24 24", fill="none", stroke="currentColor",
// strokeWidth="1.65", round caps/joins, default size 1.18em, aria-hidden="true".

const PATHS = {
  phone: (
    <path d="M6 3h2l2.4 5.2L8 11a16 16 0 0 0 5 5l2.8-2.4L21 16v2c0 2-1.2 3-3.3 3C11 20.3 3.7 13 3 6.3 3 4.2 4 3 6 3Z" />
  ),
  chat: (
    <path d="M3 21V6q0-3 3-3h12q3 0 3 3v9q0 3-3 3H7Z" />
  ),
  'send-bird': (
    <>
      <path d="M3 21l5-12C11 2 17 1 19 7l3 2-3 1q-1 8-10 8l-6 3zM6 19l8-8M11 18l-1 3m5-4 1 4" />
      <circle cx="16" cy="7" r=".5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.4" />
      <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
    </>
  ),
  horizon: (
    <path d="M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v3M3 7l2 2m14 0 2-2" />
  ),
  moon: (
    <path d="M20.8 14.5A9.2 9.2 0 0 1 9.4 3.2a9.1 9.1 0 1 0 11.4 11.3Z" />
  ),
  sound: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.8 5.5a9.5 9.5 0 0 1 0 13" />
    </>
  ),
  'sound-off': (
    <>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M16 9l5 6M21 9l-5 6" />
    </>
  ),
  snow: (
    <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />
  ),
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="3" />
      <path d="M3.8 7.6 12 13.2l8.2-5.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="13.2" r="7.6" />
      <path d="M12 9.2v4.4l2.7 1.7M9.6 3.4h4.8" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="3" />
      <path d="M8.8 7.5V6q0-2 2-2h2.4q2 0 2 2v1.5M3.5 13h17" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.2 19 5.9v5.4c0 4.4-2.9 7.9-7 9.5-4.1-1.6-7-5.1-7-9.5V5.9Z" />
      <path d="m8.9 12 2.2 2.2 4-4.3" />
    </>
  ),
  'arrow-right': (
    <path d="M4.5 12h14.5M13.5 6.5 19 12l-5.5 5.5" />
  ),
  'arrow-left': (
    <path d="M19.5 12H5M10.5 6.5 5 12l5.5 5.5" />
  ),
  'arrow-up': (
    <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
  ),
  'arrow-down': (
    <path d="M12 5v14M5.5 12.5 12 19l6.5-6.5" />
  ),
  check: (
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  ),
  bell: (
    <>
      <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2Z" />
      <path d="M10 18a2 2 0 0 0 4 0" />
    </>
  ),
  plus: (
    <path d="M12 5v14M5 12h14" />
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  'mic-off': (
    <>
      <path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9V6a3 3 0 0 0-5.8-1M5.5 11a6.5 6.5 0 0 0 10.6 5M12 17.5V21M3 3l18 18" />
    </>
  ),
  skip: (
    <path d="M6 5l9 7-9 7V5ZM18 5v14" />
  ),
  'user-plus': (
    <>
      <circle cx="9.5" cy="8" r="3.5" />
      <path d="M3 19.5a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" />
    </>
  ),
  x: (
    <path d="M6 6l12 12M18 6 6 18" />
  ),
  menu: (
    <path d="M3 7h18M3 12h18M3 17h18" />
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0 2 5.3" />
      <path d="M20 5v6h-6" />
    </>
  ),
  radio: (
    <>
      <circle cx="12" cy="12" r="2" />
      <path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13" />
    </>
  ),
  bird: (
    <>
      <path d="M3.5 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.2-2.4L2 20" />
      <path d="m20 7 2 .5-2 .5M10 18v3M14 17.8V21M7 18a6 6 0 0 0 3.8-10.6" />
      <circle cx="16" cy="7" r=".5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5a13 13 0 0 0 0 17M12 3.5a13 13 0 0 1 0 17" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="2.8" />
      <circle cx="17" cy="16" r="2.8" />
    </>
  ),
  smile: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 14.5a4.2 4.2 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  sparkles: (
    <path d="M12 3.5l1.8 5.2L19 10.5l-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8Z" />
  ),
  wave: (
    <path d="M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0" />
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2 5-5 2 2-5Z" />
    </>
  ),
  layers: (
    <path d="M12 4 3.5 8.5 12 13l8.5-4.5Z M3.5 12.5 12 17l8.5-4.5 M3.5 16.5 12 21l8.5-4.5" />
  ),
}

export default function Icon({ name, size, className = '', style }) {
  const path = PATHS[name]
  if (!path) return null
  const dim = size ? (typeof size === 'number' ? `${size}px` : size) : '1.18em'
  return (
    <svg
      className={className}
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      {path}
    </svg>
  )
}
