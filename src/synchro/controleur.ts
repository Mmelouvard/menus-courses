import type { SupabaseClient, User } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { abonner, lireEtat, remplacerEtat } from '../logique/magasin'
import { Synchro, type Base, type Depot, type MemoireBase, type Statut } from '../logique/synchro'

// Branche l'appli sur Supabase : connexion au compte commun, démarrage de la synchro, état affiché
// dans les réglages. Sans configuration (.env vide), rien n'est chargé et l'appli reste locale.

const URL_SUPABASE = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const CLE_SUPABASE = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

export interface EtatSynchro {
  /** Adresse et clé Supabase renseignées dans .env. */
  configuree: boolean
  /** La session enregistrée sur l'appareil a été vérifiée. */
  pret: boolean
  /** Compte connecté, ou null. */
  email: string | null
  statut: Statut | null
  /** Modifications pas encore envoyées. */
  enAttente: boolean
}

const configuree = URL_SUPABASE !== '' && CLE_SUPABASE !== ''
let etat: EtatSynchro = { configuree, pret: !configuree, email: null, statut: null, enAttente: false }
const abonnes = new Set<() => void>()

function maj(partiel: Partial<EtatSynchro>) {
  etat = { ...etat, ...partiel }
  abonnes.forEach((f) => f())
}

export function useSynchro(): EtatSynchro {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    () => etat,
  )
}

const depot: Depot = { lire: lireEtat, remplacer: remplacerEtat, abonner }

/** La dernière version commune avec le serveur, retenue sur l'appareil pour chaque compte. */
function memoireBase(compte: string): MemoireBase {
  const cle = `menus-courses:synchro:${compte}`
  return {
    charger() {
      try {
        return JSON.parse(localStorage.getItem(cle) ?? 'null') as Base | null
      } catch {
        return null
      }
    },
    enregistrer(base) {
      localStorage.setItem(cle, JSON.stringify(base))
    },
  }
}

let module: typeof import('./supabase') | null = null
let client: SupabaseClient | null = null
let demarrage: Promise<void> | null = null
let moteur: { synchro: Synchro; compte: string } | null = null

function brancher(utilisateur: User | null) {
  if (moteur && moteur.compte !== utilisateur?.id) {
    moteur.synchro.arreter()
    moteur = null
  }
  if (!utilisateur || !module || !client) {
    maj({ pret: true, email: null, statut: null, enAttente: false })
    return
  }
  maj({ pret: true, email: utilisateur.email ?? '' })
  if (moteur) return
  const synchro = new Synchro(module.serveurSupabase(client, utilisateur.id), depot, memoireBase(utilisateur.id))
  moteur = { synchro, compte: utilisateur.id }
  synchro.surStatut(() => maj({ statut: synchro.statut, enAttente: synchro.enAttente() }))
  void synchro.demarrer()
}

/** À appeler au lancement : reprend la session enregistrée sur l'appareil, s'il y en a une. */
export function demarrerSynchro(): Promise<void> {
  if (!configuree) return Promise.resolve()
  demarrage ??= (async () => {
    module = await import('./supabase')
    client = module.creerClient(URL_SUPABASE, CLE_SUPABASE)
    client.auth.onAuthStateChange((_evenement, session) => {
      // La doc Supabase déconseille d'appeler Supabase directement dans ce rappel : on diffère.
      setTimeout(() => brancher(session?.user ?? null), 0)
    })
    surveillerNavigateur()
  })().catch(() => {
    // Module pas chargé (hors ligne au tout premier lancement) : on réessaiera au prochain lancement.
    demarrage = null
    maj({ pret: true, statut: { type: 'hors-ligne', enAttente: false } })
  })
  return demarrage
}

/** Renvoie un message d'erreur, ou null si la connexion a réussi. */
export async function connecter(email: string, motDePasse: string): Promise<string | null> {
  await demarrerSynchro()
  if (!client || !module) return 'Synchronisation indisponible pour le moment : vérifiez le réseau.'
  try {
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password: motDePasse })
    return error ? module.traduireErreur(error).message : null
  } catch (e) {
    return module.traduireErreur({ message: e instanceof Error ? e.message : String(e) }).message
  }
}

/** Renvoie un message d'erreur, ou null si la déconnexion a réussi. */
export async function deconnecter(): Promise<string | null> {
  if (!client || !module) return null
  // « local » : ne déconnecte que cet appareil (le compte est commun, l'autre téléphone reste connecté).
  const { error } = await client.auth.signOut({ scope: 'local' })
  // Sans réseau, Supabase signale une erreur mais retire quand même la session de l'appareil : seul compte le résultat.
  const { data } = await client.auth.getSession()
  return error && data.session ? `Déconnexion impossible : ${module.traduireErreur(error).message}` : null
}

export function synchroniserMaintenant(): void {
  void moteur?.synchro.synchroniser()
}

let surveille = false
function surveillerNavigateur() {
  if (surveille) return
  surveille = true
  // Retour du réseau, ou retour dans l'appli : on se remet à jour.
  window.addEventListener('online', () => synchroniserMaintenant())
  document.addEventListener('visibilitychange', () => {
    if (!moteur) return
    if (document.visibilityState === 'hidden') void moteur.synchro.envoyerMaintenant()
    else void moteur.synchro.synchroniser()
  })
  // Filet de sécurité si le temps réel a décroché sans prévenir.
  setInterval(() => {
    if (document.visibilityState === 'visible') synchroniserMaintenant()
  }, 60_000)
}
