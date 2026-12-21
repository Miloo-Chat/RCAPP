// client/src/components/Logo.jsx
// Unified brand logo wrapper backed by the optimized miloo-logo.webp asset.

import BrandLogo from './BrandLogo'

export default function Logo({ className = '' }) {
  return <BrandLogo size="sm" asLink={false} className={className} />
}
