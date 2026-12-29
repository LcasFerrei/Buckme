import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { StoreProvider } from './store'
import App from './App'
import Portao from './components/Portao'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <Portao><App /></Portao>
    </StoreProvider>
  </StrictMode>
)

// avisos no celular (push): o service worker recebe mesmo com o app fechado
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
