// miloo-typing: typing status ko ek jagah se emit karne ka chhota helper
let emitter = null
let active = false
let lastSent = 0
let idleTimer = null

export function setTypingEmitter(fn) {
  emitter = fn
  if (!fn) { active = false; clearTimeout(idleTimer) }
}

export function stopTyping() {
  clearTimeout(idleTimer)
  if (active && emitter) emitter(false)
  active = false
}

export function notifyTyping(text) {
  if (!emitter) return
  clearTimeout(idleTimer)
  if (!text || !text.trim()) { stopTyping(); return }
  const now = Date.now()
  if (!active || now - lastSent > 2000) {
    emitter(true)
    active = true
    lastSent = now
  }
  idleTimer = setTimeout(stopTyping, 1500)
}
