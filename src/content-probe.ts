import { adapters } from './adapters'
import { isRecord, isSourceRequest } from './source-contract'
import { createSourceRouter } from './source-router'
import type { ContentReply } from './source-contract'
import { isSessionId } from './session'

// The document-local flag prevents duplicate listeners after repeated toolbar invocations.
if (Reflect.get(globalThis, '__ai2pdfProbeReady') !== true) {
  const route = createSourceRouter(document, adapters)
  chrome.runtime.onMessage.addListener((message: unknown, sender, reply: (response: ContentReply) => void) => {
    if (sender.id !== chrome.runtime.id || sender.tab ||
      (sender.url && sender.url !== chrome.runtime.getURL('service-worker.js'))) return false
    if (isRecord(message) && message.type === 'source:release' && isSessionId(message.sessionId)) {
      route.release(message.sessionId)
      return false
    }
    if (!isSourceRequest(message)) return false

    try {
      reply(route(message))
    } catch {
      reply({ type: 'error', code: 'failed' })
    }
    return false
  })
  Object.defineProperty(globalThis, '__ai2pdfProbeReady', { value: true, configurable: true })
}
