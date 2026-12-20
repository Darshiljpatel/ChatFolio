import { readFile, stat } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { Script } from 'node:vm'

const dist = resolve('dist')

async function emittedFile(path) {
  const file = resolve(dist, path)
  if (!file.startsWith(`${dist}${sep}`) || !(await stat(file)).isFile()) {
    throw new Error(`Invalid build reference: ${path}`)
  }
  return file
}

export async function verifyBuild(workspaceBuild) {
  const manifest = JSON.parse(await readFile(await emittedFile('manifest.json'), 'utf8'))
  const probeFile = await emittedFile('content-probe.js')
  const workspaceFile = await emittedFile('workspace.html')
  const workspace = await readFile(workspaceFile, 'utf8')
  const workspaceAssets = [...workspace.matchAll(/\b(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
  if (workspaceAssets.length < 2) throw new Error('Workspace script or CSS is missing.')
  await Promise.all([
    manifest.background.service_worker,
    ...Object.values(manifest.action.default_icon),
    ...Object.values(manifest.icons),
    ...workspaceAssets,
  ].map(emittedFile))

  // A classic script cannot contain module imports or exports.
  new Script(await readFile(probeFile, 'utf8'))

  const bundles = Array.isArray(workspaceBuild) ? workspaceBuild : [workspaceBuild]
  for (const { output } of bundles) {
    for (const chunk of output) {
      if (chunk.type === 'chunk' && Object.keys(chunk.modules).some((id) => id.endsWith('/sample-workspace.tsx'))) {
        throw new Error('The production workspace includes its development sample module.')
      }
    }
  }
  console.log('Verified manifest references, workspace assets, standalone probe and sample exclusion.')
}
