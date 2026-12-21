// client/src/components/watercolor/WatercolorMiniBanner.jsx
// Renders the unified WireDivider with perched two-tone birds on every subpage.

import WireDivider from './WireDivider'

export default function WatercolorMiniBanner({ variant = 1 }) {
  return <WireDivider variant={variant} className="wire-divider-subpage" />
}
