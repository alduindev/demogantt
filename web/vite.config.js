import { copyFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const at = (p) => fileURLToPath(new URL(p, import.meta.url))
// `npm run build:html` deja toda la plataforma en un solo archivo: ../ccl-smart-events.html
const oneFile = () => [viteSingleFile(), { name: 'copiar-html', closeBundle() { copyFileSync(at('./dist-html/index.html'), at('../ccl-smart-events.html')); rmSync(at('./dist-html'), { recursive: true }) } }]

// El Excel trae también Expodrinks; la web publica solo Tecnosalud.
const soloTecnosalud = { name: 'solo-tecnosalud', enforce: 'pre', transform(code, id) { if (id.endsWith('actividades.json')) { const d = JSON.parse(code); d.acts = d.acts.filter((a) => a[0] === 'tec'); return JSON.stringify(d) } } }

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [soloTecnosalud, react(), tailwindcss(), ...(mode === 'html' ? oneFile() : [])],
  build: mode === 'html' ? { outDir: 'dist-html' } : {},
  // jsPDF solo usa estas librerías para convertir HTML o SVG, y aquí no hace falta.
  resolve: { alias: { html2canvas: at('./src/lib/vacio.js'), dompurify: at('./src/lib/vacio.js'), canvg: at('./src/lib/vacio.js') } },
  // Las actividades viven en ../data, compartidas con el extractor del Excel.
  server: { port: 5173, fs: { allow: ['..'] } },
}))
