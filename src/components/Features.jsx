import { Link } from 'react-router-dom'
import { Check, Minus } from 'lucide-react'
import ScrollReveal from './ScrollReveal'
import { Eyebrow } from './ui'
import { productImages } from '../data/productImages'
import cardsKeyed from '../assets/product-cards-keyed.webp'
import appMap from '../assets/app-screen-map.webp'
import appNearby from '../assets/app-screen-nearby.webp'

function SpecRow({ items }) {
  return (
    <p className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.65rem] font-medium tracking-[0.25em] text-cream-muted uppercase">
      {items.map((item, i) => (
        <span key={item} className="flex items-center gap-4">
          {i > 0 && <span className="h-1 w-1 rounded-full bg-gold/60" aria-hidden="true" />}
          {item}
        </span>
      ))}
    </p>
  )
}

function Row({ image, eyebrow, title, children, reversed = false, specs }) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
      <ScrollReveal
        variant={reversed ? 'right' : 'left'}
        className={reversed ? 'lg:order-2' : ''}
      >
        {image}
      </ScrollReveal>
      <ScrollReveal
        variant={reversed ? 'left' : 'right'}
        delay={1}
        className={reversed ? 'lg:order-1' : ''}
      >
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-4 max-w-md font-display text-4xl leading-[1.02] font-medium text-cream lg:text-5xl">
          {title}
        </h2>
        <div className="mt-5 max-w-md space-y-4 text-[15px] leading-relaxed text-cream-muted">
          {children}
        </div>
        {specs && <SpecRow items={specs} />}
      </ScrollReveal>
    </div>
  )
}

/* ── the Loci network, as a flow ─────────────────────────────────── */

const networkSteps = [
  {
    title: 'Tagged',
    copy: 'A Loci sticker rides along, paired to your phone.',
  },
  {
    title: 'Out of reach',
    copy: 'It slips out of Bluetooth range — a café, a cab, a carousel.',
  },
  {
    title: 'The network relays',
    copy: 'Nearby phones running Loci pass its position along — encrypted and anonymous.',
  },
  {
    title: 'Pinned on your map',
    copy: 'The app shows the last known location and guides you back.',
  },
]

function NetworkFlow() {
  return (
    <div>
      <ScrollReveal variant="up" delay={0} className="mx-auto max-w-2xl text-center">
        <Eyebrow line={false} className="justify-center">
          The Loci network
        </Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[1.02] font-medium text-cream lg:text-5xl">
          How something lost gets found.
        </h2>
      </ScrollReveal>

      <ol className="relative mx-auto mt-14 grid max-w-5xl gap-10 lg:grid-cols-4 lg:gap-8">
        <span
          aria-hidden="true"
          className="absolute top-6 right-[12%] left-[12%] hidden h-px bg-cream/15 lg:block"
        />
        <span
          aria-hidden="true"
          className="absolute top-4 bottom-4 left-6 w-px bg-cream/15 lg:hidden"
        />
        {networkSteps.map((step, i) => (
          <ScrollReveal
            as="li"
            key={step.title}
            variant="up"
            delay={i}
            className="relative flex gap-5 lg:flex-col lg:items-center lg:gap-0 lg:text-center"
          >
            <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-cream/20 bg-charcoal font-display text-sm tracking-wider text-gold">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="lg:mt-5">
              <span className="block font-display text-xl font-medium text-cream">
                {step.title}
              </span>
              <span className="mt-1 block max-w-[16rem] text-sm leading-relaxed text-cream/60">
                {step.copy}
              </span>
            </span>
          </ScrollReveal>
        ))}
      </ol>

      <ScrollReveal variant="fade" delay={4} className="mt-10 text-center">
        <p className="text-sm text-cream-muted">
          Private by design.{' '}
          <Link to="/privacy" className="text-gold underline-offset-4 hover:underline">
            Read how we handle data
          </Link>
          .
        </p>
      </ScrollReveal>
    </div>
  )
}

/* ── comparison: sticker vs. clip-on tag ─────────────────────────── */

