import { expect, it } from 'vitest'
import { readBlocks } from './read-blocks'

it('preserves structured content and strips executable or private links and hidden markup', () => {
  const content = document.createElement('div')
  content.innerHTML = `<h2>Heading</h2><p onclick="alert(1)"><strong>Strong</strong> <em>emphasis</em>
    <a href="https://example.com/citation">citation</a> <a href="javascript:alert(1)">unsafe</a>
    <a href="https://chatgpt.com/backend-api/files/private">attachment</a><script>script content</script><span hidden>hidden</span></p>
    <ol><li>Outer<ul><li>Nested</li></ul></li></ol><blockquote>Quoted</blockquote>
    <pre><code class="language-cpp">int main() {\n    return 0;\n}</code></pre>
    <table><thead><tr><th>Heading</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>`
  const blocks = readBlocks(content)
  const serialized = JSON.stringify(blocks)
  expect(blocks.map((block) => block.kind)).toEqual(['heading', 'paragraph', 'list', 'quote', 'code', 'table'])
  expect(serialized).toContain('https://example.com/citation')
  expect(serialized).toContain('Nested')
  expect(serialized).toContain('    return 0;')
  expect(serialized).not.toMatch(/alert|backend-api|script content|hidden|onclick/)
})

it('captures only one TeX annotation and requires image opt-in', () => {
  const content = document.createElement('div')
  content.innerHTML = '<p>हिन्दी <span class="katex"><math><semantics><annotation encoding="application/x-tex">\\frac{1}{2}</annotation></semantics></math><span class="katex-html">duplicate</span></span></p><div class="katex-display" data-tex="\\begin{matrix}1&amp;2\\end{matrix}"></div><img src="https://example.test/not-loaded.svg" alt="A diagram">'
  const normal = readBlocks(content)
  expect(normal.map((block) => block.kind)).toEqual(['paragraph', 'equation'])
  expect(JSON.stringify(normal)).not.toContain('duplicate')
  expect(JSON.stringify(normal)).toContain('हिन्दी')
  expect(readBlocks(content, { count: 0, bytes: 0 }).at(-1)).toEqual({ kind: 'image', alt: 'A diagram' })
})

it('extracts deeply nested writing editors, textareas and rich role=button cards while skipping composers', () => {
  const content = document.createElement('div')
  const nest = (inner: string, levels: number) => '<div>'.repeat(levels) + inner + '</div>'.repeat(levels)
  content.innerHTML = nest(`
    <div role="button"><p>Prompt card inside role button</p><div contenteditable="true"><p>Nested prompt body</p></div></div>
    <textarea>Textarea draft</textarea>
    <form><div id="prompt-textarea" contenteditable="true">Composer input</div></form>
  `, 16)
  content.querySelector('textarea')!.value = 'Textarea draft'
  const blocks = readBlocks(content)
  const serialized = JSON.stringify(blocks)
  expect(serialized).toContain('Prompt card inside role button')
  expect(serialized).toContain('Nested prompt body')
  expect(serialized).toContain('Textarea draft')
  expect(serialized).not.toContain('Composer input')
})
