import { createRoot } from 'react-dom/client'
import '@fontsource/b612/latin-400.css'
import '@fontsource/b612/latin-700.css'
import '@fontsource/b612-mono/latin-400.css'
import './style.css'
import App from './App'
import { startMeaning } from './lib/meaning'

createRoot(document.getElementById('root')!).render(<App />)

// Fetch the marking model once the app itself is up and saved for offline use.
addEventListener('load', () => setTimeout(() => startMeaning(), 1500))
addEventListener('online', () => startMeaning())
