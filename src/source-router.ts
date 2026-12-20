import { matchAdapter } from './adapters/site-adapter'
import type { AttachmentCandidate, SiteAdapter } from './adapters/site-adapter'
import type { Attachment, ContentReply, SourceRequest } from './source-contract'
import { directDownloadUrl } from './direct-download'
import { isDownloadControl, isPreviewControl } from './adapters/pdf-files'

type Route = {
  captureId: string
  href: string
  conversationKey: string
  root: Element
  files: Map<string, AttachmentCandidate>
  expiresAt: number
  timer?: ReturnType<typeof setTimeout>
}

export function createSourceRouter(document: Document, adapters: readonly SiteAdapter[]) {
  const routes = new Map<string, Route>()
  function clearRoute(id: string, route: Route) {
    clearTimeout(route.timer)
    routes.delete(id)
  }

  function route(request: SourceRequest): ContentReply {
    const now = Date.now()
    for (const [id, previous] of routes) {
      if (previous.expiresAt <= now || previous.href !== document.URL || !previous.root.isConnected) clearRoute(id, previous)
    }

    const url = new URL(document.URL)
    const adapter = matchAdapter(adapters, url)
    const root = adapter?.findRoot(document)
    const previous = routes.get(request.sessionId)

    if (request.type === 'source:selection') {
      if (adapter || url.protocol !== 'https:') return { type: 'error', code: 'unavailable' }
      const text = document.getSelection()?.toString() ?? ''
      if (!text.trim()) return { type: 'error', code: 'no-selection' }
      if (text.length > 500_000) return { type: 'error', code: 'selection-too-large' }
      return { type: 'capture', capture: {
        id: crypto.randomUUID(), source: { provider: 'selection', siteName: url.hostname, hostname: url.hostname },
        capturedAt: now, messages: [{ id: crypto.randomUUID(), order: 0, role: 'unknown',
          blocks: [{ kind: 'paragraph', text, preserveWhitespace: true }] }], attachments: [], warnings: [],
      } }
    }

    if ('captureId' in request) {
      if (request.type === 'source:download-status') return { type: 'error', code: 'unavailable' }
      if (!adapter || !previous || previous.captureId !== request.captureId || previous.root !== root ||
        adapter.conversationKey(previous.root, url) !== previous.conversationKey) {
        return { type: 'error', code: 'stale-capture' }
      }
      const candidate = previous.files.get(request.attachmentId)
      const control = candidate && adapter.relocateAttachment(previous.root, candidate)
      if (!control || !candidate) return { type: 'error', code: 'missing-file' }
      if (request.type === 'source:download') {
        if (candidate.origin === 'unknown') return { type: 'error', code: 'unavailable' }
        if (candidate.action === 'preview' ? candidate.origin !== 'uploaded' || !isPreviewControl(control) : !isDownloadControl(control)) {
          return { type: 'error', code: 'unavailable' }
        }
        if (candidate.action === 'direct' && control.tagName === 'A' && control.hasAttribute('download')) {
          const currentUrl = directDownloadUrl(url.hostname, (control as HTMLAnchorElement).href)
          if (!currentUrl) return { type: 'error', code: 'missing-file' }
          return { type: 'direct-download', url: currentUrl }
        }
        if (candidate.action !== 'native' && candidate.action !== 'preview') return { type: 'error', code: 'unavailable' }
      }
      control.scrollIntoView({ block: 'center' })
      control.focus({ preventScroll: true })
      control.animate?.([{ outline: '3px solid #2269b2', outlineOffset: '3px' }, { outline: '3px solid transparent', outlineOffset: '3px' }], { duration: 3500 })
      return { type: 'file-action', status: request.type === 'source:locate' ? 'located' : candidate.action === 'preview' ? 'preview-handoff' : 'handoff' }
    }

    if (previous) clearRoute(request.sessionId, previous)
    if (!adapter) return { type: 'error', code: 'unsupported' }
    if (!root) return { type: 'error', code: 'no-conversation' }

    const { turns, warnings } = adapter.readTurns(root, request.includeImages)
    const ids = new Map<Element, string>()
    const messages = turns.map(({ element, role, blocks }, order) => {
      const id = crypto.randomUUID()
      ids.set(element, id)
      return { id, role, order, blocks }
    })

    const files = new Map<string, AttachmentCandidate>()
    const attachments: Attachment[] = []
    for (const candidate of adapter.listAttachments(root, turns)) {
      const messageId = ids.get(candidate.turn)
      if (!messageId) continue
      const id = crypto.randomUUID()
      files.set(id, candidate)
      const { filename, origin, action, evidence, size } = candidate
      attachments.push({ id, messageId, filename, origin, action, evidence, size })
    }

    const id = crypto.randomUUID()
    const route: Route = { captureId: id, href: url.href, conversationKey: adapter.conversationKey(root, url),
      root, files, expiresAt: now + 60 * 60 * 1000 }
    routes.set(request.sessionId, route)
    route.timer = setTimeout(() => clearRoute(request.sessionId, route), route.expiresAt - now)

    return { type: 'capture', capture: {
      id, source: { provider: adapter.provider, siteName: adapter.siteName, hostname: url.hostname },
      capturedAt: now, messages, attachments, warnings,
    } }
  }

  return Object.assign(route, { release(sessionId: string) {
    const current = routes.get(sessionId)
    if (current) clearRoute(sessionId, current)
  } })
}
