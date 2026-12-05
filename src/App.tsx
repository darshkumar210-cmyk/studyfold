import { lazy, Suspense, useEffect, useRef } from 'react'
import type { ComponentType, ReactNode } from 'react'

import { ToastProvider } from './components/Toast'
import { scrollToHash, useLocation } from './lib/router'
import { useSeo } from './lib/seo'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { Footer } from './sections/Footer'
import { Nav } from './sections/Nav'

// Inner pages load on demand so the landing page ships alone.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => lazy(() => load().then((m) => ({ default: m[name] })))
const AppShell = lazy(() => import('./pages/app/AppShell').then((m) => ({ default: m.AppShell })))
const LibraryPage = page(() => import('./pages/app/Library'), 'LibraryPage')
const NotePage = page(() => import('./pages/app/Note'), 'NotePage')
const PdfMakerPage = page(() => import('./pages/app/PdfMaker'), 'PdfMakerPage')
const ChatPage = page(() => import('./pages/app/Chat'), 'ChatPage')
const FlashcardsPage = page(() => import('./pages/app/Flashcards'), 'FlashcardsPage')
const QuizPage = page(() => import('./pages/app/Quiz'), 'QuizPage')

/*
  The route table. `layout` picks the frame: the marketing page (nav and
  footer) or the workspace shell.
*/
type Route = { path: string; layout: 'site' | 'app'; render: () => ReactNode }

const routes: Route[] = [
  { path: '/', layout: 'site', render: () => <Home /> },
  { path: '/app', layout: 'app', render: () => <LibraryPage /> },
  { path: '/app/note', layout: 'app', render: () => <NotePage /> },
  { path: '/app/pdf', layout: 'app', render: () => <PdfMakerPage /> },
  { path: '/app/chat', layout: 'app', render: () => <ChatPage /> },
  { path: '/app/flashcards', layout: 'app', render: () => <FlashcardsPage /> },
  { path: '/app/quiz', layout: 'app', render: () => <QuizPage /> },
]

const Blank = () => <div className="min-h-screen" aria-busy="true" />

export function App() {
  const { path, hash } = useLocation()
  const hit = routes.find((r) => r.path === path)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)

  // Title, description, canonical, social cards and JSON-LD follow the route.
  useSeo(hit ? hit.path : path)

  // On navigation: jump to the hash target (once the lazy page renders) or the
  // top, and move focus to <main> so screen readers announce the new page.
  useEffect(() => {
    const isFirst = first.current
    first.current = false
    let raf = 0
    let tries = 0
    const run = () => {
      const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
      if (hash && !target && tries++ < 120) {
        raf = requestAnimationFrame(run)
        return
      }
      scrollToHash(hash, !isFirst)
      if (!isFirst && !hash) (main.current ?? document.getElementById('main'))?.focus({ preventScroll: true })
    }
    run()
    return () => cancelAnimationFrame(raf)
  }, [path, hash])

  let body: ReactNode
  if (hit?.layout === 'app') {
    body = (
      <Suspense fallback={<Blank />}>
        <AppShell>
          <Suspense fallback={<Blank />}>{hit.render()}</Suspense>
        </AppShell>
      </Suspense>
    )
  } else {
    body = (
      <>
        <Nav overlay={path === '/'} />
        <main id="main" ref={main} tabIndex={-1} className="outline-none">
          <Suspense fallback={<Blank />}>{hit ? hit.render() : <NotFound />}</Suspense>
        </main>
        <Footer />
      </>
    )
  }

  return <ToastProvider>{body}</ToastProvider>
}
