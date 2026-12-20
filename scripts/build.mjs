import { build } from 'vite'
import { verifyBuild } from './verify-build.mjs'
import { writeLicenseNotices } from './license-notices.mjs'

const watch = process.argv.includes('--watch')
const options = { sourcemap: watch, watch: watch ? {} : null, minify: !watch }

const workspaceBuild = await build({ mode: watch ? 'development' : 'production', build: { ...options, emptyOutDir: !watch } })
await build({
  configFile: false,
  publicDir: false,
  build: {
    ...options,
    target: 'chrome106',
    emptyOutDir: false,
    lib: { entry: 'src/content-probe.ts', formats: ['iife'], name: 'AI2PDFProbe', fileName: () => 'content-probe.js' },
  },
})

if (!watch) {
  await writeLicenseNotices()
  await verifyBuild(workspaceBuild)
}