function BarRow({ name, value, pct, highlight = false }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-4 sm:grid-cols-[10rem_1fr_auto]">
      <span
        className={`text-xs tracking-wide ${highlight ? 'font-semibold text-cream' : 'text-cream/55'}`}
      >
        {name}
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-cream/8">
        <span
          className={`block h-full rounded-full ${highlight ? 'bg-gold' : 'bg-cream/25'}`}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span
        className={`text-xs tabular-nums ${highlight ? 'font-semibold text-cream' : 'text-cream/55'}`}
      >
        {value}
      </span>
    </div>
  )
}

const fitRows = [
  ['Slides inside a passport cover', true],
  ['Sits flat under a laptop or keyboard', true],
  ['Sticks to a remote, a camera, a controller', true],
]

function Comparison() {
  return (
    <div className="mx-auto max-w-3xl">
      <ScrollReveal variant="up" delay={0} className="text-center">
        <Eyebrow line={false} className="justify-center">
          The difference
        </Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[1.02] font-medium text-cream lg:text-5xl">
          A sticker, not a keychain.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-cream-muted">
          Clip-on trackers need a loop, a holder, or a pocket. Loci needs a flat surface —
          and that changes what you can protect.
        </p>
      </ScrollReveal>

      <ScrollReveal variant="up" delay={1} className="mt-14 border-t border-cream/10 pt-8">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[0.65rem] font-medium tracking-[0.25em] text-cream/50 uppercase">
            Thickness
          </h3>
          <span className="text-[0.6rem] tracking-[0.2em] text-cream/40 uppercase">
            Lower is better
          </span>
        </div>
        <div className="mt-6 space-y-4">
          <BarRow name="Loci Sticker" value="under 1.5 mm" pct={17} highlight />
          <BarRow name="Typical clip-on tag" value="~8 mm" pct={100} />
        </div>
      </ScrollReveal>

      <ScrollReveal variant="up" delay={2} className="mt-10 border-t border-cream/10 pt-8">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[0.65rem] font-medium tracking-[0.25em] text-cream/50 uppercase">
            Battery life
          </h3>
          <span className="text-[0.6rem] tracking-[0.2em] text-cream/40 uppercase">
            Higher is better
          </span>
        </div>
        <div className="mt-6 space-y-4">
          <BarRow name="Loci Sticker" value="22 months" pct={100} highlight />
          <BarRow name="Typical clip-on tag" value="~12 months" pct={55} />
        </div>
      </ScrollReveal>

      <ScrollReveal variant="up" delay={3} className="mt-10 border-t border-cream/10 pt-8">
        <div className="grid grid-cols-[1fr_4rem_5.5rem] items-baseline gap-4 sm:grid-cols-[1fr_6rem_7rem]">
          <h3 className="text-[0.65rem] font-medium tracking-[0.25em] text-cream/50 uppercase">
            Where it fits
          </h3>
          <span className="text-center text-[0.6rem] tracking-[0.15em] text-cream/60 uppercase">
            Loci
          </span>
          <span className="text-center text-[0.6rem] tracking-[0.15em] text-cream/40 uppercase">
            Clip-on tag
          </span>
        </div>
        <div className="mt-5 space-y-0">
          {fitRows.map(([label]) => (
            <div
              key={label}
              className="grid grid-cols-[1fr_4rem_5.5rem] items-center gap-4 border-t border-cream/5 py-3.5 first:border-t-0 sm:grid-cols-[1fr_6rem_7rem]"
            >
              <span className="text-sm text-cream/75">{label}</span>
              <span className="flex justify-center">
                <Check size={16} className="text-gold" aria-label="Yes" />
              </span>
              <span className="flex justify-center">
                <Minus size={16} className="text-cream/30" aria-label="Needs a holder" />
              </span>
            </div>
          ))}
        </div>
        <p className="mt-6 text-[0.65rem] leading-relaxed text-cream/35">
          Clip-on figures are representative of common coin-cell trackers; they vary by model.
        </p>
      </ScrollReveal>
    </div>
  )
}

