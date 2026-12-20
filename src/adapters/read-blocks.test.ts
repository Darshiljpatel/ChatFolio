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
