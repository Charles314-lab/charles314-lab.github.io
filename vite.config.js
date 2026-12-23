import { defineConfig } from 'vite'
// "docs" : dossier que GitHub Pages sait publier
export default defineConfig({ base: './', build: { outDir: 'docs', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } })
