// client/src/components/BrandLogo.jsx
//
// Optimized transparent-background Miloo wordmark (cream "miloo", coral dot, bird on wire).
// Served as WebP (8.8KB) with PNG fallback (4.3KB), 260x88 (2x display height).

import { Link } from 'react-router-dom'

export default function BrandLogo({ size = 'md', asLink = true, className = '', onClick }) {
  const img = (
    <picture className="brand-logo-picture">
      <source srcSet="/brand/miloo-logo.webp" type="image/webp" />
      <img
        src="/brand/miloo-logo.png"
        alt="miloo"
        width={260}
        height={88}
        decoding="async"
        className={`brand-logo-img brand-logo-${size}`}
      />
    </picture>
  )

  if (!asLink) {
    return <span className={`brand-logo-wrap ${className}`}>{img}</span>
  }

  return (
    <Link
      to="/"
      onClick={onClick}
      className={`brand-logo-link ${className}`}
      aria-label="miloo home"
    >
      {img}
    </Link>
  )
}
