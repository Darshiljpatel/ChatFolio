import { isDisplayed } from './dom'
import { readBlocks } from './read-blocks'
import { chatgptFileCards, fileVisible, findPdfAttachments } from './pdf-files'
import type { DisplayedTurn, SiteAdapter } from './site-adapter'
import type { Role, Warning } from '../source-contract'

const selectors = {
  thread: '[data-thread-find-target="conversation"]',
  root: 'main, [role="main"]',
  turn: '[data-turn-key], [data-testid^="conversation-turn-"]',
  author: '[data-message-author-role], [data-conversation-role], [data-user-message-bubble], [data-chatgpt-search-unit-key$=":user"], [data-chatgpt-search-unit-key$=":assistant"], [data-content-search-unit-key$=":user"], [data-content-search-unit-key$=":assistant"]',
  content: '[data-message-content], [data-user-message-bubble], [data-markdown-text-style="assistant-message"], .markdown',
  streaming: '[data-testid="stop-button"], [data-test-id="stop-button"], [aria-label="Stop generating"]',
}

function roleOf(element: Element): Role {
  const role = element.getAttribute('data-message-author-role') ?? element.getAttribute('data-conversation-role') ?? element.getAttribute('data-turn') ??
    (element.hasAttribute('data-user-message-bubble') ? 'user' :
      (element.getAttribute('data-chatgpt-search-unit-key') ?? element.getAttribute('data-content-search-unit-key'))?.split(':').at(-1))
  return role === 'user' || role === 'assistant' ? role : 'unknown'
}

function outerMatches(root: Element, selector: string): Element[] {
  return [...root.querySelectorAll(selector)].filter((element) => {
    const parent = element.parentElement?.closest(selector)
    return !(parent && root.contains(parent))
  })
}

function readTurns(root: Element, includeImages?: boolean): { turns: DisplayedTurn[]; warnings: Warning[] } {
  const wrappers = outerMatches(root, selectors.turn)
  const candidates = wrappers.length ? wrappers.flatMap((wrapper) => {
    if (!isDisplayed(wrapper)) return []
    if (wrapper.matches(selectors.author)) return [wrapper]
    const authors = outerMatches(wrapper, selectors.author)
    return authors.length ? authors : wrapper.querySelector(`${selectors.content}, ${chatgptFileCards}`) ? [wrapper] : []
  }) : outerMatches(root, selectors.author)

  const turns: DisplayedTurn[] = []
  const images = includeImages ? { count: 0, bytes: 0 } : undefined
  for (const element of new Set(candidates)) {
    if (!isDisplayed(element)) continue
    const content = element.querySelector(selectors.content) ?? element
    const blocks = isDisplayed(content) ? readBlocks(content, images) : []
    const wrapper = element.closest(selectors.turn) ?? element
    if (blocks.length || wrapper.querySelector(chatgptFileCards)) turns.push({ element, role: roleOf(element), blocks })
  }

  const warnings: Warning[] = []
  if (turns.length) warnings.push({ code: 'partial', message: 'Only currently rendered turns are included. Load older messages in ChatGPT, then rescan.' })
  const main = root.closest(selectors.root) ?? root
  if ([...main.querySelectorAll(selectors.streaming)].some((control) => isDisplayed(control.parentElement?.closest('form')?.parentElement ?? control.parentElement ?? control) &&
    !control.matches('[hidden], [aria-hidden="true"]'))) {
    warnings.push({ code: 'streaming', message: 'The current answer may still be streaming. Rescan after it finishes.' })
  }
  if (turns.some(({ role }) => role === 'unknown')) warnings.push({ code: 'unknown-role', message: 'Some turns have an unknown role.' })
  return { turns, warnings }
}

export const chatgpt: SiteAdapter = {
  provider: 'chatgpt', siteName: 'ChatGPT', hosts: ['chatgpt.com'],
  findRoot: (document) => [...document.querySelectorAll(selectors.thread), ...document.querySelectorAll(selectors.root)].find((root) =>
    isDisplayed(root) && root.querySelector(`${selectors.turn}, ${selectors.author}`)) ?? null,
  conversationKey: (_root, url) => url.pathname,
  readTurns,
  listAttachments: (root, turns) => findPdfAttachments(root, turns, selectors.turn, chatgptFileCards),
  relocateAttachment: (root, candidate) => {
    const current = findPdfAttachments(root, readTurns(root).turns, selectors.turn, chatgptFileCards).find((item) =>
      item.element === candidate.element && item.turn === candidate.turn && item.filename === candidate.filename &&
      item.origin === candidate.origin && item.action === candidate.action)
    return current && fileVisible(current.element) ? current.element : null
  },
}
