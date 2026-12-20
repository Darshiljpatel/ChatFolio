import { isSessionId } from './session'

export type Provider = 'chatgpt' | 'gemini' | 'claude' | 'perplexity' | 'copilot' | 'deepseek' | 'grok' | 'selection'
export type Role = 'user' | 'assistant' | 'unknown'
export type Block = { kind: 'paragraph'; text: string }
export type Message = { id: string; role: Role; order: number; blocks: Block[] }
export type Origin = 'generated' | 'uploaded' | 'unknown'
export type AttachmentAction = 'direct' | 'native' | 'unavailable'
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
  'source-unavailable': 'The source tab is no longer accessible. Reopen AI2PDF from that tab.',
  'stale-capture': 'The source conversation or capture changed. Rescan before using this action.',
  'missing-file': 'The original file control is no longer available.',
  unavailable: 'This action is unavailable for the selected file.',
  failed: 'AI2PDF could not complete the source request.',
} as const

export type SourceError = keyof typeof sourceErrors
export type SourceRequest =
  | { type: 'source:scan' | 'source:rescan'; sessionId: string }
  | { type: 'source:locate' | 'source:download'; sessionId: string; captureId: string; attachmentId: string }
export type SourceReply =
  | { type: 'capture'; capture: Capture }
  | { type: 'file-action'; status: 'located' | 'handoff' }
  | { type: 'error'; code: SourceError }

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
  if (value.type === 'source:scan' || value.type === 'source:rescan') return keys === 2
  return (value.type === 'source:locate' || value.type === 'source:download') && keys === 4 &&
    isSessionId(value.captureId) && isSessionId(value.attachmentId)
}

function isBlock(value: unknown): value is Block {
  return isRecord(value) && value.kind === 'paragraph' && text(value.text, 500_000)
}

function isMessage(value: unknown): value is Message {
  return isRecord(value) && isSessionId(value.id) &&
    (value.role === 'user' || value.role === 'assistant' || value.role === 'unknown') &&
    typeof value.order === 'number' && Number.isSafeInteger(value.order) && value.order >= 0 &&
    list(value.blocks, 1000, isBlock)
}

function isAttachment(value: unknown): value is Attachment {
  return isRecord(value) && isSessionId(value.id) && isSessionId(value.messageId) && text(value.filename, 255) &&
    (value.origin === 'generated' || value.origin === 'uploaded' || value.origin === 'unknown') &&
    (value.action === 'direct' || value.action === 'native' || value.action === 'unavailable') &&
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
  if (value.type === 'file-action') return value.status === 'located' || value.status === 'handoff'
  return value.type === 'error' && typeof value.code === 'string' && Object.hasOwn(sourceErrors, value.code)
}
