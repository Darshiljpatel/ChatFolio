import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'chrome106',
    rollupOptions: {
      input: { workspace: 'workspace.html', 'service-worker': 'src/service-worker.ts' },
      output: {
        entryFileNames: '[name].js',
        manualChunks(id) {
          if (id.includes('/node_modules/katex/')) return 'katex'
          if (id.includes('/node_modules/prismjs/')) return 'prism'
        },
      },
    },
  },
})
