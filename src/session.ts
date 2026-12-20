const sessionPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export const workspacePath = 'workspace.html'

export const statusMessages = {
  ready: 'Connected to the source tab.',
  'blocked-page': 'Open a regular HTTPS page, then click the toolbar icon from that tab.',
  'missing-tab': 'The source tab is no longer available. Open the page and try again.',
  'injection-failed': 'Chrome could not access this page. Try the toolbar icon on another HTTPS page.',
  'source-changed': 'The original page is no longer accessible. Click the toolbar icon again from the source tab.',
  'invalid-session': 'Open AI2PDF from the toolbar on the page you want to connect.',
  'expired-session': 'This workspace session has expired. Open a new workspace from the toolbar.',
  'connection-failed': 'The workspace could not connect. Click the toolbar icon to try again.',
} as const

export type WorkspaceStatus = keyof typeof statusMessages
export type SourceConnection =
  | { status: 'ready'; tabId: number; documentId: string }
  | { status: 'blocked-page' | 'missing-tab' | 'injection-failed' }

export type WorkspaceRequest = { type: 'workspace:connect'; sessionId: string }
export type WorkspaceReply =
  | { status: 'ready'; siteName: string }
  | { status: Exclude<WorkspaceStatus, 'ready'> }

export function isSessionId(value: unknown): value is string {
  return typeof value === 'string' && sessionPattern.test(value)
}

export function isWorkspaceRequest(value: unknown): value is WorkspaceRequest {
  return typeof value === 'object' && value !== null &&
    'type' in value && value.type === 'workspace:connect' &&
    'sessionId' in value && isSessionId(value.sessionId)
}

export function isWorkspaceReply(value: unknown): value is WorkspaceReply {
  if (typeof value !== 'object' || value === null || !('status' in value) ||
    typeof value.status !== 'string' || !Object.hasOwn(statusMessages, value.status)) return false

  return value.status !== 'ready' || ('siteName' in value &&
    typeof value.siteName === 'string' && value.siteName.length > 0 && value.siteName.length <= 253)
}
