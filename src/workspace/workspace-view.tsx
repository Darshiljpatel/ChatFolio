import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { blockText } from '../blocks'
import type { Block } from '../blocks'
import { defaultPrintSettings, filenameStem, PaperContent, PrintOptions, PrintSheet } from './print'
import type { PrintJob } from './print'
import type { AttachmentAction } from '../source-contract'
import { BatchDownloads } from './batch-downloads'
import type { FileHandler } from './file-actions'
import { ExportButtons } from './export-buttons'

const tabs = [
  { id: 'conversation', label: 'Conversation' },
  { id: 'files', label: 'PDF files' },
] as const

type TabId = (typeof tabs)[number]['id']
export type PreviewTurn = { id: string; role: 'Question' | 'Answer' | 'Unknown'; title: string; blocks: Block[] }
export type PreviewFile = { id: string; filename: string; origin: 'Assistant-generated' | 'User-uploaded' | 'Unknown'; detail: string;
  snippet?: string; evidence?: string[]; size?: string; action?: AttachmentAction }
export type ScanState = {
  kind: 'empty' | 'loading' | 'ready' | 'partial' | 'unsupported' | 'permission-lost' | 'error'
  label: string
  detail: string
  siteName?: string
}

const statusDescriptions: Record<ScanState['kind'], string> = {
  empty: 'Items will appear here after the source page has been scanned.',
  loading: 'Waiting for the source page.',
  ready: 'Items from the source page will appear here.',
  partial: 'Only available items are shown.',
  unsupported: 'Choose a supported source page to continue.',
  'permission-lost': 'Reopen the workspace from the source tab to continue.',
  error: 'The workspace could not load items from the source page.',
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><p className="empty-title">{title}</p><p>{detail}</p></div>
}

type WorkspaceViewProps = {
  scan: ScanState
  turns?: PreviewTurn[]
  files?: PreviewFile[]
  title?: string
  toolbarExtra?: ReactNode
  rescan?: () => void
  activity?: ReactNode
  actOnFile?: FileHandler
  addToStudy?: (draft: PrintJob) => void
  autoPrint?: boolean
  onAutoPrinted?: () => void
}

type Draft = { excluded: Set<string>; hidden: Set<string>; title?: string }
const cleanDraft: Draft = { excluded: new Set(), hidden: new Set(), title: undefined }

