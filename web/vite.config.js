import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // Las actividades viven en ../data, compartidas con el extractor del Excel.
  server: { port: 5173, fs: { allow: ['..'] } },
})
