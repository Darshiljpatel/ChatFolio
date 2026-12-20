import type { AttachmentCandidate, DisplayedTurn } from './site-adapter'
import { directDownloadUrl } from '../direct-download'

export const chatgptFileCards = '[data-file-name], [data-filename], [data-attachment-name], [data-testid*="file-card"], [data-testid*="file-attachment"], [data-testid*="file-pill"]'
const hidden = '[hidden], [inert], [aria-hidden="true"], nav, form, [role="toolbar"]'
const controls = 'a[href], button, [role="button"]'
const names = ['data-file-name', 'data-filename', 'data-attachment-name', 'download', 'aria-label', 'title']

export function fileVisible(element: Element): boolean {
  if (element.closest(hidden)) return false
  const view = element.ownerDocument.defaultView
  for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
    const style = view?.getComputedStyle(ancestor)
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false
  }
  return true
}

function pdfName(value: string | null | undefined): string | undefined {
  if (!value) return
  const raw = value.trim().replace(/^(?:download|open|preview|file)\s*[:–-]?\s+/i, '')
  return /^[^<>/\\\r\n]{1,230}\.pdf$/i.test(raw) ? raw : undefined
}

function filename(element: Element): string | undefined {
  for (const key of names) {
    const name = pdfName(element.getAttribute(key))
    if (name) return name
  }
  return pdfName(element.textContent) ?? pdfName(element.querySelector('h3, [data-testid="file-name"], [data-test-id="file-name"]')?.textContent)
}

export function isDownloadControl(element: HTMLElement): boolean {
  if (element.matches('[disabled], [aria-disabled="true"]')) return false
  return element.hasAttribute('download') || /^download\b/i.test(element.getAttribute('aria-label') ?? element.getAttribute('title') ?? element.textContent?.trim() ?? '')
}

export function isPreviewControl(element: HTMLElement): boolean {
  if (element.matches('[disabled], [aria-disabled="true"]')) return false
  const label = element.getAttribute('aria-label') ?? element.getAttribute('title') ?? element.textContent?.trim() ?? ''
  return /^(?:open\s+)?preview\b/i.test(label) || element.matches('[data-testid*="file-preview"]')
}

export function findPdfAttachments(root: Element, turns: DisplayedTurn[], turnSelector: string, cardSelector: string): AttachmentCandidate[] {
  const results: AttachmentCandidate[] = []
  const seen = new Set<Element>()
  for (const turn of turns) {
    const container = turn.element.closest(turnSelector) ?? turn.element
    if (!root.contains(container)) continue
    const cards = [...container.querySelectorAll<HTMLElement>(`${cardSelector}, a[download]`)]
    for (const card of cards) {
      if (!fileVisible(card)) continue
      const owner = turns.find((item) => item.element.contains(card))
      if (owner && owner !== turn) continue
      const descendants = [...card.querySelectorAll<HTMLElement>(controls)].filter(fileVisible)
      const surface = card.matches(controls) ? [card, ...descendants] : descendants
      const download = surface.find(isDownloadControl)
      const preview = turn.role === 'user' ? surface.find(isPreviewControl) : undefined
      const mime = card.getAttribute('data-mime-type') ?? card.getAttribute('type') ?? download?.getAttribute('type')
      const explicitName = card.getAttribute('data-file-name') ?? card.getAttribute('data-filename') ?? card.getAttribute('data-attachment-name')
      const namedPdf = filename(card) ?? surface.map(filename).find(Boolean)
      const name = namedPdf ?? (mime === 'application/pdf' ? explicitName?.trim().slice(0, 240) || 'PDF attachment' : undefined)
      if (!name) continue
      const identity = download ?? preview ?? card
      if (seen.has(identity)) continue
      seen.add(identity)
      const explicitCard = card.matches(cardSelector)
      const origin = explicitCard && turn.role === 'assistant' ? 'generated' : explicitCard && turn.role === 'user' ? 'uploaded' : 'unknown'
      const sizeValue = card.getAttribute('data-file-size') ?? ''
      const size = /^\d+(?:[.,]\d+)?\s*(?:B|KB|MB|GB)$/i.test(sizeValue) ? sizeValue : undefined
      const evidence = [explicitCard ? 'Visible file card' : 'Visible download link']
      if (namedPdf) evidence.push('PDF filename')
      if (mime === 'application/pdf') evidence.push('PDF MIME hint')
      if (download) evidence.push('Explicit download control')
      else if (preview) evidence.push('Explicit preview control')
      const direct = origin !== 'unknown' && download instanceof HTMLAnchorElement && download.hasAttribute('download') &&
        directDownloadUrl(new URL(root.ownerDocument.URL).hostname, download.href)
      results.push({ element: identity, turn: turn.element, filename: name, size, origin,
        action: direct ? 'direct' : download ? 'native' : preview ? 'preview' : 'unavailable', evidence })
    }
  }
  return results
}
