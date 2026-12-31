import { createRoot } from 'react-dom/client'
import './index.css'
import { start } from './lib/engine.js'
import App from './App.jsx'

start()
createRoot(document.getElementById('root')).render(<App />)
