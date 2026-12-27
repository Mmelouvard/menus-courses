import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : l'appli marche aussi bien à la racine d'un site que dans un sous-dossier
  // (GitHub Pages la sert à l'adresse https://<compte>.github.io/<dépôt>/).
  base: './',
  build: {
    rollupOptions: {
      output: {
        // Lecture des photos : Tesseract cherche son fichier de langue sous son nom exact (fra.traineddata.gz),
        // l'empreinte de version va donc dans le dossier.
        assetFileNames: (f) => (f.names.some((n) => n.endsWith('.traineddata.gz')) ? 'assets/[hash]/[name][extname]' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
})
