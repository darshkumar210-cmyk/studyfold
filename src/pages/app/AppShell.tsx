import { useState } from 'react'
import type { ReactNode } from 'react'
import { FileDown, Flame, Layers, ListChecks, MessageSquareText, NotebookPen, RotateCcw, Trash2 } from 'lucide-react'

import { Button } from '../../components/Button'
import { Logo } from '../../components/Logo'
import { Modal } from '../../components/Modal'
import { NewNoteDialog } from '../../components/NewNoteDialog'
import { StorageNotice } from '../../components/StorageNotice'
import { useToast } from '../../components/Toast'
import { cx } from '../../lib/cx'
import { resetWorkspace, streak, useDays } from '../../lib/notes'
import { Link, navigate, useLocation } from '../../lib/router'

export const APP_NAV = [
  { href: '/app', label: 'Notes', short: 'Notes', icon: NotebookPen },
  { href: '/app/pdf', label: 'PDF maker', short: 'PDF', icon: FileDown },
  { href: '/app/chat', label: 'Ask', short: 'Ask', icon: MessageSquareText },
  { href: '/app/flashcards', label: 'Flashcards', short: 'Cards', icon: Layers },
  { href: '/app/quiz', label: 'Quiz', short: 'Quiz', icon: ListChecks },
]

/** Frame for the workspace: sidebar on desktop, top bar and tab bar on phones. */
export function AppShell({ children }: { children: ReactNode }) {
  const { path, search } = useLocation()
  const [days] = useDays()
  const [newNote, setNewNote] = useState(false)
  const [workspace, setWorkspace] = useState(false)
  const toast = useToast()
  const note = new URLSearchParams(search).get('note')
  const withNote = (href: string) => (note && href !== '/app' && href !== '/app/pdf' ? `${href}?note=${note}` : href)
  const s = streak(days)

  return (
    <div className="min-h-svh bg-bg lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-line bg-night px-4 py-6 lg:flex">
        <Logo withName href="/" className="px-3" />
        <Button variant="paper" size="md" className="mx-1 mt-8" icon={<NotebookPen className="size-4" />} onClick={() => setNewNote(true)}>
          New note
        </Button>
        <nav aria-label="Workspace" className="mt-6 grid gap-1">
          {APP_NAV.map((n) => {
            const on = path === n.href || (n.href === '/app' && path === '/app/note')
            return (
              <Link
                key={n.href}
                href={withNote(n.href)}
                aria-current={on ? 'page' : undefined}
                className={cx(
                  'flex h-11 items-center gap-3 rounded-2xl px-3.5 text-[14.5px] transition-colors',
                  on ? 'bg-leaf-soft text-fg' : 'text-soft hover:bg-white/5 hover:text-fg',
                )}
              >
                <n.icon aria-hidden className={cx('size-4.5', on && 'text-leaf-text')} />
                {n.label}
              </Link>
            )
          })}
        </nav>
        <div className="glass mx-1 mt-8 rounded-[22px] p-4">
          <p className="flex items-center gap-2 text-[14px] font-medium">
            <Flame aria-hidden className="size-4 text-amber" /> {s ? `${s} day streak` : 'No streak yet'}
          </p>
          <p className="mt-1 text-[13px] leading-snug text-muted">
            {s ? 'Review a few cards today to keep it going.' : 'Study today to start a streak.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setWorkspace(true)}
          className="mt-auto flex min-h-14 items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-white/5"
        >
          <span className="round grid size-9 place-items-center rounded-full bg-white/8 text-[13px] font-medium text-soft">SF</span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-medium">Your workspace</span>
            <span className="block truncate text-[12.5px] text-muted">Saved in this browser</span>
          </span>
        </button>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur-xl lg:hidden">
        <Logo withName href="/" />
        <Button variant="paper" size="sm" className="h-10" icon={<NotebookPen className="size-4" />} onClick={() => setNewNote(true)}>
          New
        </Button>
      </header>

      <main id="main" tabIndex={-1} className="min-w-0 pb-28 outline-none lg:pb-0">
        <StorageNotice />
        {children}
      </main>

      <nav
        aria-label="Workspace"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-night/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden"
      >
        {APP_NAV.map((n) => {
          const on = path === n.href
          return (
            <Link
              key={n.href}
              href={withNote(n.href)}
              aria-current={on ? 'page' : undefined}
              className={cx('flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[11.5px]', on ? 'text-leaf-text' : 'text-muted')}
            >
              <n.icon aria-hidden className="size-5" />
              {n.short}
            </Link>
          )
        })}
      </nav>

      <NewNoteDialog open={newNote} onClose={() => setNewNote(false)} />
      <WorkspaceDialog
        open={workspace}
        onClose={() => setWorkspace(false)}
        onReset={() => {
          resetWorkspace()
          setWorkspace(false)
          toast('Workspace cleared. The three sample notes are back.')
          navigate('/app')
        }}
      />
    </div>
  )
}

function WorkspaceDialog({ open, onClose, onReset }: { open: boolean; onClose: () => void; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <Modal
      open={open}
      onClose={() => {
        setConfirm(false)
        onClose()
      }}
      title="Your workspace"
      description="Notes, photos and progress are stored in this browser. There is no account and nothing is uploaded except what a photo scan or study pack sends to the AI."
    >
      <div className="grid gap-3">
        {confirm ? (
          <div className="grid gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4">
            <p className="text-[14px] text-soft">This removes every note, photo, chat, card schedule and quiz score from this browser.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={onReset}>
                Clear everything
              </Button>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Keep my work
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" size="lg" icon={<RotateCcw className="size-4" />} onClick={() => setConfirm(true)}>
            Reset workspace
          </Button>
        )}
      </div>
    </Modal>
  )
}
