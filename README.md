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
cp .env.example .env   # paste MODAL_BASE_URL + MODAL_API_KEY, then GEMINI_API_KEY
bun run dev            # http://localhost:5333
bun run typecheck
bun run build
```

Without a key everything still runs except photo reading, building a new study
pack and the tutor; the three sample notes ship with study packs so the app is
usable straight away.

## AI: gpt-oss-120b on Modal, Gemini 2.5 Flash for photos

Study packs and the tutor are written by `openai/gpt-oss-120b` served from a
Modal endpoint, which speaks the OpenAI chat completions API. gpt-oss-120b
reads text only, so photographs of notes go to `gemini-2.5-flash`; Gemini also
answers a study or tutor request whenever Modal is rate limited, out of quota,
rejecting the key or unavailable.

1. Copy `.env.example` to `.env` (it is git-ignored, so keys never get committed).
2. Create a gpt-oss-120b endpoint at <https://modal.com/library/openai/gpt-oss-120b>
   and paste the URL it prints after `MODAL_BASE_URL=` (`/v1` is added for you).
   Paste a Modal proxy token (`modal workspace proxy-tokens create`) after
   `MODAL_API_KEY=` unless the endpoint is unauthenticated.
3. Paste a key from <https://aistudio.google.com/apikey> after `GEMINI_API_KEY=`.
   Photo reading needs this one.
4. Restart `bun run dev`. `GET /api/health` reports `ai`, `providers`, `fallback`
   and `visionProvider`.

Without any key the app still runs: notes, sample study packs and PDF export
work, and the AI buttons explain what to add.

Models are configurable because deployments differ: `MODAL_MODEL` (default
`openai/gpt-oss-120b`) and `GEMINI_MODEL` / `GEMINI_VISION_MODEL` (default
`gemini-2.5-flash`). If a model is not served by your endpoint the app says so.
A Modal endpoint that scales to zero has to load gpt-oss-120b on the first
request, which can take longer than the 60 seconds the Worker waits.

Where a key goes depends on where the app runs:

- Local (`bun run dev`): `.env` in the project root, then restart.
- Deployed on Cloudflare Workers: dashboard → Workers & Pages → `studyfold` →
  Settings → Variables and Secrets → Add, Type **Secret**, names
  `MODAL_BASE_URL`, `MODAL_API_KEY` and `GEMINI_API_KEY`. Save, then run the
  same build again (or Deployments → Retry) so the new version picks them up. A
  secret set here is not in git and not in `.env`.
- Deployed on Freebuff Sites: Sites → Secrets, saved as `MODAL_BASE_URL`,
  `MODAL_API_KEY` and `GEMINI_API_KEY`; deployment variables are separate from
  `.env`.

A deployment never asks for the keys: they are secrets, so they are added once
in the dashboard and survive later deploys. Until they exist, `GET /api/health`
answers `{"ai": false}` and the AI buttons say which key to add.

## Deploy to Cloudflare

The repo builds and deploys as-is on Workers Builds:

- Build command: `bun run build`
- Deploy command: `npx wrangler deploy`

`vite build` writes the Worker to `dist/studyfold/` and the front end to
`dist/client/`; `@cloudflare/vite-plugin` writes `.wrangler/deploy/config.json`, so
`wrangler deploy` picks up that output without extra flags. Source maps are off
(`build.sourcemap: false`) and `scripts/postbuild.mjs` strips any leftover
`sourceMappingURL` comment, because Wrangler refuses to deploy a bundle that
points at a `.map` file the postbuild step deleted.

Local check before pushing:

```sh
bun run build
npx wrangler deploy --dry-run   # must end with "--dry-run: exiting now."
```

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
| `GET /api/health` | | `{ ok, ai, provider, providers, fallback, textModel, visionModel, visionProvider }` |
| `POST /api/scan` | `{ images: [{ name, dataUrl }] }` (1–6) | `{ scan: { title, subject, text } }` |
| `POST /api/study` | `{ title, subject, body }` | `{ study: { summary, keyPoints, cards, quiz } }` |
| `POST /api/chat` | `{ note, message, history }` | `{ reply: { text } }` |

Prompts and output normalisation live in `src/worker/ai.ts`. The provider
choice, the text/vision split and the Modal → Gemini fallback are in
`src/worker/providers.ts`; the two clients and their error messages are
`src/worker/modal.ts` and `src/worker/gemini.ts`, over shared types in
`src/worker/types.ts`. Input rules shared with the browser are in
`src/shared/validate.ts`.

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
