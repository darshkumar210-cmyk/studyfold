/*
  Search metadata for every page, in one place. The Worker writes it into the
  HTML before a crawler or link preview reads the page, and the browser updates
  the same tags when you navigate, so the two can never disagree.

  The canonical URL lives in SITE_URL. Change it here (and in the static tags in
  index.html, plus public/robots.txt and public/sitemap.xml) when the site moves
  to a custom domain.
*/

export const SITE_URL = 'https://studyfold.darshkumar210.workers.dev'
export const SITE_NAME = 'StudyFold'
export const SITE_LOCALE = 'en_GB'
export const OG_IMAGE = '/images/cta.webp'
export const OG_IMAGE_ALT = 'A hooded study robot beside a wall of glowing notes and diagrams'

export type PageSeo = {
  /** Absolute page path, no trailing slash. */
  path: string
  title: string
  description: string
  robots: string
}

type Meta = Omit<PageSeo, 'path'>

const PAGES: Record<string, Meta> = {
  '/': {
    title: 'StudyFold: notes to flashcards, quiz and PDF',
    description:
      'Photograph a page of notes and StudyFold reads the handwriting, writes flashcards, builds a practice quiz and exports a printable PDF study pack.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app': {
    title: 'Your notes | StudyFold',
    description:
      'Every note, photo and flashcard in one library, with due cards, quiz scores and a streak. Sample notes are included, so you can try it straight away.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/pdf': {
    title: 'PDF maker | StudyFold',
    description:
      'Turn photos of notes or written notes into one A4 study pack: the notes, every flashcard and a quiz answer key, ready to print or save as PDF.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/flashcards': {
    title: 'Flashcards | StudyFold',
    description:
      'Review your note’s flashcards with spaced repetition, so each card returns just before you would forget it. Ten minutes a day beats a night of cramming.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/quiz': {
    title: 'Quiz | StudyFold',
    description:
      'Take an exam-style quiz written from your own notes, with plausible options, an explanation for every answer and a saved score.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/chat': {
    title: 'Ask your notes | StudyFold',
    description:
      'Ask a tutor a question about the note you pick. Answers come only from that note, so the page you are revising stays the source.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/note': {
    title: 'Note | StudyFold',
    description:
      'Edit a note with autosave, add photos, build key points, flashcards and a quiz, then export the study pack as a PDF.',
    robots: 'noindex, follow',
  },
}

const NOT_FOUND: Meta = {
  title: 'Page not found | StudyFold',
  description:
    'That page is not in the library. Go back to StudyFold to read your notes, drill flashcards or export a study pack as a PDF.',
  robots: 'noindex, follow',
}

/** `/app/pdf/` and `/app/pdf?x=1` both become `/app/pdf`. */
export function normalisePath(input: string): string {
  const path = input.split('?')[0]?.split('#')[0] ?? ''
  const trimmed = path.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function pageSeo(input: string): PageSeo {
  const path = normalisePath(input)
  const page = PAGES[path] ?? NOT_FOUND
  return { path, ...page }
}

export function absoluteUrl(path: string): string {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`
}

/** WebSite + WebPage + SoftwareApplication, plus a breadcrumb on inner pages. */
export function buildJsonLd(path: string): Record<string, unknown> {
  const page = pageSeo(path)
  const url = absoluteUrl(page.path)
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: PAGES['/']!.description,
      inLanguage: 'en-GB',
    },
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: page.title,
      description: page.description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      inLanguage: 'en-GB',
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
      featureList: [
        'Reads handwriting from photos of notes',
        'Spaced-repetition flashcards',
        'Practice quizzes with an explanation for every answer',
        'A tutor that answers only from your own note',
        'Printable PDF study packs',
      ],
    },
  ]

  if (page.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: page.title.replace(/\s*\|\s*StudyFold$/, ''), item: url },
      ],
    })
  }

  return { '@context': 'https://schema.org', '@graph': graph }
}
