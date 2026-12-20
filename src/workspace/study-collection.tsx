import { useCallback, useState } from 'react'
import { defaultPrintSettings, PrintSheet } from './print'
import type { PrintJob } from './print'
import type { PreviewTurn } from './workspace-view'
import { ExportButtons } from './export-buttons'

export type StudySection = { id: string; title: string; turns: PreviewTurn[] }

export function moveStudySection(sections: StudySection[], index: number, offset: number): StudySection[] {
  const target = index + offset
  const section = sections[index]
  if (!section || target < 0 || target >= sections.length) return sections
  const next = [...sections]
  next.splice(index, 1)
  next.splice(target, 0, section)
  return next
}

export function StudyCollection({ sections, setSections }: { sections: StudySection[]; setSections: (sections: StudySection[]) => void }) {
  const [job, setJob] = useState<PrintJob>()
  const close = useCallback(() => setJob(undefined), [])
  if (!sections.length) return null
  const document = { title: 'Study notes', turns: [], settings: defaultPrintSettings, date: new Date().toLocaleDateString(),
    sections: sections.map((section, index) => ({ ...section, title: section.title.trim() || `Section ${index + 1}` })) }
  return <>
    <section className="workspace study-collection" aria-label="Study collection">
      <h2>Study collection <span>({sections.length})</span></h2>
      <p>Closing this workspace clears the collection.</p>
      <ol>{sections.map((section, index) => (
        <li key={section.id}>
          <label>Section title <input value={section.title} maxLength={180} onChange={(event) => {
            const title = event.currentTarget.value
            setSections(sections.map((candidate) => candidate.id === section.id ? { ...candidate, title } : candidate))
          }} /></label>
          <button type="button" disabled={index === 0} onClick={() => setSections(moveStudySection(sections, index, -1))}>Move up</button>
          <button type="button" disabled={index === sections.length - 1} onClick={() => setSections(moveStudySection(sections, index, 1))}>Move down</button>
          <button type="button" onClick={() => setSections(sections.filter((candidate) => candidate.id !== section.id))}>Remove</button>
        </li>
      ))}</ol>
      <button type="button" disabled={!!job} onClick={() => setJob(document)}>Print combined notes</button>
      <ExportButtons job={document} />
    </section>
    {job && <PrintSheet job={job} onClose={close} />}
  </>
}
