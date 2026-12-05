import { ArrowRight, Check } from 'lucide-react'

import { ButtonLink } from '../components/Button'
import { Container } from '../components/Container'
import { Photo } from '../components/Photo'
import { CTA, IMAGES } from '../content'

const PROOF = ['No account needed', 'Works on your phone', 'Notes stay in your browser']

export function Cta() {
  return (
    <section className="pb-24 pt-8">
      <Container>
        <div className="card-lift relative isolate overflow-hidden rounded-[36px] border border-line-strong shadow-float">
          <Photo src={IMAGES.cta} alt="A hooded robot studying a wall of glowing diagrams" className="absolute inset-0 -z-10 size-full object-cover" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-bg via-bg/80 to-bg/10" />
          <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-[440px] rounded-full bg-[radial-gradient(circle,rgb(47_194_76/0.35),transparent_65%)] blur-2xl" />
          <div className="max-w-xl px-7 py-16 sm:px-12 md:py-24">
            <h2 className="text-[clamp(34px,4.4vw,58px)] font-normal leading-[1] tracking-[-0.05em]">{CTA.title}</h2>
            <p className="mt-5 text-[17px] text-soft">{CTA.lede}</p>
            <ButtonLink href="/app" variant="paper" size="lg" className="mt-8" iconRight={<ArrowRight className="size-4" />}>
              {CTA.primary}
            </ButtonLink>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-faint">
              {PROOF.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check aria-hidden className="size-3.5 text-leaf-text" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[13px] text-faint">Photo scanning, study packs and the tutor need a free Groq or Gemini API key. Notes and sample packs work without one.</p>
          </div>
        </div>
      </Container>
    </section>
  )
}
