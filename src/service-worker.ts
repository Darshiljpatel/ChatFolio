import { isWorkspaceRequest, workspacePath } from './session'
import type { SourceConnection, WorkspaceReply } from './session'
import { readSession, saveSession } from './session-store'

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

async function openWorkspace(tab: chrome.tabs.Tab): Promise<void> {
  const sessionId = crypto.randomUUID()
  const source = await probeTab(tab)
  await saveSession(sessionId, source).catch(() => {
    console.error('AI2PDF could not save its workspace session.')
  })
  await chrome.tabs.create({ url: workspaceUrl(sessionId) })
}

async function connectWorkspace(sessionId: string): Promise<WorkspaceReply> {
  const source = await readSession(sessionId)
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

chrome.action.onClicked.addListener((tab) => {
  void openWorkspace(tab).catch(() => console.error('AI2PDF could not open its workspace tab.'))
})

chrome.runtime.onMessage.addListener((message: unknown, sender, reply: (value: WorkspaceReply) => void) => {
  if (!isWorkspaceRequest(message) || sender.id !== chrome.runtime.id || sender.frameId !== 0 ||
    sender.tab?.id === undefined || sender.url !== workspaceUrl(message.sessionId)) return false

  void connectWorkspace(message.sessionId).then(reply, () => reply({ status: 'connection-failed' }))
  return true
})
