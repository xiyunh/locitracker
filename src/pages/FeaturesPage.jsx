import ScrollReveal from '../components/ScrollReveal'
import WorldMap from '../components/WorldMap'
import Features from '../components/Features'
import HowItWorks from '../components/HowItWorks'
import Membership from '../components/Membership'

const stars = [
  { top: '24%', delay: '2s', dur: '12s', scale: 0.7 },
  { top: '58%', delay: '7.5s', dur: '14s', scale: 0.55 },
  { top: '76%', delay: '12s', dur: '13s', scale: 0.8 },
]

function GlassHeader() {
  return (
    <header className="liquid-glass-band relative overflow-hidden px-6 pt-40 pb-20 lg:pt-48 lg:pb-24">
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_70%_95%_at_50%_45%,black_25%,transparent_80%)] [-webkit-mask-image:radial-gradient(ellipse_70%_95%_at_50%_45%,black_25%,transparent_80%)]"
      >
        <WorldMap className="h-full w-full scale-[1.35]" />
      </div>

      {stars.map((star) => (
        <span
          key={star.top}
          aria-hidden="true"
          className="shooting-star"
          style={{ '--top': star.top, '--delay': star.delay, '--dur': star.dur, '--scale': star.scale }}
        />
      ))}

      <ScrollReveal variant="up" delay={0} className="relative mx-auto max-w-3xl text-center">
        <p className="flex items-center justify-center gap-3 text-[0.65rem] font-medium tracking-[0.35em] text-gold uppercase">
          <span className="h-px w-8 bg-gold/70" aria-hidden="true" />
          Why Loci
          <span className="h-px w-8 bg-gold/70" aria-hidden="true" />
        </p>
        <h1 className="mt-6 font-display text-6xl leading-[0.98] font-medium tracking-tight text-cream lowercase sm:text-7xl lg:text-8xl">
          built to find anything
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-cream-muted">
          Sticker-thin design, the Loci network, and privacy built in from day one.
        </p>
        <p className="mt-8 text-[0.65rem] font-medium tracking-[0.3em] text-cream/45 uppercase">
          40 × 40 mm &nbsp;·&nbsp; under 2 mm thin &nbsp;·&nbsp; 22 months of battery
        </p>
      </ScrollReveal>
    </header>
  )
}

export default function FeaturesPage() {
  return (
    <>
      <GlassHeader />
      <Features />
      <HowItWorks />
      <Membership />
    </>
  )
}