/* ── page body ───────────────────────────────────────────────────── */

export default function Features() {
  return (
    <section id="features" className="py-16 lg:py-24">
      <div className="mx-auto max-w-6xl space-y-24 px-6 lg:space-y-32 lg:px-10">
        <Row
          eyebrow="Sticks to anything"
          title="Thin enough to disappear."
          image={
            <img
              src={productImages['loci-sticker-single'].src}
              alt="A single Loci sticker with the compass mark"
              width={1200}
              height={1200}
              loading="lazy"
              className="aspect-[4/5] w-full rounded-2xl object-cover shadow-xl shadow-black/10"
            />
          }
          specs={['<1.5 mm thin', '22 months battery', 'Re-stickable']}
        >
          <p>
            Loci is not a tag you clip on — it is a sticker you press on. At under two
            millimeters it slips inside a passport cover, under a laptop, behind a remote,
            places a bulky tracker could never go.
          </p>
          <p>Peel it, stick it, and forget it is there until the moment you need it.</p>
        </Row>

        {/* Pull quote — a breath between rows */}
        <ScrollReveal variant="fade" className="mx-auto max-w-3xl text-center">
          <span className="hairline-gold mx-auto block w-16" aria-hidden="true" />
          <p className="mt-8 font-display text-3xl leading-tight font-medium text-cream sm:text-4xl lg:text-5xl">
            It doesn&apos;t clip on. It sticks on.
          </p>
          <span className="hairline-gold mx-auto mt-8 block w-16" aria-hidden="true" />
        </ScrollReveal>

        {/* Wide banner — a different scale from the rows around it */}
        <div>
          <ScrollReveal variant="fade">
            <img
              src={cardsKeyed}
              alt="Two Loci stickers, each with the compass mark"
              loading="lazy"
              className="aspect-[21/9] w-full rounded-2xl object-cover shadow-xl shadow-black/10"
            />
          </ScrollReveal>
          <div className="mt-10 grid gap-6 lg:grid-cols-[auto_1fr] lg:gap-20">
            <ScrollReveal variant="up" delay={1}>
              <Eyebrow>Everyday carry</Eyebrow>
              <h2 className="mt-4 max-w-sm font-display text-4xl leading-[1.02] font-medium text-cream lg:text-5xl">
                Never wonder where your things went.
              </h2>
            </ScrollReveal>
            <ScrollReveal
              variant="up"
              delay={2}
              className="max-w-xl space-y-4 self-end text-[15px] leading-relaxed text-cream-muted"
            >
              <p>
                Keys on the counter, a wallet in yesterday&apos;s jacket, luggage somewhere
                between check-in and the carousel — if it leaves the house with you, a Loci
                can bring it back.
              </p>
              <p>
                Share anything with family and friends, so the people who borrow your things
                can find them too.
              </p>
            </ScrollReveal>
          </div>
        </div>

        <Row
          reversed
          eyebrow="Beyond Bluetooth"
          title="Found, even far away."
          image={
            <div className="relative mx-auto w-full max-w-sm py-6">
              <img
                src={appNearby}
                alt="Loci app — Find Nearby guidance pointing to a tag within reach"
                loading="lazy"
                className="absolute top-12 -right-2 hidden w-48 rotate-6 rounded-[1.6rem] border border-white/15 opacity-85 shadow-2xl shadow-black/25 sm:block"
              />
              <img
                src={appMap}
                alt="Loci app — map of your tags with last-seen times"
                loading="lazy"
                className="relative z-10 ml-0 w-60 rounded-[1.6rem] border border-white/15 shadow-2xl shadow-black/30 sm:ml-4"
              />
            </div>
          }
        >
          <p>
            Nearby, the Loci app guides you with sound and distance cues. Farther out, the
            Loci network quietly relays an item&apos;s last known location back to you —
            encrypted and anonymous the whole way.
          </p>
        </Row>

        <NetworkFlow />

        <Comparison />
      </div>
    </section>
  )
}
