import { Cta } from '../sections/Cta'
import { Faq } from '../sections/Faq'
import { Features } from '../sections/Features'
import { Hero } from '../sections/Hero'
import { HowItWorks } from '../sections/HowItWorks'

export function Home() {
  return (
    <>
      <Hero />
      <Features />
      <HowItWorks />
      <Faq />
      <Cta />
    </>
  )
}
