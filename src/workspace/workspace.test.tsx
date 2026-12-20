import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Workspace } from './workspace'
import SampleWorkspace from './sample-workspace'

const sessionId = 'b0fb26a7-3854-4d30-a3b0-63f4622eae4e'
const sendMessage = vi.fn()
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('chrome', { runtime: { sendMessage } })
  sendMessage.mockReset()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
  vi.unstubAllGlobals()
})

async function render(id = sessionId) {
  await act(async () => { root.render(<Workspace sessionId={id} />) })
  return container.querySelector('[role="status"]')?.textContent
}

describe('workspace connection', () => {
  it('sends only its session ID and shows a successful connection', async () => {
    sendMessage.mockResolvedValueOnce({ status: 'ready', siteName: 'example.com' })
      .mockResolvedValueOnce({ type: 'error', code: 'unsupported' })
    expect(await render()).toContain('does not have a conversation adapter yet')
    expect(sendMessage).toHaveBeenNthCalledWith(1, { type: 'workspace:connect', sessionId })
    expect(sendMessage).toHaveBeenNthCalledWith(2, { type: 'source:scan', sessionId })
    expect(container.textContent).toContain('example.com')
    expect(container.textContent).toContain('Unsupported site')
    expect(container.textContent).not.toMatch(/notes\.pdf|DBMS|syllabus\.pdf/)
  })

  it.each([
    ['blocked-page', 'Open a regular HTTPS page'],
    ['missing-tab', 'The source tab is no longer available'],
    ['injection-failed', 'Chrome could not access this page'],
    ['source-changed', 'The original page is no longer accessible'],
    ['expired-session', 'This workspace session has expired'],
  ])('shows a recovery message for %s', async (status, text) => {
    sendMessage.mockResolvedValue({ status })
    expect(await render()).toContain(text)
  })

  it('does not send malformed session IDs', async () => {
    expect(await render('not-a-session')).toContain('Open AI2PDF from the toolbar')
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('shows a connection error for an invalid worker response', async () => {
    sendMessage.mockResolvedValue({ status: 'toString' })
    expect(await render()).toContain('The workspace could not connect')
  })

  it('shows a connection error when the worker cannot be reached', async () => {
    sendMessage.mockRejectedValue(new Error('Worker disconnected'))
    expect(await render()).toContain('The workspace could not connect')
  })
})

async function renderSample() {
  await act(async () => { root.render(<SampleWorkspace backHref="/workspace.html" />) })
}

async function pressKey(element: HTMLElement, key: string) {
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

describe('sample workspace', () => {
  it('moves focus and switches panels with the tab arrow keys', async () => {
    await renderSample()
    const [conversation, files] = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    expect(conversation).toBeDefined()
    expect(files).toBeDefined()
    if (!conversation || !files) throw new Error('Expected both workspace tabs')
    conversation.focus()
    await pressKey(conversation, 'ArrowRight')
    expect(document.activeElement).toBe(files)
    expect(files.getAttribute('aria-selected')).toBe('true')
    expect(container.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toContain('notes.pdf')
    await pressKey(files, 'Home')
    expect(document.activeElement).toBe(conversation)
    expect(conversation.getAttribute('aria-selected')).toBe('true')
  })

  it('uses native checkbox activation to update selected messages and the paper', async () => {
    await renderSample()
    const question = container.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (!question) throw new Error('Expected a question checkbox')
    question.focus()
    await act(async () => { question.click() })
    expect(document.activeElement).toBe(question)
    expect(question.checked).toBe(false)
    expect(container.querySelector('.selection')?.textContent).toContain('1 of 2 selected')
    const paper = container.querySelector('.paper')
    expect(paper?.textContent).not.toContain('How do DBMS transactions work?')
    expect(paper?.querySelector('caption')?.textContent).toBe('Transaction ledger')
    expect(paper?.querySelector('code')?.textContent).toContain('const int amount = 75;')
  })

  it.each([
    ['empty', 'No items'], ['loading', 'Scanning'], ['partial', 'Partial results'],
    ['unsupported', 'Unsupported page'], ['permission-lost', 'Access lost'], ['error', 'Scan failed'],
  ])('shows the %s scenario and retains focus on the scenario control', async (scenario, status) => {
    await renderSample()
    const select = container.querySelector('select')
    if (!select) throw new Error('Expected a scenario selector')
    select.focus()
    await act(async () => {
      select.value = scenario
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(document.activeElement).toBe(select)
    expect(container.querySelector('.scan-label')?.textContent).toBe(status)
    expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(scenario === 'partial' ? true : undefined)
  })
})
