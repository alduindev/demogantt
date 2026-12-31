import { createRoot } from 'react-dom/client'
import './index.css'
import { start } from './lib/engine.js'
import { startMotion } from './lib/motion.js'
import App from './App.jsx'

start()
startMotion()
createRoot(document.getElementById('root')).render(<App />)
