import { createRoot } from 'react-dom/client'
import '@fontsource/b612/latin-400.css'
import '@fontsource/b612/latin-700.css'
import '@fontsource/b612-mono/latin-400.css'
import './style.css'
import App from './App'
import { keepUpdated } from './lib/update'
import { resumeMeaning } from './lib/meaning'

createRoot(document.getElementById('root')!).render(<App />)

// Loads the marking model only if this phone already has it.
addEventListener('load', () => setTimeout(resumeMeaning, 800))
keepUpdated()
