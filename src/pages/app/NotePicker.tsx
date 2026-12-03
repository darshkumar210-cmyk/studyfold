import { Select } from '../../components/Field'
import { noteTitle } from '../../lib/notes'
import type { Note } from '../../shared/types'

export function NotePicker({ note, notes, onChange }: { note: Note; notes: Note[]; onChange: (id: string) => void }) {
  return (
    <Select label="Note" hideLabel value={note.id} onChange={(e) => onChange(e.target.value)} className="w-full sm:w-[320px]">
      {notes.map((n) => (
        <option key={n.id} value={n.id}>
          {noteTitle(n)}
        </option>
      ))}
    </Select>
  )
}
