import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Lock, Minus, Plus } from 'lucide-react'
import ScrollReveal from '../components/ScrollReveal'
import WorldMap from '../components/WorldMap'
import { Button } from '../components/ui'
import { inputClass, labelClass } from '../lib/ui'
import { RESERVE } from '../config/launch'
import {
  confirmReservation,
  createSubmissionId,
  fetchReserveStatus,
  joinWaitlist,
  savePreOrderLocally,
  startCheckout,
} from '../services/preorderApi'

// Checkout Studio appearance for the embedded Stripe form.
const stripeAppearance = {
  theme: 'stripe',
  labels: 'auto',
  inputs: 'spaced',
  variables: {
    borderRadius: '4px',
    colorBackground: '#ffffff',
    colorDanger: '#df1b41',
    colorPrimary: '#0570de',
    colorSuccess: '#00c853',
    colorText: '#30313d',
    fontFamily: 'default',
    fontSizeBase: '16px',
    spacingUnit: '4px',
  },
}

export default function PreOrderPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const [status, setStatus] = useState(null) // { remaining, paymentsReady } | null
  const [quantity, setQuantity] = useState(1)
  const [checkoutState, setCheckoutState] = useState('idle') // idle | starting | error
  const [clientSecret, setClientSecret] = useState(null) // embedded form open when set
  const [confirmed, setConfirmed] = useState(null) // { quantity } after a paid return
  const [canceled] = useState(
    () => new URLSearchParams(window.location.search).get('canceled') === '1',
  )

  const [email, setEmail] = useState('')
  const [waitlistState, setWaitlistState] = useState('idle') // idle | saving | joined

  useEffect(() => {
    fetchReserveStatus().then((result) => {
      if (result) setStatus(result)
    })
  }, [])

  // Returning from Stripe: confirm the session server-side, then clean the URL.
  useEffect(() => {
    const sessionId = searchParams.get('session_id')
    if (searchParams.get('reserved') === '1' && sessionId) {
      confirmReservation(sessionId).then((result) => {
        if (result?.status === 'paid') {
          setConfirmed({ quantity: result.quantity })
          fetchReserveStatus().then((s) => s && setStatus(s))
        }
      })
    }
    if (searchParams.get('reserved') || searchParams.get('canceled')) {
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const remaining = status?.remaining ?? null
  const soldOut = remaining !== null && remaining <= 0
  const maxQuantity = Math.min(
    RESERVE.maxPerPerson,
    remaining !== null && remaining > 0 ? remaining : RESERVE.maxPerPerson,
  )
  const paymentsReady = status?.paymentsReady !== false

  const adjustQuantity = (delta) =>
    setQuantity((q) => Math.min(maxQuantity, Math.max(1, q + delta)))

  const handleReserve = async () => {
    if (!window.Stripe || !import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY) {
      setCheckoutState('error')
      return
    }
    setCheckoutState('starting')
    const result = await startCheckout(quantity)
    if (result?.clientSecret) {
      setClientSecret(result.clientSecret)
      setCheckoutState('idle')
      return
    }
    if (result?.url) {
      // Hosted-checkout fallback, in case the function ever returns a URL.
      window.location.assign(result.url)
      return
    }
    setCheckoutState('error')
  }

  // Mount the embedded Stripe Checkout form (ui_mode "form", Dahlia SDK).
  useEffect(() => {
    if (!clientSecret) return undefined
    const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
    if (!window.Stripe || !publishableKey) return undefined
    let cancelled = false
    const stripe = window.Stripe(publishableKey)
    const checkout = stripe.initCheckoutFormSdk({
      clientSecret: Promise.resolve(clientSecret),
      appearance: stripeAppearance,
    })
    const form = checkout.createForm({ layout: 'expanded' })
    form.mount('#checkout-form')
    checkout.loadActions().then((loadActionsResult) => {
      if (cancelled) return
      if (loadActionsResult.type === 'success') {
        form.on('confirm', async (event) => {
          try {
            await loadActionsResult.actions.confirm({ formConfirmEvent: event })
          } catch (error) {
            console.error('Payment confirmation error:', error)
          }
        })
      }
    })
    return () => {
      cancelled = true
      try {
        form.unmount?.()
        form.destroy?.()
      } catch {
        /* form already gone */
      }
    }
  }, [clientSecret])

  const handleJoinWaitlist = async (event) => {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (!address) return
    setWaitlistState('saving')
    savePreOrderLocally({
      id: createSubmissionId(address),
      name: 'Waitlist',
      email: address,
      product: 'Waitlist',
      createdAt: new Date().toISOString(),
    })
    await joinWaitlist({ email: address })
    setWaitlistState('joined')
    setEmail('')
  }

  return (
    <div className="px-3 pt-28 pb-6 md:px-6 lg:pt-32">
      <section className="liquid-glass-ink relative flex min-h-[calc(100vh-9rem)] items-center overflow-hidden rounded-[2rem] px-6 py-20 lg:px-10">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_80%_90%_at_50%_40%,black_20%,transparent_75%)] [-webkit-mask-image:radial-gradient(ellipse_80%_90%_at_50%_40%,black_20%,transparent_75%)]"
        >
          <WorldMap className="h-full w-full scale-[1.4]" />
        </div>
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[2rem]">
          {[
            { top: '12%', delay: '0s', dur: '9s', scale: 1 },
            { top: '32%', delay: '4.2s', dur: '11s', scale: 0.7 },
            { top: '58%', delay: '7.5s', dur: '10s', scale: 0.85 },
            { top: '74%', delay: '2.4s', dur: '13s', scale: 0.55 },
            { top: '22%', delay: '10s', dur: '14s', scale: 0.45 },
          ].map((star, i) => (
            <span
              key={i}
              className="shooting-star"
              style={{ '--top': star.top, '--delay': star.delay, '--dur': star.dur, '--scale': star.scale }}
            />
          ))}
        </div>

        <div className="relative mx-auto w-full max-w-xl text-center">
          <ScrollReveal variant="up" delay={0}>
            <p className="flex items-center justify-center gap-3 text-[0.65rem] font-medium tracking-[0.35em] text-gold uppercase">
              <span className="h-px w-8 shrink-0 bg-gold/70" aria-hidden="true" />
              First drop
              <span className="h-px w-8 shrink-0 bg-gold/70" aria-hidden="true" />
            </p>
            <h1 className="mt-6 font-display text-6xl leading-[0.98] font-medium tracking-tight text-cream lowercase sm:text-7xl">
              reserve your loci
            </h1>
            <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-cream/65">
              <s className="text-cream/40">$30</s>{' '}
              <span className="font-semibold text-cream">${RESERVE.priceUsd}</span> per tag at
              launch, plus tax at checkout. Only {RESERVE.totalUnits} pieces in the alpha run — max{' '}
              {RESERVE.maxPerPerson} per person. Perfect for the student ID that keeps wandering
              off.
            </p>
            {remaining !== null && (
              <div className="mx-auto mt-5 max-w-xs">
                <p className="text-[0.7rem] font-medium tracking-[0.3em] text-gold-light uppercase">
                  {soldOut ? 'Sold out' : `${remaining} of ${RESERVE.totalUnits} left`}
                </p>
                <div
                  className="mt-2 h-1 overflow-hidden rounded-full bg-cream/15"
                  role="progressbar"
                  aria-label="Share of the alpha run claimed"
                  aria-valuemin={0}
                  aria-valuemax={RESERVE.totalUnits}
                  aria-valuenow={RESERVE.totalUnits - remaining}
                >
                  <div
                    className="h-full rounded-full bg-gold-light transition-[width] duration-700"
                    style={{
                      width: `${Math.max(2, Math.round(((RESERVE.totalUnits - remaining) / RESERVE.totalUnits) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </ScrollReveal>

          <ScrollReveal
            variant="up"
            delay={1}
            className="mt-10 rounded-2xl bg-white p-6 text-left shadow-2xl shadow-black/35 sm:p-8"
          >
            {confirmed ? (
              <div className="py-4 text-center">
                <CheckCircle2 size={34} strokeWidth={1.4} className="mx-auto text-gold-light" />
                <h2 className="mt-5 font-display text-4xl font-medium text-cream">
                  You&rsquo;re in.
                </h2>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-cream/65">
                  {confirmed.quantity
                    ? `${confirmed.quantity} ${confirmed.quantity === 1 ? 'tag' : 'tags'} reserved.`
                    : 'Your reservation is confirmed.'}{' '}
                  A receipt is on its way to your email, and your Loci ships with the first drop.
                </p>
              </div>
            ) : soldOut ? (
              <div className="py-4 text-center">
                <h2 className="font-display text-4xl font-medium text-cream">All 200 are gone.</h2>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-cream/65">
                  The first run sold out. Join the waitlist below and you&rsquo;ll get first access
                  to the next one.
                </p>
              </div>
            ) : clientSecret ? (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <p className="font-display text-2xl font-medium text-cream">
                    Secure checkout · ${quantity * RESERVE.priceUsd} + tax
                  </p>
                  <button
                    type="button"
                    onClick={() => setClientSecret(null)}
                    className="text-sm text-cream/60 underline-offset-4 hover:text-cream hover:underline"
                  >
                    Back
                  </button>
                </div>
                <div id="checkout-form" />
              </div>
            ) : (
              <>
                {canceled && (
                  <p className="mb-5 rounded-md bg-[#eef0f5] px-4 py-3 text-sm text-cream/75">
                    Checkout canceled — your card was not charged. Reserve whenever you&rsquo;re
                    ready.
                  </p>
                )}
                <p className={labelClass}>How many tags?</p>
                <div className="mt-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1 rounded-md border border-cream/15">
                    <button
                      type="button"
                      aria-label="Fewer tags"
                      onClick={() => adjustQuantity(-1)}
                      disabled={quantity <= 1}
                      className="flex h-12 w-12 items-center justify-center text-cream/70 transition-colors hover:text-cream disabled:opacity-30"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="w-10 text-center font-display text-2xl font-medium text-cream">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="More tags"
                      onClick={() => adjustQuantity(1)}
                      disabled={quantity >= maxQuantity}
                      className="flex h-12 w-12 items-center justify-center text-cream/70 transition-colors hover:text-cream disabled:opacity-30"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-3xl font-medium text-cream">
                      <s className="mr-2 text-xl font-normal text-cream/35">${quantity * 30}</s>
                      ${quantity * RESERVE.priceUsd}
                    </p>
                    <p className="text-xs text-cream/55">
                      {quantity} × ${RESERVE.priceUsd} · plus tax at checkout
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-md border border-gold/30 bg-[#faf6ee] px-4 py-3">
                  <p className="text-[0.65rem] font-semibold tracking-[0.25em] text-gold uppercase">
                    Alpha batch — read before reserving
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-cream/70">
                    This is our first production run, and you&rsquo;re getting it at the alpha
                    price. Hardware and app are still being polished — expect some rough edges
                    while we iterate. Your tags ship once certification and final production are
                    complete; we&rsquo;ll email you progress and timelines along the way.
                  </p>
                </div>

                {paymentsReady ? (
                  <>
                    <Button
                      type="button"
                      onClick={handleReserve}
                      disabled={checkoutState === 'starting' || remaining === null}
                      className="mt-6 w-full"
                    >
                      {checkoutState === 'starting'
                        ? 'Opening secure checkout…'
                        : `Pre-order ${quantity} for $${quantity * RESERVE.priceUsd}`}
                      <ArrowRight size={16} />
                    </Button>
                    {checkoutState === 'error' && (
                      <p className="mt-3 text-sm text-[#a2543c]">
                        Checkout could not be opened — please try again in a moment.
                      </p>
                    )}
                    <p className="mt-4 flex items-center justify-center gap-2 text-xs text-cream/50">
                      <Lock size={12} />
                      Secure payment by Stripe · shipping &amp; tax calculated at checkout
                    </p>
                  </>
                ) : (
                  <p className="mt-6 rounded-md bg-[#eef0f5] px-4 py-3 text-sm leading-relaxed text-cream/75">
                    Secure checkout opens shortly. Join the waitlist below and we&rsquo;ll email you
                    the moment reservations go live.
                  </p>
                )}
              </>
            )}

            {!confirmed && (
              <div className="mt-7 border-t border-cream/10 pt-6">
                {waitlistState === 'joined' ? (
                  <p className="inline-flex items-center gap-2 text-sm text-gold-light">
                    <CheckCircle2 size={16} />
                    You are on the list — check your inbox.
                  </p>
                ) : (
                  <form onSubmit={handleJoinWaitlist}>
                    <label htmlFor="waitlist-email" className={labelClass}>
                      {soldOut ? 'Join the waitlist for the next run' : 'Not ready to pay? Join the waitlist instead'}
                    </label>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        id="waitlist-email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        required
                        className={`${inputClass} flex-1`}
                      />
                      <Button type="submit" variant="secondary" disabled={waitlistState === 'saving'}>
                        {waitlistState === 'saving' ? 'Saving…' : 'Join free'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </ScrollReveal>

          <ScrollReveal
            variant="fade"
            delay={2}
            as="p"
            className="mx-auto mt-7 max-w-md text-sm leading-relaxed text-cream/65"
          >
            Loci is a sticker-thin tracker — under 2&nbsp;mm, with 22 months of battery. Reserved
            tags ship with the first drop.
          </ScrollReveal>
        </div>
      </section>
    </div>
  )
}
