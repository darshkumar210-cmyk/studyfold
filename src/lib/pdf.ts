import type { Note, PdfParts } from '../shared/types'

/*
  PDF export goes through the browser's own print engine: the document is
  built as clean HTML in a hidden frame and sent straight to the print dialog,
  where "Save as PDF" produces the file. That keeps every script, language and
  font working (a canvas PDF library would choke on Arabic, Hindi or Greek
  notes) and it adds no dependency to the bundle.
*/

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(s: string) {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
}

/** A small Markdown subset: headings, bullets, numbered lists, bold, code. */
export function mdToHtml(md: string): string {
  const lines = md.replace(/\r/g, '').split('\n')
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let para: string[] = []

  const closeList = () => {
    if (list) {
      out.push(`</${list}>`)
      list = null
    }
  }
  const openList = (tag: 'ul' | 'ol') => {
    if (list !== tag) {
      closeList()
      out.push(`<${tag}>`)
      list = tag
    }
  }
  const flush = () => {
    if (para.length) {
      out.push(`<p>${inline(para.join(' '))}</p>`)
      para = []
    }
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      flush()
      closeList()
      continue
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      flush()
      closeList()
      const level = Math.min(4, heading[1].length + 1)
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`)
      continue
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line)
    if (bullet) {
      flush()
      openList('ul')
      out.push(`<li>${inline(bullet[1])}</li>`)
      continue
    }
    const numbered = /^(\d+)[.)]\s+(.*)$/.exec(line)
    if (numbered) {
      flush()
      openList('ol')
      out.push(`<li>${inline(numbered[2])}</li>`)
      continue
    }
    closeList()
    para.push(line)
  }
  flush()
  closeList()
  return out.join('\n')
}

const LETTERS = ['A', 'B', 'C', 'D', 'E']
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

const STYLE = `
  @page { size: A4; margin: 16mm 15mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #14181a; background: #fff; font: 11.5pt/1.55 Georgia, 'Times New Roman', serif; }
  h1, h2, h3, h4 { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0b120d; line-height: 1.2; }
  .cover { border-bottom: 2px solid #14181a; padding-bottom: 10mm; margin-bottom: 8mm; }
  .kicker { margin: 0 0 3mm; font: 8.5pt/1.3 'Helvetica Neue', Arial, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #5c6b60; }
  .cover h1 { font-size: 26pt; margin: 0 0 3mm; letter-spacing: -0.02em; }
  .muted { color: #5c6b60; font-size: 9.5pt; margin: 0; }
  section.note { break-before: page; }
  section.note header { border-bottom: 1px solid #c9d2cb; padding-bottom: 4mm; margin-bottom: 6mm; }
  section.note h1 { font-size: 17pt; margin: 0; letter-spacing: -0.01em; }
  h2 { font-size: 13pt; margin: 7mm 0 2mm; }
  h3 { font-size: 11.5pt; margin: 6mm 0 2mm; }
  p { margin: 0 0 3mm; }
  ul, ol { margin: 0 0 3mm; padding-left: 6mm; }
  li { margin-bottom: 1.5mm; }
  code { font-family: 'Courier New', monospace; font-size: 0.92em; background: #eef2ee; padding: 0 1mm; border-radius: 2px; }
  .photos { display: grid; gap: 5mm; margin: 4mm 0; }
  figure { margin: 0; break-inside: avoid; }
  figure img { width: 100%; max-height: 120mm; object-fit: contain; border: 1px solid #dfe5e0; border-radius: 3mm; }
  figcaption { font-size: 8.5pt; color: #5c6b60; margin-top: 1.5mm; }
  h3.part { margin-top: 8mm; padding-top: 3mm; border-top: 1px solid #c9d2cb; font-size: 10pt; letter-spacing: .1em; text-transform: uppercase; color: #2c4a34; }
  table.cards { width: 100%; border-collapse: collapse; font-size: 10pt; }
  table.cards th, table.cards td { text-align: left; vertical-align: top; padding: 2.5mm 3mm; border-bottom: 1px solid #dfe5e0; }
  table.cards th { font: 8.5pt/1.3 'Helvetica Neue', Arial, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #5c6b60; }
  table.cards td { width: 50%; }
  ol.quiz { padding-left: 6mm; }
  ol.quiz > li { margin-bottom: 5mm; break-inside: avoid; }
  ol.quiz .prompt { font-weight: 600; }
  ol.quiz ul { list-style: none; padding: 1.5mm 0 0; margin: 0; }
  ol.quiz ul li { margin: 0; }
  .answers { break-before: page; }
  .answers li { margin-bottom: 2mm; font-size: 10pt; }
  .foot { margin-top: 8mm; border-top: 1px solid #c9d2cb; padding-top: 3mm; font-size: 8.5pt; color: #5c6b60; }
`

function cardsSection(note: Note) {
  const cards = note.study?.cards ?? []
  if (!cards.length) return ''
  return `
    <h3 class="part">Flashcards · ${cards.length}</h3>
    <table class="cards">
      <thead><tr><th>Front</th><th>Back</th></tr></thead>
      <tbody>${cards.map((c) => `<tr><td>${inline(c.front)}</td><td>${inline(c.back)}</td></tr>`).join('')}</tbody>
    </table>`
}

function quizSection(note: Note) {
  const quiz = note.study?.quiz ?? []
  if (!quiz.length) return ''
  return `
    <h3 class="part">Practice quiz · ${quiz.length} questions</h3>
    <ol class="quiz">
      ${quiz
        .map(
          (q) => `<li><p class="prompt">${inline(q.prompt)}</p><ul>${q.options
            .map((o, i) => `<li>${LETTERS[i]}. ${inline(o)}</li>`)
            .join('')}</ul></li>`,
        )
        .join('')}
    </ol>`
}

function answerKey(notes: Note[]) {
  const rows = notes
    .filter((n) => n.study?.quiz.length)
    .map(
      (n) => `<h3>${inline(n.title)}</h3><ol class="answers-list">${(n.study?.quiz ?? [])
        .map((q) => `<li><strong>${LETTERS[q.answer] ?? '?'}</strong> — ${inline(q.why)}</li>`)
        .join('')}</ol>`,
    )
  if (!rows.length) return ''
  return `<section class="note answers"><h3 class="part">Answer key</h3>${rows.join('')}</section>`
}

export function buildStudyPackHtml(packTitle: string, notes: Note[], parts: PdfParts): string {
  const date = fmtDate(new Date().toISOString())
  const body = notes
    .map((note) => {
      const hasBody = !!note.body.trim()
      return `<section class="note">
        <header>
          <p class="kicker">${esc(note.subject || 'Notes')} · updated ${esc(fmtDate(note.updatedAt))}</p>
          <h1>${esc(note.title)}</h1>
        </header>
        ${parts.notes ? (hasBody ? mdToHtml(note.body) : '<p class="muted">No written text for this note.</p>') : ''}
        ${parts.notes && note.images.length ? `<div class="photos">${note.images.map((im) => `<figure><img src="${im.dataUrl}" alt="${esc(im.name)}"><figcaption>${esc(im.name)}</figcaption></figure>`).join('')}</div>` : ''}
        ${parts.cards ? cardsSection(note) : ''}
        ${parts.quiz ? quizSection(note) : ''}
      </section>`
    })
    .join('\n')

  const words = notes.reduce((n, x) => n + (x.body.trim() ? x.body.trim().split(/\s+/).length : 0), 0)

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(packTitle)}</title><style>${STYLE}</style></head>
<body>
  <div class="cover">
    <p class="kicker">StudyFold · student study pack</p>
    <h1>${esc(packTitle)}</h1>
    <p class="muted">${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · ${words} words · printed ${esc(date)}</p>
  </div>
  ${body}
  ${parts.quiz ? answerKey(notes) : ''}
  <p class="foot">Made with StudyFold. Always check your notes against your course material.</p>
</body></html>`
}

/**
 * Render `html` in a hidden frame and open the print dialog. Images are
 * awaited first so nothing prints as an empty box.
 */
export function printHtml(html: string, fileName: string) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('title', fileName)
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none'

  const cleanup = (delay: number) => window.setTimeout(() => frame.remove(), delay)

  frame.onload = async () => {
    const win = frame.contentWindow
    const doc = win?.document
    if (!win || !doc) return frame.remove()
    await Promise.all(
      Array.from(doc.images).map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) return resolve(null)
            img.addEventListener('load', () => resolve(null), { once: true })
            img.addEventListener('error', () => resolve(null), { once: true })
          }),
      ),
    )
    win.focus()
    win.print()
    cleanup(60_000)
  }

  frame.srcdoc = html
  document.body.appendChild(frame)
  cleanup(60_000)
}
