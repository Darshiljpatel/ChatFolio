import { useCallback, useEffect, useState } from 'react'
import { isSessionId, isWorkspaceReply, statusMessages } from '../session'
import type { WorkspaceReply, WorkspaceRequest } from '../session'
import { isSourceReply, sourceErrors } from '../source-contract'
import type { SourceReply, SourceRequest } from '../source-contract'
import { WorkspaceView } from './workspace-view'
import type { PreviewFile, PreviewTurn, ScanState } from './workspace-view'
import { blockText } from '../blocks'
import { allowDownloads, fileReplyLabel, fileRequest } from './file-actions'
import type { FileHandler } from './file-actions'
import type { PrintJob } from './print'

function connectionState(reply: WorkspaceReply | undefined): ScanState {
  if (!reply) return { kind: 'loading', label: 'Connecting', detail: 'Connecting to the source tab…' }

  const { status } = reply
  const detail = statusMessages[status]
  switch (status) {
    case 'ready': return { kind: 'empty', label: 'Not scanned', detail, siteName: reply.siteName }
    case 'blocked-page': return { kind: 'unsupported', label: 'Unsupported page', detail }
    case 'source-changed':
    case 'missing-tab':
    case 'expired-session': return { kind: 'permission-lost', label: 'Source unavailable', detail }
    case 'invalid-session': return { kind: 'empty', label: 'No source', detail }
    default: return { kind: 'error', label: 'Connection error', detail }
  }
}

const autoPrintStorageKey = 'ai2pdf-auto-print'
const printedSessions = new Set<string>()

function readAutoPrint(): boolean {
  try {
    const stored = globalThis.localStorage?.getItem(autoPrintStorageKey)
    return stored === null ? true : stored === '1'
  } catch { return true }
}

