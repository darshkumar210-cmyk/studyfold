/*
  Every string on the landing page, and the image paths in one place.
*/

export const BRAND = {
  name: 'StudyFold',
  tagline: 'Student PDF & study toolkit',
}

export const IMAGES = {
  hero: '/images/hero.webp',
  upload: '/images/feature-upload.webp',
  cards: '/images/feature-cards.webp',
  quiz: '/images/feature-quiz.webp',
  cta: '/images/cta.webp',
  mascot: '/images/mascot.webp',
}

export const NAV = [
  { label: 'Features', href: '/#features' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'PDF maker', href: '/app/pdf' },
]

export const HERO = {
  titleTop: 'Notes in.',
  titleBottom: 'Study out.',
  lede: 'Photograph your notes and StudyFold reads them, writes flashcards, builds a quiz and exports a clean PDF. A student desk, not a document tool for the office.',
  cta: 'Make a PDF',
  secondary: 'Open the workspace',
  caption: 'One page of notes becomes searchable text, cards you can drill, a quiz that explains itself, and a PDF you can print.',
  files: [
    { kind: 'png', label: 'Photo', lead: 'Snap your notes', body: 'or a whiteboard, and the handwriting is read into clean, editable text.' },
    { kind: 'doc', label: 'Note', lead: 'Organise by subject', body: 'with key points, flashcards and a tutor that answers only from your note.' },
    { kind: 'pdf', label: 'PDF', lead: 'Export a study pack', body: 'notes, cards and a quiz answer key, ready to print or read on the bus.' },
  ] as const,
}

export const FEATURES = {
  eyebrow: 'What it does',
  title: 'A study desk for the night before the exam',
  lede: 'Five tools over one library, so a photo you take in class is revision material by the time you get home.',
  items: [
    {
      image: 'upload' as const,
      title: 'Reads handwriting from photos',
      body: 'A page from your camera roll becomes an editable note, with headings, bullets and maths kept in the right order.',
    },
    {
      image: 'cards' as const,
      title: 'Flashcards that return at the right time',
      body: 'Spaced repetition schedules each card for the moment you are about to forget it. Ten minutes a day beats a night of cramming.',
    },
    {
      image: 'quiz' as const,
      title: 'Quizzes with an explanation for every answer',
      body: 'Exam-style questions written from your own notes, with plausible wrong options and a one-line reason for the right one.',
    },
  ],
  extras: [
    { icon: 'file' as const, title: 'PDF maker', body: 'Print notes, cards and an answer key as one A4 pack.' },
    { icon: 'message' as const, title: 'Ask your notes', body: 'A tutor that answers only from the note you pick.' },
    { icon: 'layers' as const, title: 'Sorted by subject', body: 'Search every note, photo and card from one list.' },
    { icon: 'lock' as const, title: 'Private by default', body: 'Notes stay in your browser; only a scan leaves it.' },
  ],
}

export const STEPS = {
  eyebrow: 'How it works',
  title: 'Photo, note, deck, PDF: in one sitting',
  items: [
    { n: '01', title: 'Start from what you have', body: 'A photo of the board, a pasted chapter or a blank page. Up to six photos per scan, shrunk in the browser first.' },
    { n: '02', title: 'Build the study pack', body: 'One click turns the note into key points, eight flashcards and a five-question quiz, all grounded in your own text.' },
    { n: '03', title: 'Drill it, then print it', body: 'Review due cards, take the quiz, ask the tutor, and export the whole thing as a PDF for the walk to class.' },
  ],
  demo: [
    { from: 'you' as const, text: 'What actually happens in the Calvin cycle?' },
    {
      from: 'tutor' as const,
      text: 'RuBisCO fixes CO₂ onto RuBP in the stroma. ATP and NADPH from the light reactions reduce it to G3P, which becomes glucose while the rest regenerates RuBP.',
    },
    { from: 'you' as const, text: 'Turn that into flashcards' },
  ],
}

export const CTA = {
  title: 'Tonight’s notes, ready for tomorrow',
  lede: 'No account, no upload of your whole folder. Open the workspace and try it on the sample notes.',
  primary: 'Open the workspace',
}

export const FOOTER = {
  blurb: 'A student PDF and revision toolkit: photo to notes, notes to flashcards, and a printed study pack at the end.',
  columns: [
    {
      title: 'Tools',
      links: [
        { label: 'PDF maker', href: '/app/pdf' },
        { label: 'Flashcards', href: '/app/flashcards' },
        { label: 'Quiz', href: '/app/quiz' },
        { label: 'Ask', href: '/app/chat' },
      ],
    },
    {
      title: 'Learn',
      links: [
        { label: 'Features', href: '/#features' },
        { label: 'How it works', href: '/#how-it-works' },
        { label: 'Your notes', href: '/app' },
      ],
    },
  ],
  legal: '© 2026 StudyFold. Built for studying, not for cheating.',
}
