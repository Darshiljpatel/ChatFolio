export type Inline =
  | { kind: 'text' | 'inline-code' | 'math'; text: string }
  | { kind: 'strong' | 'emphasis'; children: Inline[] }
  | { kind: 'link'; href: string; children: Inline[] }

export type Block =
  | { kind: 'paragraph' | 'heading'; text: string; inline?: Inline[]; level?: number; preserveWhitespace?: boolean }
  | { kind: 'code' | 'equation'; text: string; language?: string }
  | { kind: 'image'; alt: string; src?: string }
  | { kind: 'quote'; children: Block[]; title?: string }
  | { kind: 'list'; ordered: boolean; items: Block[][] }
  | { kind: 'table'; caption: string; columns: string[]; rows: string[][] }

export function blockText(block: Block): string {
  if ('text' in block) return block.text
  if (block.kind === 'image') return block.alt
  if (block.kind === 'quote') return block.children.map(blockText).join('\n')
  if (block.kind === 'list') return block.items.flat().map(blockText).join('\n')
  return [block.caption, ...block.columns, ...block.rows.flat()].join(' ')
}

export function safeImageUrl(value: string, base?: string): string | undefined {
  if (value.length > 4096) return
  try {
    const url = new URL(value, base)
    if (url.protocol !== 'https:' || url.username || url.password) return
    if (/\/(backend-api|api)\/(files|estuary|attachments)(?:\/|$)/i.test(url.pathname)) return
    if (/\.svg$/i.test(url.pathname)) return
    return url.href
  } catch { return undefined }
}

export function safeLink(value: string, base?: string): string | undefined {
  try {
    const url = new URL(value, base)
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return
    if (/\/(backend-api|api)\/(files|estuary|attachments)(?:\/|$)/i.test(url.pathname) ||
      /(^|\.)(oaiusercontent\.com|oaistatic\.com)$/i.test(url.hostname) ||
      [...url.searchParams.keys()].some((key) => /^(sig|signature|token|x-amz-|x-goog-)/i.test(key))) return
    return url.href
  } catch { return undefined }
}
