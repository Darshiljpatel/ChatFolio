import { sessionDownload } from './session-store'
import type { DownloadStatus, SourceReply } from './source-contract'

export function downloadState(item?: Pick<chrome.downloads.DownloadItem, 'error' | 'state' | 'mime'>): DownloadStatus {
  if (!item) return 'unknown'
  if (item.state === 'in_progress') return 'started'
  if (item.state === 'interrupted') return item.error === 'USER_CANCELED' ? 'cancelled' : 'failed'
  if (item.mime && !/^(application\/pdf|application\/octet-stream)(?:;|$)/i.test(item.mime)) return 'unexpected-type'
  return 'completed'
}

function status(value: DownloadStatus): SourceReply {
  return { type: 'download-status', status: value }
}

export async function handleDownload(sessionId: string, tabId: number, key: string, resolveUrl?: () => Promise<string | undefined>): Promise<SourceReply> {
  if (!await chrome.permissions.contains({ permissions: ['downloads'] })) return { type: 'error', code: 'permission-denied' }
  const { previous } = await sessionDownload(sessionId, tabId, key)
  if (previous === null) return status('pending')
  if (previous !== undefined) {
    const [item] = await chrome.downloads.search({ id: previous })
    const current = downloadState(item)
    if (!resolveUrl || (current !== 'failed' && current !== 'cancelled')) return status(current)
  }
  if (!resolveUrl) return status('unknown')

  const reservation = await sessionDownload(sessionId, tabId, key, { expected: previous, value: null })
  if (!reservation.updated) return status('pending')
  const url = await resolveUrl().catch(() => undefined)
  if (!url) {
    await sessionDownload(sessionId, tabId, key, { expected: null, value: previous })
    return { type: 'error', code: 'missing-file' }
  }
  let id: number
  try {
    // Chrome chooses the extension and filename from the response and resolves name conflicts.
    id = await chrome.downloads.download({ url, conflictAction: 'uniquify' })
  } catch {
    await sessionDownload(sessionId, tabId, key, { expected: null, value: undefined })
    return status('failed')
  }
  await sessionDownload(sessionId, tabId, key, { expected: null, value: id })
  return status('started')
}
