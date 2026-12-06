import { Plus } from 'lucide-react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { FAQ_ITEMS } from '../shared/seo'

/** The long-tail questions, answered on the page and as FAQPage data. */
export function Faq() {
  return (
    <section id="faq" className="relative py-28 md:py-36">
      <Container>
        <SectionHeading
          eyebrow="Questions"
          title="What students ask before they start"
          lede="Short answers about the free study app, the flashcards, the quiz and the PDF packs."
        />
        <div className="mt-14 grid gap-4 md:grid-cols-2">
          {FAQ_ITEMS.map((item, i) => (
            <Reveal key={item.q} delay={i * 60}>
              <details className="group h-full rounded-[24px] border border-line bg-panel p-6 transition-colors open:border-leaf/25 hover:border-white/15">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[17px] font-medium leading-snug tracking-[-0.02em] marker:content-none">
                  {item.q}
                  <Plus
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-leaf-text transition-transform duration-300 ease-[var(--ease-brand)] group-open:rotate-45"
                  />
                </summary>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{item.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}
