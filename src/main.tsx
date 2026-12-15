import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { demarrerSynchro } from './synchro/controleur'
import { ecouterInstallation } from './ui/installation'
import './styles.css'

ecouterInstallation()
void demarrerSynchro()

// Appli hors ligne : le « service worker » garde une copie de l'appli sur le téléphone (version en ligne seulement).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js')
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