export function Workspace({ sessionId, sampleHref, addToStudy }: { sessionId: string; sampleHref?: string; addToStudy?: (draft: PrintJob) => void }) {
  const valid = isSessionId(sessionId)
  const [result, setResult] = useState<{ sessionId: string; reply: WorkspaceReply }>()
  const [requestNumber, setRequestNumber] = useState(0)
  const [selectedText, setSelectedText] = useState(false)
  const [includeImages, setIncludeImages] = useState(true)
  const [autoPrint, setAutoPrint] = useState(readAutoPrint)
  const [scanResult, setScanResult] = useState<{ sessionId: string; requestNumber: number; reply: SourceReply }>()
  const markAutoPrinted = useCallback(() => { printedSessions.add(sessionId) }, [sessionId])

  useEffect(() => {
    if (!valid) return

    let current = true
    const request: WorkspaceRequest = { type: 'workspace:connect', sessionId }

    async function connect() {
      let response: WorkspaceReply = { status: 'connection-failed' }
      try {
        const reply: unknown = await chrome.runtime.sendMessage(request)
        if (isWorkspaceReply(reply)) response = reply
      } catch {
        // A failed worker or extension reload leaves no valid response.
      }
      if (current) setResult({ sessionId, reply: response })
    }

    void connect()
    return () => { current = false }
  }, [sessionId, valid])

  let reply: WorkspaceReply | undefined = { status: 'invalid-session' }
  if (valid) reply = result?.sessionId === sessionId ? result.reply : undefined
  const connected = reply?.status === 'ready'

  useEffect(() => {
    if (!connected) return
    let current = true
    const request: SourceRequest = selectedText ? { type: 'source:selection', sessionId } :
      { type: requestNumber ? 'source:rescan' : 'source:scan', sessionId, ...(includeImages ? { includeImages: true } : {}) }

    async function scan() {
      let response: SourceReply = { type: 'error', code: 'failed' }
      try {
        const value: unknown = await chrome.runtime.sendMessage(request)
        if (isSourceReply(value)) response = value
      } catch {
        response = { type: 'error', code: 'source-unavailable' }
      }
      if (current) setScanResult({ sessionId, requestNumber, reply: response })
    }

    void scan()
    return () => { current = false }
  }, [connected, includeImages, requestNumber, selectedText, sessionId])

  let scan = connectionState(reply)
  const source = scanResult?.sessionId === sessionId && scanResult.requestNumber === requestNumber ? scanResult.reply : undefined
  const capture = connected && source?.type === 'capture' ? source.capture : undefined
  if (connected) {
    if (!source) scan = { ...scan, kind: 'loading', label: 'Scanning', detail: 'Reading the source tab…' }
    if (source?.type === 'error') {
      const kinds = { unsupported: 'unsupported', 'no-conversation': 'empty', 'no-selection': 'empty', 'source-unavailable': 'permission-lost' } as const
      const kind = source.code in kinds ? kinds[source.code as keyof typeof kinds] : 'error'
      scan = { ...scan, kind, label: source.code === 'no-selection' ? 'No selection' :
        { unsupported: 'Unsupported site', empty: 'No conversation', 'permission-lost': 'Access lost', error: 'Scan failed' }[kind], detail: sourceErrors[source.code] }
    }
    if (capture) {
      const count = capture.messages.length
      scan = { kind: capture.warnings.length ? 'partial' : count ? 'ready' : 'empty', siteName: capture.source.siteName,
        label: capture.source.provider === 'selection' ? 'Selected text' : count ? 'Rendered messages' : 'No messages',
        detail: capture.source.provider === 'selection' ? 'The preview contains the text selected in the source tab.' : `${count} displayed ${count === 1 ? 'message' : 'messages'} found.` }
    }
  }

  const roles = { user: 'Question', assistant: 'Answer', unknown: 'Unknown' } as const
  const turns: PreviewTurn[] = capture?.messages.map((message) => ({
    id: message.id, role: roles[message.role], title: message.blocks.map(blockText).join(' ').replace(/\s+/g, ' ').slice(0, 95) || 'Message', blocks: message.blocks,
  })) ?? []
  const first = turns[0]
  const last = turns[turns.length - 1]
  const firstQuestion = turns.find((turn) => turn.role === 'Question') ?? first
  const suggestedTitle = firstQuestion ? firstQuestion.title.slice(0, 80).trim() : (capture?.source.siteName ?? 'Conversation')
  const shouldAutoPrint = autoPrint && Boolean(capture?.messages.length) && requestNumber === 0 && !printedSessions.has(sessionId)
  const offerSelection = connected && (selectedText || (source?.type === 'error' && source.code === 'unsupported'))
  const origins = { generated: 'Assistant-generated', uploaded: 'User-uploaded', unknown: 'Unknown' } as const
  const files: PreviewFile[] = capture?.attachments.map((attachment) => ({
    id: attachment.id, filename: attachment.filename, origin: origins[attachment.origin], evidence: attachment.evidence,
    size: attachment.size, snippet: turns.find(({ id }) => id === attachment.messageId)?.title, action: attachment.action,
    detail: attachment.origin === 'unknown' ? 'Original retrieval is unavailable without a known file origin.' : {
      direct: 'Chrome can download this file from the link offered by the site.', native: 'The source page shows a download control.',
      preview: 'The source page offers a preview only.',
      unavailable: 'The site shows this filename but offers no download. Check your original file or Downloads folder.',
    }[attachment.action],
  })) ?? []

  const actOnFile: FileHandler = async (file, kind, report) => {
    if (!capture) return { type: 'error', code: 'source-unavailable' }
    if (kind === 'download' && file.action === 'direct' && !await allowDownloads()) {
      report(sourceErrors['permission-denied'])
      return { type: 'error', code: 'permission-denied' }
    }
    const target = { sessionId, captureId: capture.id, attachmentId: file.id }
    let response = await fileRequest({ ...target, type: kind === 'locate' ? 'source:locate' : 'source:download' })
    report(fileReplyLabel(response))
    for (let attempt = 0; attempt < 60 && response.type === 'download-status' &&
      (response.status === 'started' || response.status === 'pending'); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 500))
      response = await fileRequest({ ...target, type: 'source:download-status' })
      report(fileReplyLabel(response))
    }
    return response
  }

  return (
    <WorkspaceView key={capture?.id ?? sessionId} scan={scan} title={suggestedTitle} turns={turns} files={files} actOnFile={capture ? actOnFile : undefined}
      addToStudy={addToStudy}
      autoPrint={shouldAutoPrint}
      onAutoPrinted={markAutoPrinted}
      rescan={connected && !offerSelection ? () => setRequestNumber((number) => number + 1) : undefined}
      toolbarExtra={(connected || sampleHref) && <>
        {sampleHref && <a href={sampleHref}>Open sample workspace</a>}
        {offerSelection && <button type="button" disabled={scan.kind === 'loading'} onClick={() => {
          setSelectedText(true)
          setRequestNumber((number) => number + 1)
        }}>Preview selected text</button>}
        {connected && !offerSelection && <label><input type="checkbox" checked={includeImages} onChange={(event) => {
          setIncludeImages(event.currentTarget.checked)
          setRequestNumber((number) => number + 1)
        }} /> Include images</label>}
        {connected && !offerSelection && <label><input type="checkbox" checked={autoPrint} onChange={(event) => {
          const next = event.currentTarget.checked
          setAutoPrint(next)
          try { globalThis.localStorage?.setItem(autoPrintStorageKey, next ? '1' : '0') } catch { /* ignore storage errors */ }
        }} /> Auto-open Print dialog</label>}
      </>}
      activity={capture && (capture.warnings.length || first) ? <section className="capture-notes" aria-label="Capture summary">
        {first && <p><strong>First</strong> {first.title}</p>}
        {last && last !== first && <p><strong>Last</strong> {last.title}</p>}
        {capture.warnings.length > 0 && <ul>{capture.warnings.map((warning) => <li key={warning.code}>{warning.message}</li>)}</ul>}
      </section> : undefined} />
  )
}
