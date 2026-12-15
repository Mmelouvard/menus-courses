import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : l'appli marche aussi bien à la racine d'un site que dans un sous-dossier
  // (GitHub Pages la sert à l'adresse https://<compte>.github.io/<dépôt>/).
  base: './',
})