export function WorkspaceView({ scan, turns = [], files = [], title = 'Conversation', toolbarExtra, rescan, activity, actOnFile, addToStudy, autoPrint, onAutoPrinted }: WorkspaceViewProps) {
  const id = useId()
  const [tab, setTab] = useState<TabId>('conversation')
  const [history, setHistory] = useState<Draft[]>([cleanDraft])
  const anchor = useRef<number | undefined>(undefined)
  const draft = history.at(-1) ?? cleanDraft
  const { excluded, hidden } = draft
  const [fileId, setFileId] = useState<string>()
  const [filter, setFilter] = useState('all')
  const selectedTurns = turns.filter((turn) => !excluded.has(turn.id))
  const [settings, setSettings] = useState(defaultPrintSettings)
  const [job, setJob] = useState<PrintJob>()
  const closePrint = useCallback(() => setJob(undefined), [])
  const visibleBlocks = (turn: PreviewTurn) => ({ ...turn, blocks: turn.blocks.filter((_, index) => !hidden.has(`${turn.id}:${index}`)) })
  const printable = selectedTurns.map(visibleBlocks).filter((turn) => turn.blocks.length > 0)
  const paper = { turns: printable, title: draft.title?.trim() || title, settings, date: new Date().toLocaleDateString() }
  const autoPrintTriggered = useRef(false)
  const paperRef = useRef(paper)
  paperRef.current = paper

  useEffect(() => {
    if (!autoPrint || autoPrintTriggered.current || !printable.length || tab !== 'conversation') return
    autoPrintTriggered.current = true
    onAutoPrinted?.()
    const timer = setTimeout(() => setJob(paperRef.current), 150)
    return () => clearTimeout(timer)
  }, [autoPrint, onAutoPrinted, printable.length, tab])
  const intro = selectedTurns.find((turn) => turn.role === 'Answer' && turn.blocks.length > 1 &&
    turn.blocks[0]?.kind === 'paragraph' && !hidden.has(`${turn.id}:0`))
  const visibleFiles = files.filter((file) => filter === 'all' || file.origin === filter ||
    (filter === 'available' && file.origin !== 'Unknown' && (file.action === 'direct' || file.action === 'native')))
  const selectedFile = visibleFiles.find((file) => file.id === fileId) ?? visibleFiles[0]
  const [fileStatuses, setFileStatuses] = useState<Record<string, string>>({})
  const busyFiles = useRef(new Set<string>())
  const [activeFiles, setActiveFiles] = useState(new Set<string>())
  const fileAction = selectedFile && selectedFile.origin !== 'Unknown' && selectedFile.action && selectedFile.action !== 'unavailable' ? selectedFile.action : undefined
  const canDownload = !!actOnFile && !!fileAction
  const fileActionLabel = fileAction ? { direct: 'Download original', native: 'Use site download', preview: 'Open preview' }[fileAction] : 'Download original'

  function runFile(kind: 'locate' | 'download') {
    if (!actOnFile || !selectedFile || busyFiles.current.has(selectedFile.id)) return
    const { id } = selectedFile
    busyFiles.current.add(id)
    setActiveFiles(new Set(busyFiles.current))
    void actOnFile(selectedFile, kind, (message) => setFileStatuses((previous) => ({ ...previous, [id]: message }))).finally(() => {
      busyFiles.current.delete(id)
      setActiveFiles(new Set(busyFiles.current))
    })
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % tabs.length; break
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break
      case 'Home': next = 0; break
      case 'End': next = tabs.length - 1; break
      default: return
    }
    const nextTab = tabs[next]
    if (!nextTab) return
    event.preventDefault()
    setTab(nextTab.id)
    document.getElementById(`${id}-${nextTab.id}`)?.focus()
  }

  function edit(change: Partial<Draft>) {
    setHistory((previous) => [...previous.slice(-39), { ...(previous.at(-1) ?? cleanDraft), ...change }])
  }

  function setSelected(index: number, included: boolean, range: boolean) {
    const start = range ? anchor.current ?? index : index
    anchor.current = index
    const next = new Set(excluded)
    for (const turn of turns.slice(Math.min(index, start), Math.max(index, start) + 1)) {
      if (included) next.delete(turn.id)
      else next.add(turn.id)
    }
    edit({ excluded: next })
  }

  return (
    <><main className="workspace">
      <header className="workspace-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <h1>AI2PDF</h1>
        </div>
        <div className="primary-action">
          <button className="primary-button" type="button" disabled={tab === 'files' ? !canDownload || (selectedFile && activeFiles.has(selectedFile.id)) : !printable.length || !!job}
            onClick={() => tab === 'files' ? runFile('download') : setJob(paper)} aria-describedby={`${id}-action-reason`}>
            {tab === 'conversation' ? 'Print / Save as PDF' : fileActionLabel}
          </button>
          <p id={`${id}-action-reason`}>{tab === 'files' ? selectedFile?.detail ?? 'Select a PDF to see available actions.' : printable.length ?
            `Choose Save as PDF in Chrome. Suggested name ${filenameStem(paper.title)}.pdf` : 'Select a message with visible content to print.'}</p>
        </div>
      </header>

      {toolbarExtra && <div className="workspace-tools">{toolbarExtra}</div>}

      <section className="source-bar" aria-label="Source and scan status">
        <div className="source-info">
          <div className="source-heading">
            <strong>{scan.siteName ?? 'Source tab'}</strong>
            <span className="scan-label" data-state={scan.kind}>{scan.label}</span>
          </div>
          <p role="status">{scan.detail}</p>
        </div>
        <div className="scan-action">
          <button type="button" disabled={!rescan || scan.kind === 'loading'} onClick={rescan}
            aria-describedby={rescan ? undefined : `${id}-scan-reason`}>Rescan</button>
          {!rescan && <span id={`${id}-scan-reason`}>A connected source tab is required.</span>}
        </div>
      </section>

      {activity}

      <div className="workspace-tabs" role="tablist" aria-label="Workspace views">
        {tabs.map(({ id: tabId, label }, index) => (
          <button type="button" role="tab" id={`${id}-${tabId}`} key={tabId} aria-selected={tab === tabId}
            aria-controls={`${id}-${tabId}-panel`} tabIndex={tab === tabId ? 0 : -1}
            onClick={() => setTab(tabId)} onKeyDown={(event) => navigateTabs(event, index)}>{label}</button>
        ))}
      </div>

      <section className="tab-panel" role="tabpanel" id={`${id}-conversation-panel`} aria-labelledby={`${id}-conversation`}
        tabIndex={0} hidden={tab !== 'conversation'}>
        <aside className="selection" aria-labelledby={`${id}-turns-title`}>
          <div className="region-heading">
            <h2 id={`${id}-turns-title`}>Messages</h2>
            <span>{selectedTurns.length} of {turns.length} selected</span>
          </div>
          {turns.length > 0 && <div className="draft-controls">
            <button type="button" onClick={() => edit({ excluded: new Set() })}>All loaded</button>
            <button type="button" onClick={() => edit({ excluded: new Set(turns.filter((turn) => turn.role !== 'Answer').map((turn) => turn.id)) })}>Answers only</button>
            <button type="button" onClick={() => edit({ excluded: new Set(turns.map((turn) => turn.id)) })}>Clear</button>
            <button type="button" disabled={history.length < 2} onClick={() => setHistory((previous) => previous.slice(0, -1))}>Undo</button>
            <button type="button" onClick={() => { anchor.current = undefined; edit(cleanDraft) }}>Reset</button>
            <p>Hold Shift to change a range.</p>
          </div>}
          {turns.length > 0 ? <ul className="item-list">
            {turns.map((turn, index) => (
              <li key={turn.id}>
                <label className="item">
                  <input type="checkbox" checked={!excluded.has(turn.id)} onChange={(event) => setSelected(index, event.currentTarget.checked,
                    event.nativeEvent instanceof MouseEvent && event.nativeEvent.shiftKey)} />
                  <span><span className="item-meta">{turn.role}</span><span className="item-name">{turn.title}</span></span>
                </label>
                <div className="message-edits">
                  {turn.role === 'Answer' && <button type="button" disabled={!!job || !visibleBlocks(turn).blocks.length}
                    onClick={() => setJob({ ...paper, turns: [visibleBlocks(turn)] })}>Export this answer</button>}
                  <details>
                    <summary>Preview blocks</summary>
                    {turn.blocks.map((block, position) => {
                      const key = `${turn.id}:${position}`
                      return <label key={key}><input type="checkbox" checked={!hidden.has(key)} onChange={(event) => {
                        const next = new Set(hidden)
                        if (event.currentTarget.checked) next.delete(key)
                        else next.add(key)
                        edit({ hidden: next })
                      }} /> {blockText(block).replace(/\s+/g, ' ').slice(0, 65) || block.kind}</label>
                    })}
                  </details>
                </div>
              </li>
            ))}
          </ul> : <EmptyState title="No messages" detail={statusDescriptions[scan.kind]} />}
        </aside>

        <section className="preview" aria-labelledby={`${id}-preview-title`}>
          <div className="region-heading"><h2 id={`${id}-preview-title`}>Paper preview</h2>
            {turns.length > 0 && <label className="document-title">Title <input value={draft.title ?? title} maxLength={180}
              onChange={(event) => edit({ title: event.currentTarget.value })} /></label>}
          </div>
          <PrintOptions settings={settings} setSettings={setSettings} />
          {!!turns.length && <div className="draft-controls">
            <button type="button" disabled={!intro} onClick={() => { if (intro) edit({ hidden: new Set([...hidden, `${intro.id}:0`]) }) }}>Trim introductory paragraph</button>
            {addToStudy && <button type="button" disabled={!printable.length} onClick={() => addToStudy(paper)}>Add to collection</button>}
            {printable.length > 0 && <ExportButtons job={paper} />}
          </div>}
          <article className={`paper${settings.dark ? ' paper-dark' : ''}`} style={{ fontSize: `${settings.font}pt` }}>
            {printable.length > 0 ? <PaperContent {...paper} /> : <EmptyState title={turns.length ? 'Select a message to preview' : 'No preview yet'}
              detail={turns.length ? 'Selected messages will appear in conversation order.' : 'The paper preview will display selected conversation messages.'} />}
          </article>
        </section>
      </section>

      <section className="tab-panel" role="tabpanel" id={`${id}-files-panel`} aria-labelledby={`${id}-files`}
        tabIndex={0} hidden={tab !== 'files'}>
        <aside className="selection" aria-labelledby={`${id}-files-title`}>
          <div className="region-heading"><h2 id={`${id}-files-title`}>Files</h2><span>{files.length} found</span></div>
          {!!files.length && <label className="file-filter">Filter <select value={filter} onChange={(event) => setFilter(event.currentTarget.value)}>
            <option value="all">All files</option><option value="Assistant-generated">Generated</option><option value="User-uploaded">Uploaded</option>
            <option value="Unknown">Unknown</option><option value="available">Available downloads</option>
          </select></label>}
          {visibleFiles.length > 0 ? (['Assistant-generated', 'User-uploaded', 'Unknown'] as const).map((origin) => {
            const group = visibleFiles.filter((file) => file.origin === origin)
            if (!group.length) return null
            return <section className="file-group" key={origin}>
              <h3>{origin}</h3>
              <ul className="item-list">{group.map((file) => (
              <li key={file.id}>
                <label className="item">
                  <input type="radio" name={`${id}-files`} value={file.id} checked={selectedFile?.id === file.id} onChange={() => setFileId(file.id)} />
                  <span><span className="item-meta">{file.origin}</span><span className="item-name">{file.filename}</span></span>
                </label>
              </li>
              ))}</ul>
            </section>
          }) : <EmptyState title="No PDF files" detail={files.length ? 'No files match this filter.' : statusDescriptions[scan.kind]} />}
          {files.length > 0 && actOnFile && <BatchDownloads files={files} visible={visibleFiles} run={actOnFile} />}
        </aside>

        <section className="preview" aria-labelledby={`${id}-file-details-title`}>
          <div className="region-heading"><h2 id={`${id}-file-details-title`}>File details</h2></div>
          <article className="paper file-paper">
            {selectedFile ? <>
              <h3>{selectedFile.filename}</h3>
              <dl><dt>Origin</dt><dd>{selectedFile.origin}</dd><dt>Availability</dt><dd>{selectedFile.detail}</dd>
                {selectedFile.snippet && <><dt>Message</dt><dd>{selectedFile.snippet}</dd></>}
                {selectedFile.size && <><dt>Size</dt><dd>{selectedFile.size}</dd></>}
                {selectedFile.evidence?.length ? <><dt>Evidence</dt><dd>{selectedFile.evidence.join(' · ')}</dd></> : null}
              </dl>
              {actOnFile && <button type="button" disabled={activeFiles.has(selectedFile.id)} onClick={() => runFile('locate')}>Locate in chat</button>}
              {fileStatuses[selectedFile.id] && <p role="status">{fileStatuses[selectedFile.id]}</p>}
            </> : <EmptyState title="No file selected" detail="File details will appear here when you select a PDF." />}
          </article>
        </section>
      </section>
    </main>{job && <PrintSheet job={job} onClose={closePrint} />}</>
  )
}
