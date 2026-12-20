import { useId, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

const tabs = [
  { id: 'conversation', label: 'Conversation' },
  { id: 'files', label: 'PDF files' },
] as const

type TabId = (typeof tabs)[number]['id']
type Block =
  | { kind: 'paragraph' | 'equation' | 'code'; text: string }
  | { kind: 'table'; caption: string; columns: string[]; rows: string[][] }

export type PreviewTurn = { id: string; role: 'Question' | 'Answer' | 'Unknown'; title: string; blocks: Block[] }
export type PreviewFile = { id: string; filename: string; origin: 'Assistant-generated' | 'User-uploaded'; detail: string }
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

function PreviewBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'paragraph': return <p>{block.text}</p>
    case 'equation': return <p className="equation">{block.text}</p>
    case 'code': return <pre><code>{block.text}</code></pre>
    case 'table': return (
      <div className="table-scroll" tabIndex={0} role="region" aria-label={block.caption}>
        <table>
          <caption>{block.caption}</caption>
          <thead><tr>{block.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>{block.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
    )
  }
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
}

export function WorkspaceView({ scan, turns = [], files = [], title = 'Conversation', toolbarExtra, rescan, activity }: WorkspaceViewProps) {
  const id = useId()
  const [tab, setTab] = useState<TabId>('conversation')
  const [excluded, setExcluded] = useState(() => new Set<string>())
  const [fileId, setFileId] = useState<string>()
  const selectedTurns = turns.filter((turn) => !excluded.has(turn.id))
  const selectedFile = files.find((file) => file.id === fileId) ?? files[0]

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

  function setSelected(turnId: string, included: boolean) {
    setExcluded((current) => {
      const next = new Set(current)
      if (included) next.delete(turnId)
      else next.add(turnId)
      return next
    })
  }

  return (
    <main className="workspace">
      <header className="workspace-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <h1>AI2PDF</h1>
        </div>
        <div className="primary-action">
          <button className="primary-button" type="button" disabled aria-describedby={`${id}-action-reason`}>
            {tab === 'conversation' ? 'Print / Save as PDF' : 'Download original'}
          </button>
          <p id={`${id}-action-reason`}>{tab === 'conversation' ? 'PDF export is coming in a later step.' : 'PDF downloads are coming in a later step.'}</p>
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
          {turns.length > 0 ? <ul className="item-list">
            {turns.map((turn) => (
              <li key={turn.id}>
                <label className="item">
                  <input type="checkbox" checked={!excluded.has(turn.id)} onChange={(event) => setSelected(turn.id, event.currentTarget.checked)} />
                  <span><span className="item-meta">{turn.role}</span><span className="item-name">{turn.title}</span></span>
                </label>
              </li>
            ))}
          </ul> : <EmptyState title="No messages" detail={statusDescriptions[scan.kind]} />}
        </aside>

        <section className="preview" aria-labelledby={`${id}-preview-title`}>
          <div className="region-heading"><h2 id={`${id}-preview-title`}>Paper preview</h2></div>
          <article className="paper">
            {selectedTurns.length > 0 ? <>
              <h3>{title}</h3>
              {selectedTurns.map((turn) => (
                <section className="paper-turn" key={turn.id}>
                  <h4>{turn.role}</h4>
                  {turn.blocks.map((block, index) => <PreviewBlock block={block} key={index} />)}
                </section>
              ))}
            </> : <EmptyState title={turns.length ? 'Select a message to preview' : 'No preview yet'}
              detail={turns.length ? 'Selected messages will appear in conversation order.' : 'The paper preview will display selected conversation messages.'} />}
          </article>
        </section>
      </section>

      <section className="tab-panel" role="tabpanel" id={`${id}-files-panel`} aria-labelledby={`${id}-files`}
        tabIndex={0} hidden={tab !== 'files'}>
        <aside className="selection" aria-labelledby={`${id}-files-title`}>
          <div className="region-heading"><h2 id={`${id}-files-title`}>Files</h2><span>{files.length} found</span></div>
          {files.length > 0 ? <ul className="item-list">
            {files.map((file) => (
              <li key={file.id}>
                <label className="item">
                  <input type="radio" name={`${id}-files`} value={file.id} checked={selectedFile?.id === file.id} onChange={() => setFileId(file.id)} />
                  <span><span className="item-meta">{file.origin}</span><span className="item-name">{file.filename}</span></span>
                </label>
              </li>
            ))}
          </ul> : <EmptyState title="No PDF files" detail={statusDescriptions[scan.kind]} />}
        </aside>

        <section className="preview" aria-labelledby={`${id}-file-details-title`}>
          <div className="region-heading"><h2 id={`${id}-file-details-title`}>File details</h2></div>
          <article className="paper file-paper">
            {selectedFile ? <>
              <h3>{selectedFile.filename}</h3>
              <dl><dt>Origin</dt><dd>{selectedFile.origin}</dd><dt>Availability</dt><dd>{selectedFile.detail}</dd></dl>
            </> : <EmptyState title="No file selected" detail="File details will appear here when you select a PDF." />}
          </article>
        </section>
      </section>
    </main>
  )
}
