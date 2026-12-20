import { isDisplayed } from './dom'
import { findPdfAttachments } from './pdf-files'
import { readBlocks } from './read-blocks'
import type { DisplayedTurn, SiteAdapter } from './site-adapter'

type SemanticConfig = Pick<SiteAdapter, 'provider' | 'siteName' | 'hosts'> & {
  root: string; user: string; assistant: string; content?: string; files?: string; fileTurn?: string; experimental?: boolean
}

export function semanticAdapter(config: SemanticConfig): SiteAdapter {
  const turnSelector = `${config.user}, ${config.assistant}`
  const cards = config.files
  const roleOf = (element: Element) => element.matches(config.user) ? 'user' as const : 'assistant' as const
  const listAttachments: SiteAdapter['listAttachments'] = (root, turns) => cards ?
    findPdfAttachments(root, turns, config.fileTurn ?? turnSelector, cards) : []

  return {
    provider: config.provider, siteName: config.siteName, hosts: config.hosts,
    findRoot: (document) => [...document.querySelectorAll(config.root)].find((element) =>
      isDisplayed(element) && element.querySelector(turnSelector)) ?? null,
    conversationKey: (root, url) => `${url.pathname}:${root.getAttribute('data-conversation-id') ?? ''}`,
    readTurns(root, includeImages) {
      const turns: DisplayedTurn[] = []
      const images = includeImages ? { count: 0, bytes: 0 } : undefined
      for (const element of root.querySelectorAll(turnSelector)) {
        const parentTurn = element.parentElement?.closest(turnSelector)
        if ((parentTurn && root.contains(parentTurn)) || !isDisplayed(element)) continue
        const content = (config.content && element.querySelector(config.content)) || element
        if (!isDisplayed(content)) continue
        const blocks = readBlocks(content, images)
        if (blocks.length || (cards && (element.closest(config.fileTurn ?? turnSelector) ?? element).querySelector(cards))) {
          turns.push({ element, role: roleOf(element), blocks })
        }
      }
      const qualifier = config.experimental ? 'Experimental adapter. ' : ''
      return { turns, warnings: turns.length > 0 ? [{ code: 'partial', message: `${qualifier}Only displayed conversation content is included. Separate artifacts may be absent.` }] : [] }
    },
    listAttachments,
    relocateAttachment(root, candidate) {
      if (!root.contains(candidate.turn) || !isDisplayed(candidate.turn)) return null
      return listAttachments(root, [{ element: candidate.turn, role: roleOf(candidate.turn), blocks: [] }]).find((current) =>
        current.element === candidate.element && current.filename === candidate.filename && current.origin === candidate.origin &&
        current.action === candidate.action)?.element ?? null
    },
  }
}
