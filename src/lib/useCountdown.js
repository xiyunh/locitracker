import { useEffect, useState } from 'react'

/** Alpha pricing deadline: Dec 31, 2026, 11:59 PM in the visitor's timezone. */
export const ALPHA_DEADLINE = new Date(2026, 11, 31, 23, 59, 59)

export const pad2 = (n) => String(n).padStart(2, '0')

function timeLeft(target) {
  const ms = Math.max(0, target.getTime() - Date.now())
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor(ms / 3_600_000) % 24,
    minutes: Math.floor(ms / 60_000) % 60,
    seconds: Math.floor(ms / 1_000) % 60,
    expired: ms <= 0,
  }
}

/** Ticks once a second until `target`; returns { days, hours, minutes, seconds, expired }. */
export function useCountdown(target = ALPHA_DEADLINE) {
  const [left, setLeft] = useState(() => timeLeft(target))
  useEffect(() => {
    const id = setInterval(() => setLeft(timeLeft(target)), 1000)
    return () => clearInterval(id)
  }, [target])
  return left
}
