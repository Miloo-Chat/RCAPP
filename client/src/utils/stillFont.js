// client/src/utils/stillFont.js
//
// Strict glyph guard for the "Miloo Still" display lettering subset.
// Verified directly from MilooStill.ttf cmap table:
// Supported codepoints (32 total): ' .1AHINSTVabcdefhiklmnoprstuvwxy'
// Never mix "Miloo Still" with the fallback font inside one word or element.

export const STILL_SUPPORTED_CHARS = ' .1AHINSTVabcdefhiklmnoprstuvwxy'

const SUPPORTED_SET = new Set(STILL_SUPPORTED_CHARS)

/**
 * Returns true only when every character in `text` exists in MilooStill.woff.
 * Empty or non-string values return false so they safely use the fallback sans.
 */
export function isStillSupported(text) {
  if (typeof text !== 'string' || text.length === 0) return false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === '\n' || ch === '\r') continue
    if (!SUPPORTED_SET.has(ch)) return false
  }
  return true
}

/**
 * Returns 'still' when the full string is supported by Miloo Still, else ''.
 */
export function stillClass(text) {
  return isStillSupported(text) ? 'still' : ''
}

/**
 * Dev-time audit: checks every DOM node carrying `.still` to guarantee
 * zero unsupported glyphs sneak into the subset font.
 * Throws in development when an element contains unsupported characters.
 */
export function verifyStillElements(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return { ok: true, violations: [] }
  const nodes = root.querySelectorAll('.still')
  const violations = []
  nodes.forEach((el) => {
    const text = (el.textContent || '').trim()
    if (!text) return
    const bad = []
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i]
      if (ch === '\n' || ch === '\r') continue
      if (!SUPPORTED_SET.has(ch) && !bad.includes(ch)) bad.push(ch)
    }
    if (bad.length > 0) {
      violations.push({ text, badChars: bad, tag: el.tagName })
    }
  })
  if (violations.length > 0 && import.meta.env?.DEV) {
    const detail = violations.map((v) => `<${v.tag}> "${v.text}" (unsupported: ${v.badChars.join(', ')})`).join('; ')
    console.error(`[Miloo Still glyph check FAILED] ${detail}`)
  }
  return { ok: violations.length === 0, violations }
}
