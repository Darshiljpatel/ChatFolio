import { useEffect, useRef } from 'react'
import { PreviewBlock } from './preview-block'
import type { PreviewTurn } from './workspace-view'

const margins = { Narrow: '12mm', Standard: '18mm', Wide: '25mm' }

export type PrintSettings = {
  size: 'A4' | 'Letter'; margin: keyof typeof margins; font: number;
  dark: boolean; roles: boolean; date: boolean; title: boolean;
}

export const defaultPrintSettings: PrintSettings = { size: 'A4', margin: 'Standard', font: 12, dark: false, roles: true, date: false, title: true }

export type PrintJob = { turns: PreviewTurn[]; title: string; settings: PrintSettings; date: string;
  sections?: { id: string; title: string; turns: PreviewTurn[] }[] }

export function filenameStem(title: string): string {
  const clean = title.replace(/[<>:"/\\|?*]/g, '-').split('').filter((character) => character.charCodeAt(0) >= 32).join('')
    .trim().slice(0, 110).replace(/[. ]+$/g, '').replace(/\.pdf$/i, '')
  if (!clean || /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(clean)) return 'AI2PDF-conversation'
  return clean
}

export function PrintOptions({ settings, setSettings }: { settings: PrintSettings; setSettings: (settings: PrintSettings) => void }) {
  return <details className="print-options">
    <summary>Print settings</summary>
    <div>
      <label>Paper <select value={settings.size} onChange={(event) => setSettings({ ...settings, size: event.currentTarget.value === 'Letter' ? 'Letter' : 'A4' })}>
        <option>A4</option><option>Letter</option>
      </select></label>
      <label>Margins <select value={settings.margin} onChange={(event) => setSettings({ ...settings, margin: event.currentTarget.value as keyof typeof margins })}>
        {Object.keys(margins).map((margin) => <option key={margin}>{margin}</option>)}
      </select></label>
      <label>Text size <select value={settings.font} onChange={(event) => setSettings({ ...settings, font: Number(event.currentTarget.value) })}>
        {[10, 11, 12, 14, 16].map((size) => <option key={size} value={size}>{size} pt</option>)}
      </select></label>
      {(['dark', 'roles', 'date', 'title'] as const).map((key) => (
        <label key={key}><input type="checkbox" checked={settings[key]} onChange={(event) => setSettings({ ...settings, [key]: event.currentTarget.checked })} />
          {{ dark: 'Dark preview', roles: 'Role labels', date: 'Date', title: 'Title' }[key]}
        </label>
      ))}
    </div>
  </details>
}

export function PaperContent({ turns, title, settings, date, sections }: PrintJob) {
  const content = (items: PreviewTurn[]) => items.map((turn) => (
    <section className={`paper-turn ${turn.role === 'Question' ? 'turn-question' : turn.role === 'Answer' ? 'turn-answer' : ''}`} key={turn.id}>
      {settings.roles && <h4 className="turn-role">{turn.role}</h4>}
      {turn.blocks.map((block, index) => <PreviewBlock block={block} key={index} />)}
    </section>
  ))
  return <>
    {settings.title && <h3 className="paper-title">{title}</h3>}
    {settings.date && <p className="paper-date">{date}</p>}
    {sections ? <>
      <nav aria-label="Contents"><h4 className="paper-heading paper-h3">Contents</h4><ol>{sections.map((section) => (
        <li key={section.id}><a href={`#study-${section.id}`}>{section.title}</a></li>
      ))}</ol></nav>
      {sections.map((section) => <section className="study-section" key={section.id}>
        <h4 className="paper-heading paper-h2" id={`study-${section.id}`}>{section.title}</h4>{content(section.turns)}
      </section>)}
    </> : content(turns)}
  </>
}

function waitForImage(image: HTMLImageElement): Promise<void> {
  if (image.complete) return image.decode().catch(() => undefined)
  return new Promise((resolve) => {
    const done = () => {
      image.removeEventListener('load', done)
      image.removeEventListener('error', done)
      resolve()
    }
    image.addEventListener('load', done, { once: true })
    image.addEventListener('error', done, { once: true })
  })
}

export function PrintSheet({ job, onClose }: { job: PrintJob; onClose: () => void }) {
  const sheet = useRef<HTMLElement>(null)
  useEffect(() => {
    let current = true
    const originalTitle = document.title
    async function print() {
      const images = [...(sheet.current?.querySelectorAll('img') ?? [])]
      const mediaReady = Promise.allSettled([document.fonts?.ready, ...images.map(waitForImage)])
      await Promise.race([mediaReady, new Promise((resolve) => setTimeout(resolve, 6000))])
      if (!current) return
      document.title = filenameStem(job.title)
      window.print()
    }
    window.addEventListener('afterprint', onClose, { once: true })
    void print().catch(onClose)
    return () => {
      current = false
      document.title = originalTitle
      window.removeEventListener('afterprint', onClose)
    }
  }, [job, onClose])

  return <article ref={sheet} className="paper print-sheet" style={{ fontSize: `${job.settings.font}pt` }}>
    <style>{`@page { size: ${job.settings.size}; margin: ${margins[job.settings.margin]}; @top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } @bottom-left { content: ""; } @bottom-right { content: ""; } @bottom-center { content: counter(page); font-size: 9pt; color: #5c695e; } }`}</style>
    <PaperContent {...job} />
  </article>
}
