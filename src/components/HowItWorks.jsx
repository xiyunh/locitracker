import { ArrowDown, ArrowRight } from 'lucide-react'
import ScrollReveal from './ScrollReveal'
import { Button, SectionHeading } from './ui'

const steps = [
  ['01', 'Peel & stick', 'Onto keys, a passport, a remote, a bag.'],
  ['02', 'Tap to pair', 'Hold it near your phone. Done in a tap.'],
  ['03', 'Find anything', 'Map, sound, and distance cues in the Loci app.'],
]

function Step({ n, title, copy, delay }) {
  return (
    <ScrollReveal variant="up" delay={delay} className="flex flex-col items-center">
      <span className="numeral">{n}</span>
      <span className="mt-3 block font-display text-2xl font-medium text-cream">{title}</span>
      <span className="mt-1 block max-w-[15rem] text-sm leading-relaxed text-cream/60">
        {copy}
      </span>
    </ScrollReveal>
  )
}

function Connector({ delay }) {
  return (
    <ScrollReveal
      variant="fade"
      delay={delay}
      className="flex justify-center text-cream/30 sm:pt-10"
      aria-hidden="true"
    >
      <ArrowDown size={18} className="sm:hidden" />
      <ArrowRight size={18} className="hidden sm:block" />
    </ScrollReveal>
  )
}

export default function HowItWorks() {
  return (
    <section className="bg-gradient-to-b from-transparent via-[#d9e0ee]/80 to-transparent py-20 lg:py-28">
      <div className="mx-auto max-w-5xl px-6 text-center lg:px-10">
        <SectionHeading
          align="center"
          eyebrow="Simple setup"
          title="Stick it on. Track it down."
          copy="Peel, stick, and hold Loci near your phone — it pairs in a tap. Then use the Loci app to see your item on a map, play a sound, or follow distance cues when it is close by."
        />

        <div className="mt-14 grid items-start gap-6 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:gap-4">
          <Step n={steps[0][0]} title={steps[0][1]} copy={steps[0][2]} delay={1} />
          <Connector delay={2} />
          <Step n={steps[1][0]} title={steps[1][1]} copy={steps[1][2]} delay={2} />
          <Connector delay={3} />
          <Step n={steps[2][0]} title={steps[2][1]} copy={steps[2][2]} delay={3} />
        </div>

        <ScrollReveal variant="fade" delay={4} className="mt-14">
          <Button to="/experience" variant="ghost" size="none" className="text-sm">
            See it in action
            <ArrowRight size={15} />
          </Button>
        </ScrollReveal>
      </div>
    </section>
  )
}
