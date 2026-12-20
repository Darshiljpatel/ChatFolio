import { isSessionId } from './session'
import { safeImageUrl, safeLink } from './blocks'
import type { Block, Inline } from './blocks'

export type Provider = 'chatgpt' | 'gemini' | 'claude' | 'perplexity' | 'copilot' | 'deepseek' | 'grok' | 'selection'
export type Role = 'user' | 'assistant' | 'unknown'
export type Message = { id: string; role: Role; order: number; blocks: Block[] }
export type Origin = 'generated' | 'uploaded' | 'unknown'
export type AttachmentAction = 'direct' | 'native' | 'preview' | 'unavailable'
export type Attachment = {
  id: string
  filename: string
  messageId: string
  origin: Origin
  action: AttachmentAction
  evidence: string[]
  size?: string
}
export type Warning = { code: 'partial' | 'streaming' | 'unknown-role'; message: string }
export type Capture = {
  id: string
  source: { provider: Provider; siteName: string; hostname: string }
  capturedAt: number
  messages: Message[]
  attachments: Attachment[]
  warnings: Warning[]
}

export const sourceErrors = {
  unsupported: 'This site does not have a conversation adapter yet.',
  'no-conversation': 'No rendered conversation was found on the source page.',
  'no-selection': 'Select text in the source tab and invoke AI2PDF again.',
  'selection-too-large': 'Select a smaller excerpt and try again.',
  'source-unavailable': 'The source tab is no longer accessible. Reopen AI2PDF from that tab.',
  'stale-capture': 'The source conversation or capture changed. Rescan before using this action.',
  'missing-file': 'The original file control is no longer available.',
  unavailable: 'This action is unavailable for the selected file.',
  'permission-denied': 'Allow the optional downloads permission to start a direct download.',
  failed: 'AI2PDF could not complete the source request.',
} as const

export type SourceError = keyof typeof sourceErrors
export type SourceRequest =
  | { type: 'source:scan' | 'source:rescan'; sessionId: string; includeImages?: boolean }
  | { type: 'source:selection'; sessionId: string }
  | { type: 'source:locate' | 'source:download' | 'source:download-status'; sessionId: string; captureId: string; attachmentId: string }
export type DownloadStatus = 'pending' | 'started' | 'completed' | 'cancelled' | 'failed' | 'unexpected-type' | 'unknown'
export type SourceReply =
  | { type: 'capture'; capture: Capture }
  | { type: 'file-action'; status: 'located' | 'handoff' | 'preview-handoff' }
  | { type: 'download-status'; status: DownloadStatus }
  | { type: 'error'; code: SourceError }
export type ContentReply = SourceReply | { type: 'direct-download'; url: string }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max
}

function list<T>(value: unknown, limit: number, accept: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.length <= limit && value.every(accept)
}

export function isSourceRequest(value: unknown): value is SourceRequest {
  if (!isRecord(value) || !isSessionId(value.sessionId)) return false
  const keys = Object.keys(value).length
  if (value.type === 'source:selection') return keys === 2
  if (value.type === 'source:scan' || value.type === 'source:rescan') return keys === 2 || (keys === 3 && typeof value.includeImages === 'boolean')
  return (value.type === 'source:locate' || value.type === 'source:download' || value.type === 'source:download-status') && keys === 4 &&
    isSessionId(value.captureId) && isSessionId(value.attachmentId)
}

function isInline(value: unknown, depth = 0): value is Inline {
  if (!isRecord(value) || depth > 12) return false
  if (value.kind === 'text' || value.kind === 'inline-code' || value.kind === 'math') return text(value.text, value.kind === 'math' ? 4000 : 500_000)
  if (value.kind !== 'strong' && value.kind !== 'emphasis' && value.kind !== 'link') return false
  return (value.kind !== 'link' || (text(value.href, 4096) && safeLink(value.href) === value.href)) &&
    list(value.children, 2000, (child): child is Inline => isInline(child, depth + 1))
}

