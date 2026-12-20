import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SiteAdapter } from './adapters/site-adapter'
import { isSourceReply, isSourceRequest } from './source-contract'
import { createSourceRouter } from './source-router'

const adapter: SiteAdapter = {
  provider: 'chatgpt', siteName: 'Fixture', hosts: ['fixture.test'],
  findRoot: (document) => document.querySelector('main'),
  conversationKey: (root) => root.getAttribute('data-conversation') ?? '',
  readTurns: (root) => {
    const element = root.querySelector('article')!
    return { turns: [{ element, role: 'assistant', blocks: [{ kind: 'paragraph', text: element.textContent }] }], warnings: [] }
  },
  listAttachments: (root, [turn]) => turn ? [{
    element: root.querySelector('button')!, turn: turn.element, filename: 'notes.pdf',
    origin: 'generated', action: 'native', evidence: ['Assistant file card'],
  }] : [],
  relocateAttachment: (root, candidate) => root.contains(candidate.element) ? candidate.element : null,
}

function fixture(url = 'https://fixture.test/c/first') {
  const page = document.implementation.createHTMLDocument()
  Object.defineProperty(page, 'URL', { value: url, writable: true })
  page.body.innerHTML = '<main data-conversation="first"><article><button aria-label="Download notes.pdf">notes.pdf</button></article></main>'
  const button = page.querySelector('button')!
  button.scrollIntoView = vi.fn()
  button.focus = vi.fn()
  return { page, button, route: createSourceRouter(page, [adapter]), sessionId: crypto.randomUUID() }
}

function scan(tab: ReturnType<typeof fixture>, type: 'source:scan' | 'source:rescan' = 'source:scan') {
  const reply = tab.route({ type, sessionId: tab.sessionId })
  expect(isSourceReply(reply)).toBe(true)
  if (reply.type !== 'capture') throw new Error('Expected a capture')
  const file = reply.capture.attachments[0]!
  return { type: 'source:locate' as const, sessionId: tab.sessionId, captureId: reply.capture.id, attachmentId: file.id }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('keeps same-name file controls in separate source documents', () => {
  const first = fixture()
  const second = fixture()
  const one = scan(first)
  const two = scan(second)
  expect(first.route(two)).toEqual({ type: 'error', code: 'stale-capture' })
  expect(second.route({ ...two, attachmentId: one.attachmentId })).toEqual({ type: 'error', code: 'missing-file' })
  expect(first.route(one)).toEqual({ type: 'file-action', status: 'located' })
  expect(first.button.focus).toHaveBeenCalledOnce()
  expect(second.button.focus).not.toHaveBeenCalled()
})

it('invalidates old actions after rescan, same-document conversation changes and expiry', () => {
  const tab = fixture()
  const stale = { type: 'error', code: 'stale-capture' }
  const original = scan(tab)
  const rescanned = scan(tab, 'source:rescan')
  expect(tab.route(original)).toEqual(stale)
  tab.page.querySelector('main')!.setAttribute('data-conversation', 'second')
  expect(tab.route(rescanned)).toEqual(stale)
  const current = scan(tab)
  vi.advanceTimersByTime(60 * 60 * 1000)
  expect(tab.route(current)).toEqual(stale)
  const closing = scan(tab)
  tab.route.release(tab.sessionId)
  expect(tab.route(closing)).toEqual(stale)
})

it('rejects lookalike domains, unexpected messages and arbitrary download URLs', () => {
  const tab = fixture('https://fixture.test.example/c/first')
  expect(tab.route({ type: 'source:scan', sessionId: tab.sessionId })).toEqual({ type: 'error', code: 'unsupported' })
  expect(isSourceRequest({ type: 'source:other', sessionId: tab.sessionId })).toBe(false)
  const first = fixture()
  const action = scan(first)
  expect(isSourceRequest({ ...action, type: 'source:download', url: 'https://example.test/notes.pdf' })).toBe(false)
  expect(isSourceReply({ type: 'error', code: 'toString' })).toBe(false)
})

it('hands a native download off to the user and rejects a removed control', () => {
  const tab = fixture()
  const request = { ...scan(tab), type: 'source:download' as const }
  const click = vi.spyOn(tab.button, 'click')
  expect(tab.route(request)).toEqual({ type: 'file-action', status: 'handoff' })
  expect(click).not.toHaveBeenCalled()
  tab.button.remove()
  expect(tab.route(request)).toEqual({ type: 'error', code: 'missing-file' })
})

it('offers only explicitly selected text on unknown hosts and preserves selection whitespace', () => {
  const tab = fixture('https://fixture.test.example/notes')
  const selection = vi.spyOn(tab.page, 'getSelection')
  const selected = ' Only  the chosen\n text. '
  selection.mockReturnValue({ toString: () => selected } as Selection)
  expect(tab.route({ type: 'source:scan', sessionId: tab.sessionId })).toEqual({ type: 'error', code: 'unsupported' })
  expect(selection).not.toHaveBeenCalled()
  const request = { type: 'source:selection', sessionId: tab.sessionId } as const
  const reply = tab.route(request)
  if (reply.type !== 'capture') throw new Error('Expected an explicit selection capture')
  expect(reply.capture.messages[0]).toMatchObject({ role: 'unknown', blocks: [{ kind: 'paragraph', text: selected, preserveWhitespace: true }] })
  expect(reply.capture.attachments).toEqual([])
  selection.mockReturnValue(null)
  expect(tab.route(request)).toEqual({ type: 'error', code: 'no-selection' })
})
