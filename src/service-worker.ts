import { isSessionId, isWorkspaceRequest, workspacePath } from './session'
import type { SourceConnection, WorkspaceReply } from './session'
import { forgetSession, forgetWorkspace, readSession, saveSession } from './session-store'
import { isRecord, isSourceReply, isSourceRequest } from './source-contract'
import type { SourceReply, SourceRequest } from './source-contract'
import { directDownloadUrl } from './direct-download'
import { handleDownload } from './worker-downloads'

function isEligible(url: string | undefined): boolean {
  return url?.startsWith('https://') === true
}

async function probeTab(tab: chrome.tabs.Tab): Promise<SourceConnection> {
  const tabId = tab.id
  if (tabId === undefined || tabId < 0) return { status: 'missing-tab' }
  if (!isEligible(tab.url)) return { status: 'blocked-page' }

  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] }, world: 'ISOLATED', files: ['content-probe.js'],
    })
    if (result?.frameId === 0 && result.documentId) {
      return { status: 'ready', tabId, documentId: result.documentId }
    }
  } catch {
    // A tab can disappear between the toolbar click and script injection.
    if (!await chrome.tabs.get(tabId).catch(() => undefined)) return { status: 'missing-tab' }
  }
  return { status: 'injection-failed' }
}

function workspaceUrl(sessionId: string): string {
  return `${chrome.runtime.getURL(workspacePath)}#${sessionId}`
}

async function messageSource(source: Extract<SourceConnection, { status: 'ready' }>, message: unknown): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      chrome.tabs.sendMessage(source.tabId, message, { documentId: source.documentId }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('The bound document did not respond.')), 4000)
      }),
    ])
  } finally { clearTimeout(timer) }
}

async function releaseSource(id: string, source?: SourceConnection) {
  if (source?.status === 'ready') {
    await messageSource(source, { type: 'source:release', sessionId: id }).catch(() => undefined)
  }
}

async function openWorkspace(tab: chrome.tabs.Tab): Promise<void> {
  const base = chrome.runtime.getURL(workspacePath)
  const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB] })
  const workspaces = contexts.filter((context) => context.frameId === 0 && context.tabId >= 0 && context.documentUrl?.startsWith(`${base}#`) &&
    isSessionId(context.documentUrl.slice(base.length + 1))).sort((left, right) => left.tabId - right.tabId)
  const owned = await Promise.all(workspaces.map((context) => readSession(context.documentUrl!.slice(base.length + 1), context.tabId)))
  const existing = workspaces[owned.findIndex(Boolean)] ?? workspaces[0]
  if (existing && existing.tabId === tab.id) return
  const source = await probeTab(tab)
  if (existing) {
    const sessionId = crypto.randomUUID()
    await saveSession(sessionId, source, existing.tabId)
    const accepted: unknown = await chrome.runtime.sendMessage({ type: 'workspace:switch-source', sessionId, workspaceTabId: existing.tabId }).catch(() => false)
    if (isRecord(accepted) && isSessionId(accepted.previousId)) {
      const { previousId } = accepted
      void forgetSession(previousId, existing.tabId).then((previous) => releaseSource(previousId, previous)).catch(() => undefined)
      await chrome.tabs.update(existing.tabId, { active: true })
      await chrome.windows.update(existing.windowId, { focused: true })
      return
    }
    await forgetSession(sessionId, existing.tabId)
  }
  const sessionId = crypto.randomUUID()
  await saveSession(sessionId, source).catch(() => {
    console.error('AI2PDF could not save its workspace session.')
  })
  await chrome.tabs.create({ url: workspaceUrl(sessionId) })
}

async function connectWorkspace(sessionId: string, workspaceTabId: number, claim: boolean): Promise<WorkspaceReply> {
  const source = await readSession(sessionId, workspaceTabId, claim)
  if (!source) return { status: 'expired-session' }
  if (source.status !== 'ready') return { status: source.status }

  const tab = await chrome.tabs.get(source.tabId).catch(() => undefined)
  if (!tab) return { status: 'missing-tab' }
  if (!tab.url || !isEligible(tab.url)) return { status: 'source-changed' }

  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: source.tabId, documentIds: [source.documentId] },
      world: 'ISOLATED',
      func: () => window.top === window && location.protocol === 'https:' &&
        Reflect.get(globalThis, '__ai2pdfProbeReady') === true,
    })
    if (result?.frameId === 0 && result.documentId === source.documentId && result.result === true) {
      const { hostname } = new URL(tab.url)
      return { status: 'ready', siteName: hostname === 'chatgpt.com' ? 'ChatGPT' : hostname }
    }
  } catch {
    if (!await chrome.tabs.get(source.tabId).catch(() => undefined)) return { status: 'missing-tab' }
  }
  return { status: 'source-changed' }
}

async function sendToSource(request: SourceRequest, workspaceTabId: number): Promise<SourceReply> {
  const source = await readSession(request.sessionId, workspaceTabId)
  if (source?.status !== 'ready') return { type: 'error', code: 'source-unavailable' }

  try {
    const key = 'captureId' in request ? `${request.captureId}:${request.attachmentId}` : undefined
    if (request.type === 'source:download-status' && key) return await handleDownload(request.sessionId, workspaceTabId, key)
    const response = await messageSource(source, request)
    if (request.type === 'source:download' && key && isRecord(response) && response.type === 'direct-download' && typeof response.url === 'string') {
      return await handleDownload(request.sessionId, workspaceTabId, key, async () => {
        const tab = await chrome.tabs.get(source.tabId)
        const fresh = await messageSource(source, request)
        if (tab.url && isRecord(fresh) && fresh.type === 'direct-download' && typeof fresh.url === 'string') {
          return directDownloadUrl(new URL(tab.url).hostname, fresh.url)
        }
      })
    }
    if (isSourceReply(response)) {
      if (response.type === 'file-action') {
        const tab = await chrome.tabs.update(source.tabId, { active: true })
        if (tab) await chrome.windows.update(tab.windowId, { focused: true })
      }
      return response
    }
  } catch {
    return { type: 'error', code: 'source-unavailable' }
  }
  return { type: 'error', code: 'failed' }
}

let opening = Promise.resolve()
chrome.action.onClicked.addListener((tab) => {
  opening = opening.then(() => openWorkspace(tab)).catch(() => console.error('AI2PDF could not open its workspace tab.'))
})

chrome.tabs.onRemoved.addListener((tabId) => {
  void forgetWorkspace(tabId).then((sessions) => Promise.all(sessions.map(({ id, source }) => releaseSource(id, source)))).catch(() => undefined)
})

chrome.runtime.onMessage.addListener((message: unknown, sender, reply: (value: WorkspaceReply | SourceReply) => void) => {
  const connect = isWorkspaceRequest(message)
  if ((!connect && !isSourceRequest(message)) || sender.id !== chrome.runtime.id || sender.frameId !== 0 ||
    sender.tab?.id === undefined || sender.url?.split('#')[0] !== chrome.runtime.getURL(workspacePath)) return false

  if (connect) {
    void connectWorkspace(message.sessionId, sender.tab.id, sender.url === workspaceUrl(message.sessionId)).then(reply, () => reply({ status: 'connection-failed' }))
  } else {
    void sendToSource(message, sender.tab.id).then(reply, () => reply({ type: 'error', code: 'failed' }))
  }
  return true
})
