import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Workspace } from './workspace'
import './workspace.css'

const root = document.getElementById('root')
if (!root) throw new Error('The AI2PDF workspace root is missing.')

const SampleWorkspace = import.meta.env.MODE === 'development'
  ? lazy(() => import('./sample-workspace'))
  : null
const showSamples = SampleWorkspace && new URLSearchParams(location.search).get('sample') === '1'

createRoot(root).render(showSamples && SampleWorkspace ? (
  <Suspense fallback={<p role="status">Loading sample workspace…</p>}>
    <SampleWorkspace backHref={location.pathname + location.hash} />
  </Suspense>
) : (
  <Workspace sessionId={location.hash.slice(1)} sampleHref={SampleWorkspace ? `?sample=1${location.hash}` : undefined} />
))
