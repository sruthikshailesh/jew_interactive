import { createRoot } from 'react-dom/client'
import '@fontsource-variable/playfair-display/wght.css'
import '@fontsource-variable/playfair-display/wght-italic.css'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/marcellus/latin-400.css'
import './styles.css'
import App from './App.jsx'

history.scrollRestoration = 'manual'
createRoot(document.getElementById('root')).render(<App />)
