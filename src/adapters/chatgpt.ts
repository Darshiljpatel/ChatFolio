import { isDisplayed } from './dom'
import { readBlocks } from './read-blocks'
import { chatgptFileCards, fileVisible, findPdfAttachments } from './pdf-files'
import type { DisplayedTurn, SiteAdapter } from './site-adapter'
import type { Role, Warning } from '../source-contract'
import { blockText } from '../blocks'

const selectors = {
  thread: '[data-thread-find-target="conversation"]',
  root: 'main, [role="main"]',
  turn: '[data-turn-key], [data-testid^="conversation-turn-"]',
  author: '[data-message-author-role], [data-conversation-role], [data-user-message-bubble], [data-chatgpt-search-unit-key$=":user"], [data-chatgpt-search-unit-key$=":assistant"], [data-content-search-unit-key$=":user"], [data-content-search-unit-key$=":assistant"]',
  content: '[data-message-content], [data-user-message-bubble], [data-markdown-text-style="assistant-message"], .markdown',
  writing: '[data-testid="writing-block"] [contenteditable="true"], [data-testid="writing-block"] [role="textbox"], [data-testid*="writing" i] [contenteditable="true"], [data-testid*="canvas" i] [contenteditable="true"], [data-testid*="writing" i] textarea, [data-testid*="canvas" i] textarea, [data-testid="writing-block"] .ProseMirror, [data-testid="writing-block"] .cm-content',
  writingPanel: '[data-testid*="canvas" i] .ProseMirror, [aria-label*="canvas" i] .ProseMirror, aside .ProseMirror, [data-testid*="writing" i] .ProseMirror, [role="dialog"] .ProseMirror, [role="region"] .ProseMirror',
  streaming: '[data-testid="stop-button"], [data-test-id="stop-button"], [aria-label="Stop generating"]',
}
const speakerOnly = /^(?:you|chatgpt|assistant)\s+said\s*:?$/i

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
  const wrappedCandidates = wrappers.flatMap((wrapper) => {
    if (!isDisplayed(wrapper)) return []
    if (wrapper.matches(selectors.author)) return [wrapper]
    const authors = outerMatches(wrapper, selectors.author)
    return authors.length ? authors : wrapper.querySelector(`${selectors.content}, ${chatgptFileCards}`) ? [wrapper] : []
  })
  const looseAuthors = wrappers.length
    ? outerMatches(root, selectors.author).filter((author) => !wrappers.some((wrapper) => wrapper.contains(author)))
    : outerMatches(root, selectors.author)
  const candidates = [...new Set([...wrappedCandidates, ...looseAuthors])].sort((a, b) =>
    a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)

  const turns: DisplayedTurn[] = []
  const images = includeImages ? { count: 0, bytes: 0 } : undefined
  for (const element of new Set(candidates)) {
    if (!isDisplayed(element)) continue
    const role = roleOf(element)
    const regions = outerMatches(element, selectors.content).filter(isDisplayed)
    const writing = role === 'assistant' ? [...element.querySelectorAll(selectors.writing)].filter((editor) =>
      !editor.closest('form, [hidden], [inert], [aria-hidden="true"], [role="toolbar"]') &&
      editor.parentElement && isDisplayed(editor.parentElement) &&
      !regions.some((region) => region.contains(editor))) : []
    const hasExtraMedia = Boolean(includeImages && regions.length &&
      element.querySelectorAll('img, picture').length > regions.reduce((sum, region) => sum + region.querySelectorAll('img, picture').length, 0))
    const hasExtraEditor = Boolean(role === 'assistant' && regions.length &&
      element.querySelectorAll('.ProseMirror, .cm-content, [contenteditable="true"], textarea, iframe').length >
      regions.reduce((sum, region) => sum + region.querySelectorAll('.ProseMirror, .cm-content, [contenteditable="true"], textarea, iframe').length, 0))
    const sources = [...new Set([...regions, ...writing])].sort((a, b) =>
      a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
    let blocks = (hasExtraMedia || hasExtraEditor) ? readBlocks(element, images) :
      sources.length ? sources.flatMap((content) => writing.includes(content)
        ? [{ kind: 'quote' as const, title: 'Writing', children: readBlocks(content, images, 0, true) }]
        : readBlocks(content, images))
      : readBlocks(element, images)
    if (!blocks.length && sources.length) blocks = readBlocks(element, images)
    const meaningful = blocks.filter((block) => !speakerOnly.test(blockText(block).trim()))
    const wrapper = element.closest(selectors.turn) ?? element
    if (meaningful.length || wrapper.querySelector(chatgptFileCards)) turns.push({ element, role, blocks: meaningful })
  }

  // Include a visibly open Canvas / Writing side panel outside the thread if present.
  const panel = root.ownerDocument.querySelector(selectors.writingPanel)
  if (panel && !panel.closest('form') && !root.contains(panel)) {
    const panelBlocks = readBlocks(panel, images, 0, true)
    const target = [...turns].reverse().find((turn) => turn.role === 'assistant')
    if (panelBlocks.length && target) {
      const existing = target.blocks.map(blockText).join('\n')
      const preview = panelBlocks.map(blockText).join('\n').trim()
      if (preview && !existing.includes(preview.slice(0, 80))) {
        target.blocks.push({ kind: 'quote', title: 'Writing', children: panelBlocks })
      }
    }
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
  findRoot: (document) => {
    const candidates = [...new Set([...document.querySelectorAll(selectors.root), ...document.querySelectorAll(selectors.thread)])]
      .filter((element) => isDisplayed(element) && element.querySelector(`${selectors.turn}, ${selectors.author}`))
    let best: Element | null = null
    let bestCount = 0
    for (const candidate of candidates) {
      const count = candidate.querySelectorAll(`${selectors.turn}, ${selectors.author}`).length
      if (count > bestCount) {
        best = candidate
        bestCount = count
      }
    }
    return best
  },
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
