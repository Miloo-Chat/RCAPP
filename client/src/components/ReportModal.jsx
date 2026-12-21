import { useState } from 'react'
import { trackEvent } from '../utils/analytics'

const REASONS = [
  { id: 'harassment', label: 'Harassment or bullying', desc: 'Targeted insults, slurs or aggressive behavior' },
  { id: 'nudity', label: 'Nudity or sexual content', desc: 'Explicit images, video or unwanted sexual messages' },
  { id: 'spam', label: 'Spam, ads or bots', desc: 'Automated messages, repeated links or promotions' },
  { id: 'threats', label: 'Threats or violence', desc: 'Threats of harm, sharing private info or blackmail' },
  { id: 'scam', label: 'Scam or fraud', desc: 'Money requests, fake offers or phishing links' },
  { id: 'other', label: 'Something else', desc: 'Other behavior against our community guidelines' },
]

const SERVER_URL = import.meta.env.VITE_SERVER_URL || ''

export default function ReportModal({ isOpen, onClose, reportedUser, onBlockAndNext, sessionId, recentMessages = [] }) {
  const [selectedReason, setSelectedReason] = useState('harassment')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      trackEvent('report_clicked', { reason: selectedReason })
    } catch (_) {}

    try {
      const res = await fetch(`${SERVER_URL}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportedUser: reportedUser || 'unknown_partner',
          reason: selectedReason,
          context: notes,
          sessionId: sessionId || '',
          recentMessages: Array.isArray(recentMessages) ? recentMessages.slice(-20) : [],
        }),
      })

      if (!res.ok) {
        throw new Error("Couldn't send the report. Try again.")
      }

      setSubmitted(true)
    } catch (err) {
      setError(err.message || "Couldn't send the report. Try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = () => {
    setSubmitted(false)
    setNotes('')
    setSelectedReason('harassment')
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
    >
      <div
        className="content-card"
        style={{
          width: 'min(100%, 500px)',
          background: 'var(--bg-1)',
          border: '1px solid var(--border-2)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow)',
          padding: 'clamp(20px, 3.5vw, 32px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h3 id="report-modal-title" style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 22, fontWeight: 500, color: 'var(--text)' }}>
            Report this person
          </h3>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Close"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-2)',
              cursor: 'pointer',
              minWidth: 44,
              minHeight: 44,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {submitted ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'center', padding: '16px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--text)' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <h4 style={{ margin: 0, fontSize: 18, fontFamily: 'var(--font-sans)', color: 'var(--text)' }}>
              Report sent
            </h4>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-2)' }}>
              Thanks for letting us know. We've logged it. Want to block them and meet someone new?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 8 }}>
              <button
                type="button"
                onClick={handleReset}
                style={{
                  minHeight: 48,
                  padding: '0 20px',
                  borderRadius: 'var(--radius-pill)',
                  border: '1px solid var(--border)',
                  background: 'transparent',
                  color: 'var(--text)',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
              {onBlockAndNext && (
                <button
                  type="button"
                  onClick={() => {
                    handleReset()
                    onBlockAndNext()
                  }}
                  style={{
                    minHeight: 48,
                    padding: '0 22px',
                    borderRadius: 'var(--radius-pill)',
                    border: 'none',
                    background: 'var(--btn-primary-bg)',
                    color: 'var(--btn-primary-text)',
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Block and find someone new
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>
              Pick a reason for this report. Reports help us review abuse and enforce our guidelines.
            </p>

            {error && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(220, 38, 38, 0.15)',
                  border: '1px solid var(--danger)',
                  color: '#f87171',
                  fontSize: 13,
                }}
              >
                {error}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {REASONS.map((r) => {
                const isSelected = selectedReason === r.id
                return (
                  <label
                    key={r.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: isSelected ? 'var(--surface-2)' : 'var(--surface-1)',
                      border: `1px solid ${isSelected ? 'var(--ink)' : 'var(--border-1)'}`,
                      cursor: 'pointer',
                      transition: 'all 150ms ease',
                    }}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={r.id}
                      checked={isSelected}
                      onChange={() => setSelectedReason(r.id)}
                      style={{ marginTop: 3, accentColor: 'var(--ink)' }}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-1)' }}>{r.label}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{r.desc}</span>
                    </div>
                  </label>
                )
              })}
            </div>

            <div>
              <label
                htmlFor="report-notes"
                style={{ display: 'block', fontSize: 13, fontWeight: 500, color: 'var(--text-2)', marginBottom: 6 }}
              >
                Extra details (optional)
              </label>
              <textarea
                id="report-notes"
                rows={3}
                placeholder="What happened"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-0)',
                  border: '1px solid var(--border-1)',
                  color: 'var(--text-1)',
                  fontSize: 13,
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 6 }}>
              <button
                type="button"
                onClick={handleReset}
                disabled={submitting}
                style={{
                  padding: '10px 18px',
                  borderRadius: 'var(--radius-pill)',
                  border: '1px solid var(--border-1)',
                  background: 'transparent',
                  color: 'var(--text-2)',
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: '0 22px',
                  minHeight: 48,
                  borderRadius: 'var(--radius-pill)',
                  border: 'none',
                  background: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-text)',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer',
                  opacity: submitting ? 0.6 : 1,
                }}
              >
                {submitting ? 'Sending' : 'Send report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
