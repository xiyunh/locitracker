import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import ScrollReveal from './ScrollReveal'
import { Button, SectionHeading } from './ui'
import { inputClass } from '../lib/ui'
import {
  createSubmissionId,
  fetchWaitlistCount,
  joinWaitlist,
  savePreOrderLocally,
} from '../services/preorderApi'

export default function Waitlist() {
  const [email, setEmail] = useState('')
  const [joined, setJoined] = useState(false)
  const [count, setCount] = useState(null)

  useEffect(() => {
    fetchWaitlistCount().then((result) => {
      if (result !== null) setCount(result)
    })
  }, [])

  return (
    <section className="border-t border-white/5 bg-gradient-to-b from-charcoal to-charcoal-mid py-24 lg:py-32">
      <div className="mx-auto grid max-w-7xl items-end gap-12 px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-10">
        <SectionHeading
          eyebrow="Alpha batch"
          title="200 tags. $25 each. Then they're gone."
          copy="$30 at launch — $25 for the alpha run. Stick one to the student ID that keeps disappearing. Reserve up to four, or join the waitlist free and we'll email you the moment anything changes."
        />

        <ScrollReveal
          as="form"
          variant="right"
          delay={1}
          className="w-full"
          onSubmit={(event) => {
            event.preventDefault()
            const address = email.trim().toLowerCase()
            if (!address) return
            savePreOrderLocally({
              id: createSubmissionId(address),
              name: 'Waitlist',
              email: address,
              product: 'Waitlist',
              createdAt: new Date().toISOString(),
            })
            // Fire-and-forget: records the entry server-side and sends the
            // confirmation email; the local copy keeps the entry either way.
            joinWaitlist({ email: address })
            setJoined(true)
            setCount((current) => (current === null ? current : current + 1))
            setEmail('')
          }}
        >
          {count !== null && (
            <p className="mb-3 text-xs text-cream/55">
              <span className="font-semibold text-gold-light">{count.toLocaleString()}</span>{' '}
              people already on the list
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="waitlist-email">
              Email address
            </label>
            <input
              id="waitlist-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setJoined(false)
              }}
              placeholder="Email address"
              required
              className={`${inputClass} flex-1`}
            />
            <Button type="submit">
              Join waitlist
              <ArrowRight size={16} />
            </Button>
          </div>

          <div className="mt-4 flex min-h-6 items-center justify-between gap-4">
            <p className="text-xs text-cream/45">
              No spam. Unsubscribe anytime.{' '}
              <Link to="/waitlist" className="text-gold-light underline-offset-4 hover:underline">
                Or reserve now →
              </Link>
            </p>
            {joined && (
              <p className="inline-flex items-center gap-2 text-sm text-gold-light">
                <CheckCircle2 size={16} />
                You are on the list.
              </p>
            )}
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
