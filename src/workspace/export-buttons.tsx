import { useState } from 'react'
import { exportMarkdown } from './markdown'
import { filenameStem } from './print'
import type { PrintJob } from './print'

function saveLocal(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ExportButtons({ job }: { job: PrintJob }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const stem = filenameStem(job.title).replace(/\.(md|docx)$/i, '') || 'AI2PDF-conversation'
  async function saveDocx() {
    setError(false)
    setBusy(true)
    try {
      const { exportDocx } = await import('./docx-export')
      saveLocal(await exportDocx(job), `${stem}.docx`)
    } catch { setError(true) }
    finally { setBusy(false) }
  }
  return <>
    <button type="button" onClick={() => saveLocal(new Blob([exportMarkdown(job)], { type: 'text/markdown;charset=utf-8' }), `${stem}.md`)}>Export Markdown</button>
    <button type="button" disabled={busy} onClick={() => { void saveDocx() }}>Export DOCX</button>
    {busy && <span role="status">Preparing DOCX…</span>}
    {error && <span role="status">DOCX export failed.</span>}
  </>
}
