// client/src/components/Button.jsx
//
// Unified Miloo pill button component.
// Variants: primary (cream fill, --deep text), secondary (1px border, ink text),
//           ghost (no border/fill, --ink-2 text), icon (44px circle, 48px hit area).
// Sizes: lg (hero only, fluid 64-84px), md (52px), sm (44px).
// All buttons share the outside-halo hover effect defined in index.css.

import { Link } from 'react-router-dom'

export default function Button({
  variant = 'primary',
  size = 'md',
  as,
  to,
  href,
  className = '',
  children,
  type = 'button',
  ...props
}) {
  const classes = `miloo-btn miloo-btn-${variant} miloo-btn-${size} ${className}`.trim()

  if (as === 'a' || href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    )
  }

  if (as === Link || to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  )
}
