import { RECETTES_BASE } from '../data/catalogue'
import type { Rayon, Recette } from '../data/types'
import {
  LISTE_VIDE,
  type Avis,
  type Creneau,
  type Etat,
  type EtatListe,
  type Note,
  type Reglages,
  type Semaine,
} from './etat'
import { deplacerRepas, repartirSurLaSemaine } from './planning'

// Modifications de l'état : fonctions pures, appelées via modifier(e => action(e, …)).

export function toutesRecettes(e: Etat): Recette[] {
  return [...RECETTES_BASE, ...e.recettesPerso]
}

const majSemaine = (e: Etat, debut: string, f: (s: Semaine) => Semaine): Etat => {
  const s = e.semaines[debut]
  return s ? { ...e, semaines: { ...e.semaines, [debut]: f(s) } } : e
}

const nouvelleGraine = () => Math.floor(Math.random() * 2 ** 31)

// ——— Semaine ———

export function creerSemaine(e: Etat, debut: string, nbRepas: number, couverts: number): Etat {
  const s: Semaine = { debut, nbRepas, couverts, selection: [], graine: nouvelleGraine(), ecartees: [], repas: null }
  return { ...e, semaines: { ...e.semaines, [debut]: s } }
}

export function supprimerSemaine(e: Etat, debut: string): Etat {
  const semaines = { ...e.semaines }
  const listes = { ...e.listes }
  delete semaines[debut]
  delete listes[debut]
  return { ...e, semaines, listes }
}

export function changerNbRepas(e: Etat, debut: string, nbRepas: number): Etat {
  return majSemaine(e, debut, (s) => ({ ...s, nbRepas, selection: s.selection.slice(0, nbRepas) }))
}

export function changerCouvertsSemaine(e: Etat, debut: string, couverts: number): Etat {
  return majSemaine(e, debut, (s) => ({ ...s, couverts }))
}

export function basculerSelection(e: Etat, debut: string, recetteId: string): Etat {
  return majSemaine(e, debut, (s) => ({
    ...s,
    selection: s.selection.includes(recetteId) ? s.selection.filter((id) => id !== recetteId) : [...s.selection, recetteId],
  }))
}

/** Écarte les suggestions affichées non retenues et en tire de nouvelles. */
export function autresSuggestions(e: Etat, debut: string, affichees: string[], recommencer: boolean): Etat {
  return majSemaine(e, debut, (s) => ({
    ...s,
    graine: nouvelleGraine(),
    ecartees: recommencer ? [] : [...new Set([...s.ecartees, ...affichees.filter((id) => !s.selection.includes(id))])],
  }))
}

export function validerSemaine(e: Etat, debut: string, reglages: Reglages): Etat {
  const parId = new Map(toutesRecettes(e).map((r) => [r.id, r]))
  return majSemaine(e, debut, (s) => {
    const recettes = s.selection.map((id) => parId.get(id)).filter((r): r is Recette => !!r)
    return { ...s, repas: repartirSurLaSemaine(recettes, reglages, s.couverts) }
  })
}

export function modifierChoix(e: Etat, debut: string): Etat {
  return majSemaine(e, debut, (s) => ({ ...s, repas: null, selection: s.repas ? s.repas.map((r) => r.recetteId) : s.selection }))
}

export function deplacer(e: Etat, debut: string, index: number, vers: Creneau): Etat {
  return majSemaine(e, debut, (s) => (s.repas ? { ...s, repas: deplacerRepas(s.repas, index, vers) } : s))
}

export function changerCouvertsRepas(e: Etat, debut: string, index: number, couverts: number): Etat {
  return majSemaine(e, debut, (s) =>
    s.repas ? { ...s, repas: s.repas.map((r, i) => (i === index ? { ...r, couverts } : r)) } : s,
  )
}

// ——— Liste de courses ———

const majListe = (e: Etat, debut: string, f: (l: EtatListe) => EtatListe): Etat => ({
  ...e,
  listes: { ...e.listes, [debut]: f(e.listes[debut] ?? LISTE_VIDE) },
})

const basculer = (liste: string[], id: string) => (liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id])

export function cocherArticle(e: Etat, debut: string, id: string): Etat {
  return majListe(e, debut, (l) => ({ ...l, coches: basculer(l.coches, id) }))
}

export function basculerAchatPlacard(e: Etat, debut: string, id: string): Etat {
  return majListe(e, debut, (l) => ({ ...l, placardAAcheter: basculer(l.placardAAcheter, id) }))
}

export function ajouterArticle(e: Etat, debut: string, libelle: string, rayon: Rayon): Etat {
  const propre = libelle.trim()
  if (!propre) return e
  const avecArticle = majListe(e, debut, (l) => ({
    ...l,
    manuels: [...l.manuels, { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, libelle: propre, rayon, coche: false }],
  }))
  const deja = e.produitsHabituels.some((p) => p.libelle.toLowerCase() === propre.toLowerCase())
  return deja
    ? avecArticle
    : { ...avecArticle, produitsHabituels: [...e.produitsHabituels, { libelle: propre, rayon }].slice(-40) }
}

export function cocherManuel(e: Etat, debut: string, id: string): Etat {
  return majListe(e, debut, (l) => ({ ...l, manuels: l.manuels.map((m) => (m.id === id ? { ...m, coche: !m.coche } : m)) }))
}

export function supprimerManuel(e: Etat, debut: string, id: string): Etat {
  return majListe(e, debut, (l) => ({ ...l, manuels: l.manuels.filter((m) => m.id !== id) }))
}

export function oublierProduitHabituel(e: Etat, libelle: string): Etat {
  return { ...e, produitsHabituels: e.produitsHabituels.filter((p) => p.libelle !== libelle) }
}

/** Retire les ajouts manuels cochés. Les articles des recettes restent cochés. */
export function effacerCoches(e: Etat, debut: string): Etat {
  return majListe(e, debut, (l) => ({ ...l, manuels: l.manuels.filter((m) => !m.coche) }))
}

export function toutDecocher(e: Etat, debut: string): Etat {
  return majListe(e, debut, (l) => ({ ...l, coches: [], manuels: l.manuels.map((m) => ({ ...m, coche: false })) }))
}

// ——— Avis ———

const majAvis = (e: Etat, id: string, f: (a: Avis) => Avis): Etat => ({ ...e, avis: { ...e.avis, [id]: f(e.avis[id] ?? {}) } })

export function noter(e: Etat, id: string, note: Note): Etat {
  return majAvis(e, id, (a) => ({ ...a, note: a.note === note ? undefined : note }))
}

export function basculerFavori(e: Etat, id: string): Etat {
  return majAvis(e, id, (a) => ({ ...a, favori: !a.favori }))
}

// ——— Réglages ———

export function modifierReglages(e: Etat, partiel: Partial<Reglages>): Etat {
  return { ...e, reglages: { ...e.reglages, ...partiel } }
}
