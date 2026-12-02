import { getSupabaseConfig } from './supabase'

const PREORDER_STORAGE_KEY = 'loci-preorder-submissions'

export function readPreOrders() {
  try {
    const stored = window.localStorage.getItem(PREORDER_STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

export function savePreOrderLocally(submission) {
  const submissions = readPreOrders()
  const withoutDuplicateEmail = submissions.filter(
    (item) => item.email.toLowerCase() !== submission.email.toLowerCase(),
  )
  window.localStorage.setItem(
    PREORDER_STORAGE_KEY,
    JSON.stringify([...withoutDuplicateEmail, submission]),
  )
}

/** GET first-drop stock: { total, remaining, priceUsd, maxPerPerson, paymentsReady } or null. */
export async function fetchReserveStatus() {
  const config = getSupabaseConfig()
  if (!config) return null
  try {
    const response = await fetch(`${config.url}/functions/v1/checkout`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${config.anonKey}` },
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

/** GET the public waitlist signup counter. Returns a number or null. */
export async function fetchWaitlistCount() {
  const config = getSupabaseConfig()
  if (!config) return null
  try {
    const response = await fetch(`${config.url}/functions/v1/waitlist`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${config.anonKey}` },
    })
    if (!response.ok) return null
    const body = await response.json()
    return typeof body.count === 'number' ? body.count : null
  } catch {
    return null
  }
}

/** Creates a Stripe Checkout session for `quantity` tags. Returns { url } or null. */
export async function startCheckout(quantity, email = '') {
  const config = getSupabaseConfig()
  if (!config) return null
  try {
    const response = await fetch(`${config.url}/functions/v1/checkout`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ quantity, email }),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

/** Confirms a completed Stripe session on return. Returns { status, quantity } or null. */
export async function confirmReservation(sessionId) {
  const config = getSupabaseConfig()
  if (!config) return null
  try {
    const response = await fetch(`${config.url}/functions/v1/checkout`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'confirm', sessionId }),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

/**
 * Joins the waitlist via the edge function: records the entry server-side
 * (deduped by email) and sends the one-time confirmation email.
 * Returns { ok, created, emailSent } or null when unreachable.
 */
export async function joinWaitlist({ name = '', email, product = '' }) {
  const config = getSupabaseConfig()
  if (!config) return null

  try {
    const response = await fetch(`${config.url}/functions/v1/waitlist`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), product }),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

export async function savePreOrderToSupabase(submission) {
  const config = getSupabaseConfig()
  if (!config) return false

  const response = await fetch(`${config.url}/rest/v1/preorders`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      id: submission.id,
      name: submission.name,
      email: submission.email,
      product: submission.product,
      created_at: submission.createdAt,
    }),
  })

  if (!response.ok) {
    throw new Error('Supabase preorder save failed')
  }

  return true
}

export function downloadPreOrdersCsv() {
  const submissions = readPreOrders()
  const headers = ['Name', 'Email', 'Product', 'Submitted At']
  const escapeCsvValue = (value) => `"${String(value).replace(/"/g, '""')}"`
  const rows = submissions.map((item) =>
    [item.name, item.email, item.product, item.createdAt].map(escapeCsvValue).join(','),
  )
  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `loci-waitlist-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function createSubmissionId(email) {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${email.trim().toLowerCase()}`
}
