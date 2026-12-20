import { safeLink } from '../blocks'
import type { Block, Inline } from '../blocks'
import { ignoredContent } from './dom'

const skip = `${ignoredContent}, iframe, object, embed, svg, audio, video`

function visible(element: Element): boolean {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  return !element.matches(skip) && style?.display !== 'none' && style?.visibility !== 'hidden' && style?.visibility !== 'collapse'
}

function inlineText(items: Inline[]): string {
  return items.map((item) => 'text' in item ? item.text : inlineText(item.children)).join('')
}

function inlineNodes(nodes: Iterable<Node>, depth = 0): Inline[] {
  if (depth > 12) return []
  const result: Inline[] = []
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.nodeValue ?? '').replace(/\s+/g, ' ')
      if (text) result.push({ kind: 'text', text })
      continue
    }
    if (!(node instanceof Element) || !visible(node)) continue
    const children = inlineNodes(node.childNodes, depth + 1)
    const hrefValue = node.tagName === 'A' && !node.hasAttribute('download') ? node.getAttribute('href') : undefined
    const href = hrefValue ? safeLink(hrefValue, node.baseURI) : undefined
    if (href) result.push({ kind: 'link', href, children })
    else if (node.matches('strong, b')) result.push({ kind: 'strong', children })
    else if (node.matches('em, i')) result.push({ kind: 'emphasis', children })
    else if (node.tagName === 'CODE') result.push({ kind: 'inline-code', text: node.textContent ?? '' })
    else if (node.tagName === 'BR') result.push({ kind: 'text', text: '\n' })
    else result.push(...children)
  }
  return result
}

export function readBlocks(root: Element, depth = 0): Block[] {
  if (depth > 12) return []
  const blocks: Block[] = []
  let pending: Node[] = []
  function flush() {
    const inline = inlineNodes(pending)
    const text = inlineText(inline).trim()
    if (text) blocks.push({ kind: 'paragraph', text, inline })
    pending = []
  }

  for (const node of root.childNodes) {
    if (!(node instanceof Element)) { pending.push(node); continue }
    if (!visible(node)) continue
    const name = node.tagName
    if (!node.matches('p, h1, h2, h3, h4, h5, h6, pre, ul, ol, blockquote, table, div, section, article, figure')) {
      pending.push(node)
      continue
    }
    flush()
    if (name === 'PRE') {
      const code = node.querySelector('code') ?? node
      const language = [...code.classList].find((item) => item.startsWith('language-'))?.slice(9, 49)
      blocks.push({ kind: 'code', text: code.textContent ?? '', language })
    } else if (name === 'UL' || name === 'OL') {
      const items = [...node.children].filter((item) => item.tagName === 'LI' && visible(item)).map((item) => readBlocks(item, depth + 1))
      if (items.length) blocks.push({ kind: 'list', ordered: name === 'OL', items })
    } else if (name === 'BLOCKQUOTE') {
      blocks.push({ kind: 'quote', children: readBlocks(node, depth + 1) })
    } else if (node instanceof HTMLTableElement) {
      const rows = [...node.rows].filter(visible)
      const first = rows[0]
      const hasHeader = first && [...first.cells].every((cell) => cell.tagName === 'TH')
      const cells = (row: HTMLTableRowElement) => [...row.cells].filter(visible).map((cell) => inlineText(inlineNodes(cell.childNodes)).trim())
      if (first) blocks.push({ kind: 'table', caption: node.caption?.textContent?.trim() ?? '',
        columns: hasHeader ? cells(first) : [], rows: rows.slice(hasHeader ? 1 : 0).map(cells) })
    } else if (name === 'P' || /^H[1-6]$/.test(name)) {
      const inline = inlineNodes(node.childNodes)
      const text = inlineText(inline).trim()
      if (text) blocks.push({ kind: name === 'P' ? 'paragraph' : 'heading', text, inline, level: name === 'P' ? undefined : Number(name[1]) })
    } else blocks.push(...readBlocks(node, depth + 1))
  }
  flush()
  return blocks
}
