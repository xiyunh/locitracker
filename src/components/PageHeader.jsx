import ScrollReveal from './ScrollReveal'
import { Eyebrow } from './ui'
import logoWhite from '../assets/loci-logo-white.png'

/**
 * Page hero. `tone`:
 *  - 'default' — light, centered (most pages)
 *  - 'ink'     — near-black slab with grid texture and gold glow (Enterprise)
 */
export default function PageHeader({ label, title, emphasis, subtitle, tone = 'default' }) {
  if (tone === 'ink') {
    return (
      <div>
        <div className="relative overflow-hidden bg-[#0a1a29] px-6 pt-36 pb-16 lg:px-10 lg:pt-44 lg:pb-24">
          <div aria-hidden="true" className="grid-texture absolute inset-0" />
          <div
            aria-hidden="true"
            className="absolute -top-24 right-[-10%] h-96 w-96 rounded-full bg-gradient-to-br from-[#d7bda2]/25 via-brand-light/15 to-transparent blur-3xl"
          />

          <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-12">
            <ScrollReveal variant="up" delay={0} className="max-w-3xl">
              <p className="flex items-center gap-3 text-[0.65rem] font-medium tracking-[0.35em] text-[#d7bda2] uppercase">
                <span className="h-px w-8 shrink-0 bg-[#d7bda2]/70" aria-hidden="true" />
                {label}
              </p>
              <h1 className="mt-6 font-display text-6xl leading-[0.98] font-medium tracking-tight text-white sm:text-7xl lg:text-8xl">
                {title}{' '}
                {emphasis && <em className="font-normal text-[#d7bda2]">{emphasis}</em>}
              </h1>
              {subtitle && (
                <p className="mt-6 max-w-xl text-base leading-relaxed text-white/60">{subtitle}</p>
              )}
            </ScrollReveal>

            <ScrollReveal variant="left" delay={1} className="hidden shrink-0 lg:block">
              <img
                src={logoWhite}
                alt="Loci"
                className="w-64 xl:w-80"
                draggable="false"
              />
            </ScrollReveal>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden border-b border-white/5 bg-charcoal pt-36 pb-16 lg:pt-44 lg:pb-20">
      <div className="mx-auto max-w-4xl px-6 text-center lg:px-10">
        <ScrollReveal variant="up" delay={0} className="relative">
          <Eyebrow>{label}</Eyebrow>
          <h1 className="mt-5 font-display text-6xl leading-[1] font-medium tracking-tight text-cream sm:text-7xl lg:text-8xl">
            {title}{' '}
            {emphasis && <em className="font-normal text-gold-light">{emphasis}</em>}
          </h1>
          {subtitle && <p className="mx-auto mt-6 max-w-2xl text-cream-muted">{subtitle}</p>}
        </ScrollReveal>
      </div>
    </div>
  )
}
