import { createRoot } from 'react-dom/client'
import App from './App'
import './style.css'

createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const worker = new URL('./offline.js', document.baseURI)
  navigator.serviceWorker.register(worker).catch(error => console.warn('Offline cache unavailable', error))
}
