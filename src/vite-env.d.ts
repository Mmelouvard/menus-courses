/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse du projet Supabase (fichier .env). Vide : pas de synchro, données sur l'appareil seulement. */
  readonly VITE_SUPABASE_URL?: string
  /** Clé publique « publishable » du projet Supabase (sb_publishable_…). */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}
