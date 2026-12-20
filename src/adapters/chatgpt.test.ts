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

it('reads separate assistant Markdown regions and a visible writing editor in order', () => {
  const { turns } = read(`<main><article data-testid="conversation-turn-1">
    <div data-message-author-role="assistant"><div class="markdown"><p>Introduction</p></div>
    <div data-testid="writing-block"><button>Writing</button><div contenteditable="true"><p>Draft body</p></div></div>
    <div class="markdown"><p>Closing paragraph</p></div>
    <div class="markdown" hidden>Hidden branch</div></div>
  </article><form><div contenteditable="true">Unsent input</div></form></main>`)
  expect(turns[0]?.blocks.map(blockText)).toEqual(['Introduction', 'Draft body', 'Closing paragraph'])
  expect(turns[0]?.blocks[1]).toMatchObject({ kind: 'quote', title: 'Writing' })
})

it('strips visually hidden speaker labels, keeps combined user+assistant turns and captures wrapped HTTPS images', () => {
  document.body.innerHTML = `<main>
    <article data-turn-key="turn-1">
      <div data-chatgpt-search-unit-key="turn-1:user"><h5 class="sr-only">You said:</h5></div>
      <div data-user-message-bubble="true"><p>Design a gold shop</p></div>
      <div data-chatgpt-search-unit-key="turn-1:assistant">
        <div data-markdown-text-style="assistant-message"><p>Visual direction</p></div>
        <a href="https://example.com/gallery"><img src="https://images.example.com/showroom?size=large" alt="Luxury showroom" /><span>Luxury showroom</span></a>
      </div>
    </article>
  </main>`
  const root = chatgpt.findRoot(document)
  if (!root) throw new Error('No fixture conversation')
  const { turns } = chatgpt.readTurns(root, true)
  expect(turns.map((turn) => turn.role)).toEqual(['user', 'assistant'])
  expect(turns[0]?.blocks.map(blockText)).toEqual(['Design a gold shop'])
  expect(turns[1]?.blocks).toContainEqual({ kind: 'image', alt: 'Luxury showroom', src: 'https://images.example.com/showroom?size=large' })
})

it('picks the conversation root with the most turns and includes loose author nodes outside turn wrappers', () => {
  document.body.innerHTML = `<main>
    <div data-thread-find-target="conversation"><article data-testid="conversation-turn-1"><div data-message-author-role="user"><p>First question</p></div></article></div>
    <div data-message-author-role="assistant"><p>Loose assistant answer</p></div>
    <div data-thread-find-target="conversation"><article data-testid="conversation-turn-2"><div data-message-author-role="user"><p>Second question</p></div></article></div>
  </main>`
  const root = chatgpt.findRoot(document)
  if (!root) throw new Error('No fixture conversation')
  expect(root.tagName).toBe('MAIN')
  const { turns } = chatgpt.readTurns(root)
  expect(turns.map((turn) => [turn.role, turn.blocks.map(blockText).join(' ')])).toEqual([
    ['user', 'First question'], ['assistant', 'Loose assistant answer'], ['user', 'Second question'],
  ])
})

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
