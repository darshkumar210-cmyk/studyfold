# StudyFold

A student PDF and revision toolkit. Photograph a page of notes and the app
reads the handwriting, then turns it into an editable note, a flashcard deck, a
practice quiz and a printable PDF study pack. Also: a tutor that answers only
from the note you pick, subject organisation, and spaced repetition.

Notes, photos and progress live in the browser (localStorage). The only thing
that leaves the page is what an AI request needs: a photo being read, a note
being turned into a study pack, or a question to the tutor. Those calls go
through the Worker, which holds the API key.

```sh
bun install
cp .env.example .env   # add GROQ_API_KEY
bun run dev            # http://localhost:5333
bun run typecheck
bun run build
```

Without a key everything still runs except photo reading, building a new study
pack and the tutor; the three sample notes ship with study packs so the app is
usable straight away.

## AI: Groq

Groq is the recommended provider here: it serves an OpenAI-compatible chat
completions API, its free tier is enough for a student, and its vision models
read photos of notes (OCR) at low latency.

1. Create a key at <https://console.groq.com/keys>.
2. Put it in `.env` as `GROQ_API_KEY=...` (never commit it; `.env` is ignored).
3. Restart `bun run dev`. `GET /api/health` reports `ai: true` when the Worker can see the key.

Models are configurable because Groq's lineup moves: `GROQ_MODEL` (text) and
`GROQ_VISION_MODEL` (images). Defaults are `qwen/qwen3.8-27b` for both. If a
model is not on your key the app says so and tells you to pin another.

## Routes

| Route | What it is |
| --- | --- |
| `/` | Landing page |
| `/app` | Notes: search, subject filter, due cards, quiz average, streak |
| `/app/note?id=` | Note editor: autosave, photos, study pack, PDF export |
| `/app/pdf` | PDF maker: photos of notes (read by AI) and notes, printed as one pack |
| `/app/chat?note=` | Tutor grounded in one note |
| `/app/flashcards?note=` | Spaced-repetition review of the note's cards |
| `/app/quiz?note=` | Practice quiz with explanations and saved scores |

## Worker

| Route | Body | Answers |
| --- | --- | --- |
| `GET /api/health` | | `{ ok, ai, textModel, visionModel }` |
| `POST /api/scan` | `{ images: [{ name, dataUrl }] }` (1–6) | `{ scan: { title, subject, text } }` |
| `POST /api/study` | `{ title, subject, body }` | `{ study: { summary, keyPoints, cards, quiz } }` |
| `POST /api/chat` | `{ note, message, history }` | `{ reply: { text } }` |

Prompts and output normalisation live in `src/worker/ai.ts`; the Groq client and
its error messages are in `src/worker/groq.ts`. Input rules shared with the
browser are in `src/shared/validate.ts`.

## PDF export

Export opens the browser's print dialog, where the destination can be "Save as
PDF". The document is built as A4 HTML in `src/lib/pdf.ts` and printed from a
hidden frame. That is deliberate: the browser handles every script and font, so
notes written in Arabic, Hindi, Greek or Chinese print correctly, which a
JavaScript PDF library with built-in Latin fonts would not.

## Where things live

- Landing copy and image paths: `src/content.ts`.
- Sample notes and their study packs: `src/shared/seed.ts`.
- Workspace state, spacing schedule, streaks: `src/lib/notes.ts`.
- Photo shrinking before upload: `src/lib/image.ts`.
- Design tokens and components: `src/styles.css`, `src/components/`.
- Worker: `src/worker/`, Hono routes in `src/worker/index.ts`.
