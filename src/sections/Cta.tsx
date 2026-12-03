import { ArrowRight } from 'lucide-react'

import { ButtonLink } from '../components/Button'
import { Container } from '../components/Container'
import { Photo } from '../components/Photo'
import { CTA, IMAGES } from '../content'

export function Cta() {
  return (
    <section className="pb-24 pt-8">
      <Container>
        <div className="relative isolate overflow-hidden rounded-[36px] border border-line-strong">
          <Photo src={IMAGES.cta} alt="A hooded robot studying a wall of glowing diagrams" className="absolute inset-0 -z-10 size-full object-cover" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-bg/95 via-bg/60 to-transparent" />
          <div className="max-w-xl px-7 py-16 sm:px-12 md:py-24">
            <h2 className="text-[clamp(34px,4.4vw,58px)] font-normal leading-[1] tracking-[-0.05em]">{CTA.title}</h2>
            <p className="mt-5 text-[17px] text-soft">{CTA.lede}</p>
            <ButtonLink href="/app" variant="paper" size="lg" className="mt-8" iconRight={<ArrowRight className="size-4" />}>
              {CTA.primary}
            </ButtonLink>
            <p className="mt-4 text-[13px] text-faint">Photo scanning, study packs and the tutor need a free Gemini API key, or a gpt-oss-120b endpoint on Modal. Notes and sample packs work without one.</p>
          </div>
        </div>
      </Container>
    </section>
  )
}
