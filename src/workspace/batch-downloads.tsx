import { useEffect, useRef, useState } from 'react'
import type { PreviewFile } from './workspace-view'
import { allowDownloads, fileReplyLabel } from './file-actions'
import type { FileHandler } from './file-actions'

export async function runDirectBatch(items: PreviewFile[], run: FileHandler, stopped: () => boolean, report: (id: string, status: string) => void) {
  let paused = false
  for (const item of items) {
    if (item.action !== 'direct') continue
    if (stopped() || paused) {
      report(item.id, 'Stopped before starting.')
      continue
    }
    const result = await run(item, 'batch', (message) => report(item.id, message))
    if (result.type === 'download-status' && (result.status === 'pending' || result.status === 'started')) paused = true
  }
}

function availableAsBatch(file: PreviewFile): string {
  if (file.action === 'direct') return 'Ready for the download queue.'
  if (file.origin === 'Unknown') return 'File origin is unknown.'
  if (file.action === 'native') return 'Requires your click in the source tab.'
  if (file.action === 'preview') return 'Preview only. No original download is offered.'
  return 'No original download is offered.'
}

export function BatchDownloads({ files, visible, run }: { files: PreviewFile[]; visible: PreviewFile[]; run: FileHandler }) {
  const [picked, setPicked] = useState(new Set<string>())
  const [review, setReview] = useState<PreviewFile[]>()
  const [status, setStatus] = useState<Record<string, string>>({})
  const [running, setRunning] = useState(false)
  const [manual, setManual] = useState(new Set<string>())
  const active = useRef(false)
  const stop = useRef(false)

  useEffect(() => () => { stop.current = true }, [])

  function report(id: string, value: string) {
    setStatus((previous) => ({ ...previous, [id]: value }))
  }

  async function confirm(items: PreviewFile[]) {
    if (active.current) return
    active.current = true
    stop.current = false
    setRunning(true)
    setManual(new Set())
    setStatus(Object.fromEntries(items.map((item) => [item.id, availableAsBatch(item)])))
    try {
      if (items.some((item) => item.action === 'direct') && !await allowDownloads()) {
        for (const item of items.filter((file) => file.action === 'direct')) report(item.id, 'The optional downloads permission was declined.')
        return
      }
      await runDirectBatch(items, run, () => stop.current, report)
    } finally {
      active.current = false
      setRunning(false)
    }
  }

  return <details className="batch-downloads">
    <summary>Batch downloads</summary>
    {visible.length ? <fieldset disabled={running}>
      <legend>Select files for the batch</legend>
      {visible.map((file) => <label key={file.id}><input type="checkbox" checked={picked.has(file.id)} onChange={(event) => {
        const next = new Set(picked)
        if (event.currentTarget.checked) next.add(file.id)
        else next.delete(file.id)
        setPicked(next)
        setReview(undefined)
      }} /> {file.filename} · {file.origin}</label>)}
    </fieldset> : <p>No files match the current filter.</p>}
    <button type="button" disabled={!picked.size || running} onClick={() => {
      setStatus({})
      setReview(files.filter(({ id }) => picked.has(id)))
    }}>Review {picked.size} selected</button>
    {review?.length ? <section aria-label="Batch confirmation">
      <h4>{review.length} {review.length === 1 ? 'file' : 'files'} selected</h4>
      <ul>{review.map((file) => <li key={file.id}>
        <strong>{file.filename}</strong> · {file.origin}
        <p aria-live="polite">{status[file.id] ?? availableAsBatch(file)}</p>
        {status[file.id] && file.action === 'native' && !running && file.origin !== 'Unknown' && <>
          <button type="button" disabled={manual.has(file.id)} onClick={() => {
            setManual((previous) => new Set(previous).add(file.id))
            void run(file, 'download', (message) => report(file.id, message)).then((reply) => report(file.id, fileReplyLabel(reply))).finally(() => {
              setManual((previous) => { const next = new Set(previous); next.delete(file.id); return next })
            })
          }}>Use site download</button>
          <label><input type="checkbox" /> Mark handled</label>
        </>}
      </li>)}</ul>
      <button type="button" disabled={running || manual.size > 0} onClick={() => { void confirm(review) }}>
        {Object.keys(status).length ? 'Retry or check batch' : 'Confirm batch'}
      </button>
      {running && <button type="button" onClick={() => { stop.current = true }}>Stop remaining</button>}
    </section> : null}
  </details>
}
