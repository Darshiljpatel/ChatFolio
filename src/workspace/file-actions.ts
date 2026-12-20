import { isSourceReply, sourceErrors } from '../source-contract'
import type { DownloadStatus, SourceReply, SourceRequest } from '../source-contract'
import type { PreviewFile } from './workspace-view'

export type FileHandler = (file: PreviewFile, kind: 'locate' | 'download' | 'batch', report: (status: string) => void) => Promise<SourceReply>

export const downloadLabels: Record<DownloadStatus, string> = {
  pending: 'Checking whether Chrome started the download.', started: 'Chrome started the download.',
  completed: 'Chrome reports the download completed.', cancelled: 'The download was cancelled.',
  failed: 'The download failed. Confirm the source link is still available.',
  'unexpected-type': 'Chrome reports an unexpected file type. Check the file in Downloads.',
  unknown: 'The download status is unavailable. Check Chrome Downloads.',
}

export async function fileRequest(request: SourceRequest): Promise<SourceReply> {
  try {
    const reply: unknown = await chrome.runtime.sendMessage(request)
    if (isSourceReply(reply)) return reply
  } catch { return { type: 'error', code: 'source-unavailable' } }
  return { type: 'error', code: 'failed' }
}

export function fileReplyLabel(reply: SourceReply): string {
  if (reply.type === 'error') return sourceErrors[reply.code]
  if (reply.type === 'file-action') return {
    located: 'File located in the source tab.', handoff: 'Source tab opened. Click its highlighted download control to save the original.',
    'preview-handoff': 'Source tab opened. Click its highlighted preview control to view the file.',
  }[reply.status]
  if (reply.type === 'download-status') return downloadLabels[reply.status]
  return 'No file action was returned.'
}

export async function allowDownloads(): Promise<boolean> {
  try { return await chrome.permissions.request({ permissions: ['downloads'] }) } catch { return false }
}
