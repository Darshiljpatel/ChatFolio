import { safeLink } from '../blocks'
import type { Block, Inline } from '../blocks'
import { ignoredContent, isVisuallyHidden } from './dom'
import { captureImage } from './image-block'
import type { ImageBudget } from './image-block'

const skip = `${ignoredContent}, iframe, object, embed, svg, audio, video, file-attachment, [data-file-name], [data-filename], [data-testid*="file-card"], [data-testid="file-thumbnail"], [data-test-id="file-card"]`
const speakerLabel = /^(?:you|chatgpt|assistant)\s+said\s*:?$/i
const writingEditor = '.ProseMirror, .cm-content, [contenteditable="true"], [role="textbox"]'
const richCardTags = 'p, pre, h1, h2, h3, h4, h5, h6, ul, ol, blockquote, table, .ProseMirror, .cm-content, [contenteditable="true"], textarea'

function isComposer(element: Element): boolean {
  return Boolean(element.matches('#prompt-textarea') || element.closest('form [data-testid="composer"], form #prompt-textarea'))
}

function isEditorNode(element: Element): boolean {
  return !isComposer(element) && (element.tagName === 'TEXTAREA' || element.matches(writingEditor))
}

function isRichButtonCard(element: Element): boolean {
  if (!element.matches('[role="button"]') || isComposer(element)) return false
  if (element.closest('[role="toolbar"], nav, form')) return false
  return Boolean(element.querySelector(richCardTags)) || (element.textContent?.trim().length ?? 0) > 120
}

function readEditorBlocks(element: Element, images?: ImageBudget, depth = 0): Block[] {
  if (depth > 10 || isComposer(element)) return []
  if (element instanceof HTMLTextAreaElement) {
    const text = element.value.trim()
    return text ? [{ kind: 'quote', title: 'Writing', children: [{ kind: 'paragraph', text, preserveWhitespace: true }] }] : []
  }
  if (element.matches('.cm-content')) {
    const lines = [...element.querySelectorAll('.cm-line')].map((line) => line.textContent ?? '')
    const text = (lines.length ? lines.join('\n') : (element.textContent ?? '')).trim()
    return text ? [{ kind: 'code', text }] : []
  }
  const inner = readBlocks(element, images, depth + 1, true, 0)
  return inner.length ? [{ kind: 'quote', title: 'Writing', children: inner }] : []
}

function readIframeBlocks(iframe: HTMLIFrameElement, images?: ImageBudget, depth = 0): Block[] {
  if (depth > 10) return []
  try {
    const body = iframe.contentDocument?.body
    if (!body) return []
    const inner = readBlocks(body, images, depth + 1, false, 0)
    return inner.length ? [{ kind: 'quote', title: 'Writing', children: inner }] : []
  } catch {
    return []
  }
}

function tex(element: Element): string | undefined {
  const annotation = element.querySelector('annotation[encoding="application/x-tex"]')
  const value = (element.getAttribute('data-tex') ?? annotation?.textContent)?.trim()
  return value?.slice(0, 4000)
}

