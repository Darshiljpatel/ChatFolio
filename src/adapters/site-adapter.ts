import type { Attachment, Provider, Role, Warning } from '../source-contract'
import type { Block } from '../blocks'

export type DisplayedTurn = { element: Element; role: Role; blocks: Block[] }
export type AttachmentCandidate = Omit<Attachment, 'id' | 'messageId'> & { element: HTMLElement; turn: Element }

export interface SiteAdapter {
  provider: Provider
  siteName: string
  hosts: readonly string[]
  findRoot(document: Document): Element | null
  conversationKey(root: Element, url: URL): string
  readTurns(root: Element, includeImages?: boolean): { turns: DisplayedTurn[]; warnings: Warning[] }
  listAttachments(root: Element, turns: DisplayedTurn[]): AttachmentCandidate[]
  relocateAttachment(root: Element, candidate: AttachmentCandidate): HTMLElement | null
}

export function matchAdapter(adapters: readonly SiteAdapter[], url: URL): SiteAdapter | undefined {
  if (url.protocol === 'https:' && !url.port && !url.username && !url.password) {
    return adapters.find((adapter) => adapter.hosts.includes(url.hostname))
  }
}
