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
export const OG_IMAGE_WIDTH = 1536
export const OG_IMAGE_HEIGHT = 1024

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
    title: 'StudyFold: free study app for flashcards, quizzes & PDFs',
    description:
      'Free study app for students. Photograph a page of notes and StudyFold reads the handwriting, writes flashcards, builds a quiz and exports a printable PDF.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app': {
    title: 'Your notes | StudyFold',
    description:
      'Every note, photo and flashcard in one library, with due cards, quiz scores and a streak. Sample notes are included, so you can try it straight away.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/pdf': {
    title: 'Free PDF maker for notes | StudyFold',
    description:
      'Turn photos of notes or written notes into one A4 study pack: the notes, every flashcard and a quiz answer key, ready to print or save as PDF.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/flashcards': {
    title: 'Spaced repetition flashcards | StudyFold',
    description:
      'Review your note’s flashcards with spaced repetition, so each card returns just before you would forget it. Ten minutes a day beats a night of cramming.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/quiz': {
    title: 'Practice quiz from your notes | StudyFold',
    description:
      'Take an exam-style quiz written from your own notes, with plausible options, an explanation for every answer and a saved score.',
    robots: 'index, follow, max-image-preview:large',
  },
  '/app/chat': {
    title: 'Ask your notes: AI study tutor | StudyFold',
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

/*
  The questions students actually type into Google, answered in the visitor's
  own words. The landing page renders these, and the WebPage carries them as
  FAQPage structured data.
*/
export const FAQ_ITEMS = [
  {
    q: 'Is StudyFold free to use?',
    a: 'Yes. There is no account, no trial and no paywall. Photo scanning, study packs and the tutor call an AI model, so the site asks for your own free Groq or Gemini API key; everything else runs without one.',
  },
  {
    q: 'How do I turn my notes into flashcards?',
    a: 'Open the workspace, add a note (or scan photos of it), then press Build study pack. StudyFold writes up to eight flashcards and a five-question quiz straight from the text of that note, and you can edit any card afterwards.',
  },
  {
    q: 'Does it read handwriting in photos of notes?',
    a: 'Yes. Photograph a page, whiteboard or printed handout — up to six photos per scan — and the vision model returns clean, editable text with headings, bullets and maths kept in order.',
  },
  {
    q: 'Do I need an account or an app to install?',
    a: 'No. StudyFold runs in the browser, on a phone or a laptop, from a single URL. Notes are saved in that browser’s local storage, so there is nothing to sign up for and nothing to install.',
  },
  {
    q: 'Are my notes private?',
    a: 'Notes, photos and flashcards stay in your browser. Only a photo you choose to scan, or a note you ask about, is sent through the server to the AI provider, and keys never reach the page.',
  },
  {
    q: 'Can I print the study pack or save it as a PDF?',
    a: 'Yes. The PDF maker lays your note, every flashcard and the quiz answer key onto A4 pages with print styles applied, so you can save as PDF from the browser or send it straight to a printer.',
  },
  {
    q: 'What is spaced repetition, and why does it help?',
    a: 'Each flashcard is scheduled to come back just before you would forget it — sooner for new cards, later for ones you keep getting right. Reviewing due cards for ten minutes a day holds material better than re-reading it all the night before.',
  },
  {
    q: 'How is this different from a general AI chatbot?',
    a: 'Answers are grounded in the note you pick, so revision stays on the page you were given, and the output is a study pack: key points, flashcards, a quiz with explanations and a printable PDF, not just a wall of text.',
  },
] as const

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

/** WebSite + WebPage + SoftwareApplication, plus breadcrumbs (and the FAQ on home). */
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

  if (page.path === '/') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${SITE_URL}/#faq`,
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    })
  }

  return { '@context': 'https://schema.org', '@graph': graph }
}
