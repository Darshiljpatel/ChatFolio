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
