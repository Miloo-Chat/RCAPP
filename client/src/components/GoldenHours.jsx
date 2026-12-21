import { useState, useEffect, useRef } from 'react'
import { ENABLE_GOLDEN_HOURS, ENABLE_GOLDEN_HOUR_NOTIFICATIONS } from '../config/site'

export default function GoldenHours({ align = 'center' }) {
  const [optedIn, setOptedIn] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const timerRef = useRef(null)

  const triggerGoldenHourNotification = () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission !== 'granted') return

    const todayStr = new Date().toISOString().slice(0, 10)
    try {
      if (localStorage.getItem('miloo_gh_last_notified') === todayStr) return
      localStorage.setItem('miloo_gh_last_notified', todayStr)
    } catch {
      // ignore storage errors
    }

    try {
      new Notification('Miloo Golden Hour', {
        body: 'Birds are gathering on the wire (8–11 PM). Come meet a real stranger.',
        icon: '/favicon.svg',
      })
    } catch (e) {
      console.warn('Could not display notification:', e)
    }
  }

  const scheduleNextGoldenHour = () => {
    if (typeof window === 'undefined') return
    if (timerRef.current) clearTimeout(timerRef.current)

    const now = new Date()
    const currentHour = now.getHours() + now.getMinutes() / 60

    if (currentHour >= 20.0 && currentHour < 23.0) {
      triggerGoldenHourNotification()
      return
    }

    const target = new Date(now)
    target.setHours(20, 0, 0, 0)
    if (now.getTime() >= target.getTime()) {
      target.setDate(target.getDate() + 1)
    }

    const msUntilTarget = target.getTime() - now.getTime()
    if (msUntilTarget > 0 && msUntilTarget < 86400000) {
      timerRef.current = setTimeout(() => {
        triggerGoldenHourNotification()
      }, msUntilTarget)
    }
  }

  useEffect(() => {
    if (!ENABLE_GOLDEN_HOURS || !ENABLE_GOLDEN_HOUR_NOTIFICATIONS) return

    try {
      if (localStorage.getItem('miloo_golden_hour_notify') === 'true') {
        setOptedIn(true)
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          scheduleNextGoldenHour()
        }
      }
    } catch {
      // ignore storage errors
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  if (!ENABLE_GOLDEN_HOURS) {
    return null
  }

  const handleNotifyOptIn = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatusMessage('Notifications are not supported in this browser.')
      return
    }

    try {
      const permission = await Notification.requestPermission()
      if (permission === 'granted') {
        localStorage.setItem('miloo_golden_hour_notify', 'true')
        setOptedIn(true)
        setStatusMessage('')
        scheduleNextGoldenHour()
      } else {
        setStatusMessage('Permission not granted.')
        setTimeout(() => setStatusMessage(''), 3000)
      }
    } catch (err) {
      console.warn('Notification permission error:', err.message)
    }
  }

  const alignClass = align === 'inline' ? 'is-inline' : align === 'left' ? 'is-left' : 'is-center'

  return (
    <div className={`golden-hours-row ${alignClass}`}>
      <span className="golden-hours-line">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="golden-hours-icon"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <span>Golden hours: 8:00 PM - 11:00 PM local time</span>
      </span>

      {ENABLE_GOLDEN_HOUR_NOTIFICATIONS && (
        <>
          <span className="golden-hours-sep" aria-hidden="true">·</span>
          {!optedIn ? (
            <button
              type="button"
              onClick={handleNotifyOptIn}
              aria-label="Tell me when it's golden hour: opt-in to browser notification"
              className="golden-hour-notify-btn compact"
            >
              Tell me when it&apos;s golden hour
            </button>
          ) : (
            <span className="golden-hour-alert-active">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Golden hour alert on</span>
            </span>
          )}
        </>
      )}

      {statusMessage && (
        <span className="golden-hour-status-msg">{statusMessage}</span>
      )}
    </div>
  )
}