function visible(element: Element, allowEditor = false): boolean {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false
  if (isVisuallyHidden(element)) return false
  if (allowEditor && element.matches('[contenteditable="true"]')) return true
  return !element.matches(skip)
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
    if (node.matches('.katex, [data-tex]')) {
      const source = tex(node)
      const fallback = node.querySelector('.katex-html')?.textContent?.trim() ?? ''
      if (source) result.push({ kind: 'math', text: source })
      else if (fallback) result.push({ kind: 'text', text: fallback })
      continue
    }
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

function readChildren(root: ParentNode, images?: ImageBudget, depth = 0, allowEditor = false, domDepth = 0): Block[] {
  if (depth > 10 || domDepth > 80) return []
  const blocks: Block[] = []
  let pending: Node[] = []
  function flush() {
    const inline = inlineNodes(pending)
    const text = inlineText(inline).trim()
    if (text && !speakerLabel.test(text)) blocks.push({ kind: 'paragraph', text, inline })
    pending = []
  }

  for (const node of root.childNodes) {
    if (!(node instanceof Element)) { pending.push(node); continue }
    const style = node.ownerDocument.defaultView?.getComputedStyle(node)
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') continue
    if (isVisuallyHidden(node)) continue

    if (!allowEditor && isEditorNode(node)) {
      flush()
      blocks.push(...readEditorBlocks(node, images, depth))
      continue
    }
    if (node instanceof HTMLIFrameElement) {
      const iframeBlocks = readIframeBlocks(node, images, depth)
      if (iframeBlocks.length) {
        flush()
        blocks.push(...iframeBlocks)
      }
      continue
    }
    if (isRichButtonCard(node)) {
      flush()
      blocks.push(...readChildren(node, images, depth, allowEditor, domDepth + 1))
      continue
    }
    if (!visible(node, allowEditor)) continue
    if (node.shadowRoot) {
      const shadowBlocks = readChildren(node.shadowRoot, images, depth, allowEditor, domDepth + 1)
      if (shadowBlocks.length) {
        flush()
        blocks.push(...shadowBlocks)
        continue
      }
    }
    const name = node.tagName
    if (node.matches('.katex-display, [data-display-math]')) {
      flush()
      const source = tex(node)
      const fallback = node.querySelector('.katex-html')?.textContent?.trim() ?? ''
      if (source) blocks.push({ kind: 'equation', text: source })
      else if (fallback) blocks.push({ kind: 'paragraph', text: fallback })
      continue
    }
    if (node instanceof HTMLImageElement) {
      flush()
      if (images) blocks.push(captureImage(node, images))
      continue
    }
    if (name === 'PICTURE') {
      const img = node.querySelector('img')
      if (img && images) {
        flush()
        blocks.push(captureImage(img, images))
      }
      continue
    }
    const containsBlockMedia = node.querySelector(images ? 'img, picture, .katex-display, [data-display-math]' : '.katex-display, [data-display-math]') ||
      (!allowEditor && !isComposer(node) && node.querySelector(writingEditor + ', textarea, iframe'))
    if (containsBlockMedia && (name === 'P' || name === 'A' || name === 'SPAN' || name === 'LABEL')) {
      flush()
      blocks.push(...readChildren(node, images, depth, allowEditor, domDepth + 1))
      continue
    }
    if (!node.matches('p, h1, h2, h3, h4, h5, h6, pre, ul, ol, blockquote, table, div, section, article, figure, figcaption')) {
      pending.push(node)
      continue
    }
    flush()
    if (name === 'PRE') {
      const code = node.querySelector('code') ?? node
      const language = [...code.classList].find((item) => item.startsWith('language-'))?.slice(9, 49)
      blocks.push({ kind: 'code', text: code.textContent ?? '', language })
    } else if (name === 'UL' || name === 'OL') {
      const items = [...node.children].filter((item) => item.tagName === 'LI' && visible(item, allowEditor)).map((item) => readChildren(item, images, depth + 1, allowEditor, domDepth + 1))
      if (items.length) blocks.push({ kind: 'list', ordered: name === 'OL', items })
    } else if (name === 'BLOCKQUOTE') {
      blocks.push({ kind: 'quote', children: readChildren(node, images, depth + 1, allowEditor, domDepth + 1) })
    } else if (node instanceof HTMLTableElement) {
      const rows = [...node.rows].filter((row) => visible(row, allowEditor))
      const first = rows[0]
      const hasHeader = first && [...first.cells].every((cell) => cell.tagName === 'TH')
      const cells = (row: HTMLTableRowElement) => [...row.cells].filter((cell) => visible(cell, allowEditor)).map((cell) => inlineText(inlineNodes(cell.childNodes)).trim())
      if (first) blocks.push({ kind: 'table', caption: node.caption?.textContent?.trim() ?? '',
        columns: hasHeader ? cells(first) : [], rows: rows.slice(hasHeader ? 1 : 0).map(cells) })
    } else if (name === 'P' || /^H[1-6]$/.test(name)) {
      const inline = inlineNodes(node.childNodes)
      const text = inlineText(inline).trim()
      if (text && !speakerLabel.test(text)) blocks.push({ kind: name === 'P' ? 'paragraph' : 'heading', text, inline, level: name === 'P' ? undefined : Number(name[1]) })
    } else blocks.push(...readChildren(node, images, depth, allowEditor, domDepth + 1))
  }
  flush()
  return blocks
}

export function readBlocks(root: Element, images?: ImageBudget, depth = 0, allowEditor = false, domDepth = 0): Block[] {
  return readChildren(root, images, depth, allowEditor, domDepth)
}