function isBlock(value: unknown, depth = 0): value is Block {
  if (!isRecord(value) || depth > 12) return false
  const blocks = (children: unknown): children is Block[] => list(children, 1000, (child): child is Block => isBlock(child, depth + 1))
  const cells = (row: unknown): row is string[] => list(row, 100, (cell): cell is string => text(cell, 10_000))
  switch (value.kind) {
    case 'paragraph': case 'heading': return text(value.text, 500_000) &&
      (value.level === undefined || (typeof value.level === 'number' && Number.isInteger(value.level) && value.level >= 1 && value.level <= 6)) &&
      (value.preserveWhitespace === undefined || typeof value.preserveWhitespace === 'boolean') &&
      (value.inline === undefined || list(value.inline, 2000, (item): item is Inline => isInline(item)))
    case 'code': case 'equation': return text(value.text, 500_000) && (value.language === undefined || text(value.language, 40))
    case 'image': return text(value.alt, 500) && (value.src === undefined ||
      (text(value.src, 2_000_000) && (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.src) ||
        safeImageUrl(value.src) === value.src)))
    case 'quote': return blocks(value.children) && (value.title === undefined || text(value.title, 120))
    case 'list': return typeof value.ordered === 'boolean' && list(value.items, 1000, blocks)
    case 'table': return text(value.caption, 500) && cells(value.columns) && list(value.rows, 1000, cells)
    default: return false
  }
}

function isMessage(value: unknown): value is Message {
  return isRecord(value) && isSessionId(value.id) &&
    (value.role === 'user' || value.role === 'assistant' || value.role === 'unknown') &&
    typeof value.order === 'number' && Number.isSafeInteger(value.order) && value.order >= 0 &&
    list(value.blocks, 1000, (item): item is Block => isBlock(item))
}

function isAttachment(value: unknown): value is Attachment {
  return isRecord(value) && isSessionId(value.id) && isSessionId(value.messageId) && text(value.filename, 255) &&
    (value.origin === 'generated' || value.origin === 'uploaded' || value.origin === 'unknown') &&
    (value.action === 'direct' || value.action === 'native' || value.action === 'preview' || value.action === 'unavailable') &&
    list(value.evidence, 20, (item): item is string => text(item, 300)) &&
    (value.size === undefined || text(value.size, 100))
}

function isWarning(value: unknown): value is Warning {
  return isRecord(value) && (value.code === 'partial' || value.code === 'streaming' || value.code === 'unknown-role') &&
    text(value.message, 500)
}

const providers = new Set(['chatgpt', 'gemini', 'claude', 'perplexity', 'copilot', 'deepseek', 'grok', 'selection'])

function isCapture(value: unknown): value is Capture {
  if (!isRecord(value) || !isSessionId(value.id) || typeof value.capturedAt !== 'number' ||
    !Number.isSafeInteger(value.capturedAt) || value.capturedAt <= 0 || !isRecord(value.source) ||
    typeof value.source.provider !== 'string' || !providers.has(value.source.provider) ||
    !text(value.source.hostname, 253) || !text(value.source.siteName, 253) ||
    !list(value.messages, 2000, isMessage) || !list(value.attachments, 2000, isAttachment) ||
    !list(value.warnings, 20, isWarning)) return false

  const ids = new Set(value.messages.map(({ id }) => id))
  return ids.size === value.messages.length && value.messages.every((message, index) => message.order === index) &&
    new Set(value.attachments.map(({ id }) => id)).size === value.attachments.length &&
    value.attachments.every(({ messageId }) => ids.has(messageId))
}

export function isSourceReply(value: unknown): value is SourceReply {
  if (!isRecord(value)) return false
  if (value.type === 'capture') return isCapture(value.capture)
  if (value.type === 'file-action') return value.status === 'located' || value.status === 'handoff' || value.status === 'preview-handoff'
  if (value.type === 'download-status') return typeof value.status === 'string' &&
    ['pending', 'started', 'completed', 'cancelled', 'failed', 'unexpected-type', 'unknown'].includes(value.status)
  return value.type === 'error' && typeof value.code === 'string' && Object.hasOwn(sourceErrors, value.code)
}
