import { useSyncExternalStore } from 'react'
import { ETAT_INITIAL, REGLAGES_DEFAUT, type Etat } from './etat'

// Stockage des données sur le téléphone (localStorage). La synchro entre téléphones (src/synchro)
// s'abonne à ce magasin pour envoyer les modifications et y dépose celles des autres téléphones.

const CLE = 'menus-courses:v1'
const abonnes = new Set<() => void>()

function charger(): Etat {
  try {
    const brut = localStorage.getItem(CLE)
    if (brut) {
      const lu = JSON.parse(brut) as Partial<Etat>
      return { ...ETAT_INITIAL, ...lu, reglages: { ...REGLAGES_DEFAUT, ...lu.reglages } }
    }
  } catch {
    // Données illisibles : on repart de zéro plutôt que de bloquer l'appli.
  }
  return ETAT_INITIAL
}

let etat: Etat = typeof localStorage === 'undefined' ? ETAT_INITIAL : charger()

function prevenir() {
  abonnes.forEach((f) => f())
}

/** Applique une modification à l'état, l'enregistre et rafraîchit l'affichage. */
export function modifier(f: (e: Etat) => Etat): void {
  etat = f(etat)
  localStorage.setItem(CLE, JSON.stringify(etat))
  prevenir()
}

export function remplacerEtat(nouveau: Etat): void {
  modifier(() => ({ ...ETAT_INITIAL, ...nouveau, reglages: { ...REGLAGES_DEFAUT, ...nouveau.reglages } }))
}

export function lireEtat(): Etat {
  return etat
}

// Un autre onglet a modifié les données : on les relit.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (ev) => {
    if (ev.key === CLE) {
      etat = charger()
      prevenir()
    }
  })
}

export function abonner(f: () => void): () => void {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

export function useEtat(): Etat {
  return useSyncExternalStore(abonner, () => etat)
}
