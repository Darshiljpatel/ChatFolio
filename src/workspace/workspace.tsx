import { useEffect, useState } from 'react'
import { isSessionId, isWorkspaceReply, statusMessages } from '../session'
import type { WorkspaceReply, WorkspaceRequest } from '../session'
import { WorkspaceView } from './workspace-view'
import type { ScanState } from './workspace-view'

function connectionState(reply: WorkspaceReply | undefined): ScanState {
  if (!reply) return { kind: 'loading', label: 'Connecting', detail: 'Connecting to the source tab…' }

  const { status } = reply
  const detail = statusMessages[status]
  switch (status) {
    case 'ready': return { kind: 'empty', label: 'Not scanned', detail, siteName: reply.siteName }
    case 'blocked-page': return { kind: 'unsupported', label: 'Unsupported page', detail }
    case 'source-changed':
    case 'missing-tab':
    case 'expired-session': return { kind: 'permission-lost', label: 'Source unavailable', detail }
    case 'invalid-session': return { kind: 'empty', label: 'No source', detail }
    default: return { kind: 'error', label: 'Connection error', detail }
  }
}

export function Workspace({ sessionId, sampleHref }: { sessionId: string; sampleHref?: string }) {
  const valid = isSessionId(sessionId)
  const [result, setResult] = useState<{ sessionId: string; reply: WorkspaceReply }>()

  useEffect(() => {
    if (!valid) return

    let current = true
    const request: WorkspaceRequest = { type: 'workspace:connect', sessionId }

    async function connect() {
      let response: WorkspaceReply = { status: 'connection-failed' }
      try {
        const reply: unknown = await chrome.runtime.sendMessage(request)
        if (isWorkspaceReply(reply)) response = reply
      } catch {
        // A failed worker or extension reload leaves no valid response.
      }
      if (current) setResult({ sessionId, reply: response })
    }

    void connect()
    return () => { current = false }
  }, [sessionId, valid])

  let reply: WorkspaceReply | undefined = { status: 'invalid-session' }
  if (valid) reply = result?.sessionId === sessionId ? result.reply : undefined

  return (
    <WorkspaceView scan={connectionState(reply)} toolbarExtra={sampleHref && <a href={sampleHref}>Open sample workspace</a>} />
  )
}
