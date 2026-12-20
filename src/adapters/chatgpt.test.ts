import { afterEach, expect, it } from 'vitest'
import { chatgpt } from './chatgpt'
import { blockText } from '../blocks'

function read(markup: string) {
  document.body.innerHTML = markup
  const root = chatgpt.findRoot(document)
  if (!root) throw new Error('No fixture conversation')
  return chatgpt.readTurns(root)
}

afterEach(() => { document.body.replaceChildren() })

it('preserves repeated displayed turns and excludes hidden branches, toolbars and composer content', () => {
  const { turns, warnings } = read(`
    <nav>Conversation list</nav><main>
      <article data-testid="conversation-turn-1"><div data-message-author-role="user">What is a key?</div></article>
      <article data-testid="conversation-turn-2" hidden><div data-message-author-role="assistant">Regenerated away</div></article>
      <article data-testid="conversation-turn-3"><div data-message-author-role="assistant"><p>A key identifies a row.</p><button>Copy</button></div></article>
      <article data-testid="conversation-turn-4"><div data-message-author-role="assistant"><p>A key identifies a row.</p></div></article>
      <form><textarea>Unsent question</textarea><button data-testid="stop-button">Stop</button></form>
      <div><button data-testid="stop-button">Stop</button></div>
    </main>`)
  expect(turns.map(({ role, blocks }) => [role, blocks.map(blockText).join(' ')])).toEqual([
    ['user', 'What is a key?'], ['assistant', 'A key identifies a row.'], ['assistant', 'A key identifies a row.'],
  ])
  expect(warnings.map(({ code }) => code)).toEqual(['partial', 'streaming'])
  expect(chatgpt.conversationKey(document.querySelector('main')!, new URL('https://chatgpt.com/c/new'))).toBe('/c/new')
})

it('reads the reported thread variant and preserves an unknown turn with explicit content', () => {
  const { turns, warnings } = read(`<main><div data-thread-find-target="conversation">
    <div data-turn-key="one"><div data-content-search-unit-key="one:0:user"><div data-user-message-bubble="true">What is SQL?</div></div></div>
    <div data-turn-key="two"><div data-conversation-role="assistant"><div data-markdown-text-style="assistant-message">A query language.</div></div></div>
    <div data-turn-key="three"><div data-message-content>Informational notice.</div></div>
  </div></main>`)
  expect(turns.map(({ role, blocks }) => [role, blocks.map(blockText).join(' ')])).toEqual([
    ['user', 'What is SQL?'], ['assistant', 'A query language.'], ['unknown', 'Informational notice.'],
  ])
  expect(warnings.map(({ code }) => code)).toContain('unknown-role')
})

it('classifies visible PDF file cards by turn and excludes citations and ordinary text', () => {
  const { turns } = read(`<main>
    <article data-testid="conversation-turn-1"><div data-message-author-role="user">Review report.pdf</div>
      <div data-testid="file-attachment" data-file-name="report.pdf"><button disabled aria-label="Download report.pdf"></button></div></article>
    <article data-testid="conversation-turn-2"><div data-message-author-role="assistant"><p>Read <a href="https://example.test/paper.pdf">paper.pdf</a> and mention notes.pdf.</p>
      <div data-testid="file-card" data-file-name="report.pdf" data-file-size="2 KB"><a href="https://example.test/file?sig=opaque" download="report.pdf">Download</a></div>
      <div data-testid="file-card" data-file-name="hidden.pdf" hidden><button>Download</button></div>
      <div data-testid="file-card" data-file-name="Raw attachment" data-mime-type="application/pdf"><button aria-label="Download">Download</button></div>
      <a href="https://example.test/independent.pdf" download="independent.pdf">Download</a>
    </div></article></main>`)
  const files = chatgpt.listAttachments(document.querySelector('main')!, turns)
  expect(files.map(({ filename, origin, action }) => [filename, origin, action])).toEqual([
    ['report.pdf', 'uploaded', 'unavailable'], ['report.pdf', 'generated', 'native'],
    ['Raw attachment', 'generated', 'native'], ['independent.pdf', 'unknown', 'native'],
  ])
  expect(files[1]?.size).toBe('2 KB')
  expect(files[2]?.evidence).toContain('PDF MIME hint')
})

it('distinguishes original, preview-only and filename-only uploads from a same-name generated file', () => {
  const { turns } = read(`<main>
    <article data-testid="conversation-turn-1" data-turn="user">
      <div data-testid="file-card" data-file-name="notes.pdf"><button aria-label="Download notes.pdf">Download</button></div>
      <div data-testid="file-card" data-file-name="preview.pdf"><button aria-label="Open preview">Preview</button></div>
      <div data-testid="file-card" data-file-name="missing.pdf"></div>
    </article>
    <article data-testid="conversation-turn-2" data-turn="assistant"><div data-testid="file-card" data-file-name="notes.pdf"><button>Download</button></div></article>
  </main>`)
  const root = document.querySelector('main')!
  const files = chatgpt.listAttachments(root, turns)
  expect(files.map(({ filename, origin, action }) => [filename, origin, action])).toEqual([
    ['notes.pdf', 'uploaded', 'native'], ['preview.pdf', 'uploaded', 'preview'], ['missing.pdf', 'uploaded', 'unavailable'],
    ['notes.pdf', 'generated', 'native'],
  ])
  expect(files[0]?.element).not.toBe(files[3]?.element)
  const original = files[0]!
  expect(chatgpt.relocateAttachment(root, original)).toBe(original.element)
  original.element.setAttribute('aria-disabled', 'true')
  expect(chatgpt.relocateAttachment(root, original)).toBeNull()
  original.element.remove()
  expect(chatgpt.relocateAttachment(root, original)).toBeNull()
})
