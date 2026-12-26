import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    resolve: { alias: { 'node:crypto': resolve('src/data/training-crypto.ts') } },
    plugins: [
      react(),
      {
        name: 'cerms-development-csp',
        apply: 'serve',
        transformIndexHtml(html) {
          // React Fast Refresh injects an inline bootstrap only in development.
          return html
            .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
            .replace("style-src 'self';", "style-src 'self' 'unsafe-inline';")
            .replace("connect-src 'self'", "connect-src 'self' ws://127.0.0.1:5173")
        },
      },
    ],
    build: {
      minify: true,
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          about: resolve('src/renderer/about.html'),
          bugReport: resolve('src/renderer/bug-report.html'),
          assistant: resolve('src/renderer/assistant.html'),
          training: resolve('src/renderer/training.html'),
        },
      },
    },
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
  },
})
