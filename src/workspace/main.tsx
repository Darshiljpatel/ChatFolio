import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Workspace } from './workspace'
import { isSessionId } from '../session'
import { isRecord } from '../source-contract'
import { StudyCollection } from './study-collection'
import type { StudySection } from './study-collection'
import './workspace.css'

const root = document.getElementById('root')
if (!root) throw new Error('The AI2PDF workspace root is missing.')

const SampleWorkspace = import.meta.env.MODE === 'development'
  ? lazy(() => import('./sample-workspace'))
  : null
const showSamples = SampleWorkspace && new URLSearchParams(location.search).get('sample') === '1'

function LiveWorkspace() {
  const [sessionId, setSessionId] = useState(location.hash.slice(1))
  const [sections, setSections] = useState<StudySection[]>([])

  useEffect(() => {
    function switchSource(message: unknown, sender: chrome.runtime.MessageSender, reply: (accepted: false | { previousId: string }) => void) {
      const previousId = location.hash.slice(1)
      if (sender.id !== chrome.runtime.id || sender.tab || (sender.url && sender.url !== chrome.runtime.getURL('service-worker.js')) ||
        !isRecord(message) || message.type !== 'workspace:switch-source' || !isSessionId(previousId) ||
        !isSessionId(message.sessionId) || typeof message.workspaceTabId !== 'number') return false
      const session = message.sessionId
      void chrome.tabs.getCurrent().then((tab) => {
        if (tab?.id !== message.workspaceTabId) return
        if (location.hash.slice(1) !== previousId) { reply(false); return }
        history.replaceState(null, '', `#${session}`)
        setSessionId(session)
        reply({ previousId })
      }, () => reply(false))
      return true
    }
    chrome.runtime.onMessage.addListener(switchSource)
    return () => chrome.runtime.onMessage.removeListener(switchSource)
  }, [])

  return <>
    <Workspace key={sessionId} sessionId={sessionId} sampleHref={SampleWorkspace ? `?sample=1#${sessionId}` : undefined}
      addToStudy={(draft) => setSections((previous) => [...previous, { id: crypto.randomUUID(), title: draft.title, turns: draft.turns }])} />
    <StudyCollection sections={sections} setSections={setSections} />
  </>
}

createRoot(root).render(showSamples && SampleWorkspace ? (
  <Suspense fallback={<p role="status">Loading sample workspace…</p>}>
    <SampleWorkspace backHref={location.pathname + location.hash} />
  </Suspense>
) : (
  <LiveWorkspace />
))
