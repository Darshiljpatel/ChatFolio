import { expect, it, vi } from 'vitest'
import { gemini } from './gemini'
import { claude } from './claude'
import { perplexity } from './perplexity'
import { copilot } from './copilot'
import { deepseek } from './deepseek'
import { grok } from './grok'
import type { SiteAdapter } from './site-adapter'
import { createSourceRouter } from '../source-router'
import { blockText } from '../blocks'

export function testProvider(adapter: SiteAdapter, markup: string, labels: string[]) {
  const page = document.implementation.createHTMLDocument()
  Object.defineProperty(page, 'URL', { value: `https://${adapter.hosts[0]}/conversation/fixture` })
  page.body.innerHTML = markup
  const controls = [...page.querySelectorAll('button')]
  for (const control of controls) control.scrollIntoView = vi.fn()
  const route = createSourceRouter(page, [adapter])
  const sessionId = crypto.randomUUID()
  const reply = route({ type: 'source:scan', sessionId })
  if (reply.type !== 'capture') throw new Error(`Expected a ${adapter.siteName} capture`)
  const { capture } = reply
  expect(capture.messages.map((message) => message.role)).toEqual(['user', 'assistant'])
  expect(capture.messages.map((message) => message.blocks.map(blockText).join(' '))).toEqual(labels)
  expect(capture.attachments.map(({ origin, action }) => [origin, action])).toEqual([
    ['uploaded', 'native'], ['generated', 'native'], ['generated', 'unavailable'],
  ])
  for (const [index, attachment] of capture.attachments.entries()) {
    const result = route({ type: 'source:download', sessionId, captureId: capture.id, attachmentId: attachment.id })
    if (attachment.action === 'native') {
      expect(result).toEqual({ type: 'file-action', status: 'handoff' })
      expect(controls[index]?.scrollIntoView).toHaveBeenCalledOnce()
    } else expect(result).toEqual({ type: 'error', code: 'unavailable' })
  }
}

it('reads the Gemini conversation and keeps PDF controls scoped to displayed turns', () => {
  vi.useFakeTimers()
  try {
    testProvider(gemini, `<chat-window>
      <user-query><div class="query-text">Gemini question</div><file-attachment data-file-name="notes.pdf"><button>Download</button></file-attachment></user-query>
      <model-response><message-content><p>Gemini answer</p></message-content><file-attachment data-file-name="notes.pdf"><button>Download</button></file-attachment>
        <file-attachment data-file-name="unavailable.pdf"></file-attachment></model-response>
      <aside><file-attachment data-file-name="separate-artifact.pdf"><button>Download</button></file-attachment></aside>
    </chat-window>`, ['Gemini question', 'Gemini answer'])
  } finally { vi.useRealTimers() }
})

it('reads Claude messages and file cards while excluding an unassociated artifact panel', () => {
  vi.useFakeTimers()
  try {
    testProvider(claude, `<main><div data-testid="pane-scroller">
      <div data-turn-id="one"><div data-testid="user-message">Claude question</div>
        <div data-testid="file-thumbnail"><h3>notes.pdf</h3><button>Download</button></div></div>
      <div data-turn-id="two"><div class="font-claude-response"><div class="font-claude-response-body"><p>Claude answer</p></div></div>
        <div data-testid="artifact-file-card" data-file-name="notes.pdf"><button>Download</button></div>
        <div data-testid="artifact-file-card" data-file-name="missing.pdf"></div></div>
      </div><aside data-testid="artifact-panel">Code artifact<button>Download</button></aside></main>`, ['Claude question', 'Claude answer'])
  } finally { vi.useRealTimers() }
})


it('reads displayed Perplexity fixture turns and checks file actions independently', () => {
  vi.useFakeTimers()
  try {
    testProvider(perplexity, `<main>
      <div data-testid="query"><p>Perplexity question</p><div data-file-name="input.pdf"><button>Download</button></div></div>
      <div data-testid="answer"><p>Perplexity answer</p><div data-file-name="output.pdf"><button>Download</button></div>
        <div data-file-name="missing.pdf"></div><button hidden>Copy</button></div>
      <aside><a href="https://example.test/citation.pdf">Cited paper</a></aside>
    </main>`, ['Perplexity question', 'Perplexity answer'])
  } finally { vi.useRealTimers() }
})



it('reads displayed Microsoft Copilot fixture turns and checks file actions independently', () => {
  vi.useFakeTimers()
  try {
    testProvider(copilot, `<main>
      <div data-testid="user-message"><p>Microsoft Copilot question</p><div data-file-name="input.pdf"><button>Download</button></div></div>
      <div data-testid="assistant-message"><p>Microsoft Copilot answer</p><div data-file-name="output.pdf"><button>Download</button></div>
        <div data-file-name="missing.pdf"></div><button hidden>Copy</button></div>
      <aside><a href="https://example.test/citation.pdf">Cited paper</a></aside>
    </main>`, ['Microsoft Copilot question', 'Microsoft Copilot answer'])
  } finally { vi.useRealTimers() }
})



it('reads displayed DeepSeek fixture turns and checks file actions independently', () => {
  vi.useFakeTimers()
  try {
    testProvider(deepseek, `<main>
      <div data-role="user"><p>DeepSeek question</p><div data-file-name="input.pdf"><button>Download</button></div></div>
      <div data-role="assistant"><p>DeepSeek answer</p><div data-file-name="output.pdf"><button>Download</button></div>
        <div data-file-name="missing.pdf"></div><button hidden>Copy</button></div>
      <aside><a href="https://example.test/citation.pdf">Cited paper</a></aside>
    </main>`, ['DeepSeek question', 'DeepSeek answer'])
  } finally { vi.useRealTimers() }
})



it('reads displayed Grok fixture turns and checks file actions independently', () => {
  vi.useFakeTimers()
  try {
    testProvider(grok, `<main>
      <div data-testid="user-message"><p>Grok question</p><div data-file-name="input.pdf"><button>Download</button></div></div>
      <div data-testid="assistant-message"><p>Grok answer</p><div data-file-name="output.pdf"><button>Download</button></div>
        <div data-file-name="missing.pdf"></div><button hidden>Copy</button></div>
      <aside><a href="https://example.test/citation.pdf">Cited paper</a></aside>
    </main>`, ['Grok question', 'Grok answer'])
  } finally { vi.useRealTimers() }
})
