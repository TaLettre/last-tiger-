import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'

// The development server uses ES modules. The release uses a deferred bundle
// so the local file origin never needs to fetch a cross-origin module graph.
export default defineConfig({
  base: './',
  // Documentation captures can be locked while Windows finishes writing them.
  server: { watch: { ignored: ['**/*.zip', '**/.playtest/**', '**/docs/**'] } },
  build: {
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 720,
    rollupOptions: {
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
  plugins: [
    {
      name: 'local-game-release',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          return html.replace('type="module"', 'defer').replaceAll(' crossorigin', '')
        },
      },
      async generateBundle() {
        for (const [name, path] of Object.entries({
          'Three.js': 'three/LICENSE',
          'Barlow-Condensed': '@fontsource/barlow-condensed/LICENSE',
          'JetBrains-Mono': '@fontsource/jetbrains-mono/LICENSE',
          Oswald: '@fontsource/oswald/LICENSE',
        })) {
          this.emitFile({
            type: 'asset',
            fileName: 'licenses/' + name + '.txt',
            source: await readFile('node_modules/' + path, 'utf8'),
          })
        }
      },
    },
  ],
})
