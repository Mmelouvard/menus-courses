import { ajouterJours, isoDuJour, jourDeLaSemaine, lundiDuJour } from './dates'
import type { EntreeJournal, Etat, MomentJournal, Profil, RepasPlanifie } from './etat'

// Journal des calories et profils (fonctions pures, appelées via modifier(e => action(e, …))).

/** Le journal garde deux mois d'historique : au-delà, les données à synchroniser grossiraient trop. */
export const CONSERVATION_JOURS = 60

export const MOMENTS: [MomentJournal, string][] = [
  ['petit-dejeuner', 'Petit-déjeuner'],
  ['dejeuner', 'Déjeuner'],
  ['diner', 'Dîner'],
  ['collation', 'Collations'],
]

export const nouvelId = (prefixe: string) => `${prefixe}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function entreesDuJour(e: Etat, date: string, profilId: string): EntreeJournal[] {
  return e.journal[date]?.[profilId] ?? []
}

const majJour = (e: Etat, date: string, profilId: string, f: (l: EntreeJournal[]) => EntreeJournal[]): Etat => ({
  ...e,
  journal: { ...e.journal, [date]: { ...e.journal[date], [profilId]: f(entreesDuJour(e, date, profilId)) } },
})

/** Retire les journées plus anciennes que la durée de conservation. */
export function oublierAnciennes(e: Etat, aujourdhui: string = isoDuJour()): Etat {
  const limite = ajouterJours(aujourdhui, -CONSERVATION_JOURS)
  const dates = Object.keys(e.journal)
  if (!dates.some((d) => d < limite)) return e
  return { ...e, journal: Object.fromEntries(Object.entries(e.journal).filter(([d]) => d >= limite)) }
}

export function ajouterEntree(
  e: Etat,
  date: string,
  profilId: string,
  entree: Omit<EntreeJournal, 'id'>,
  aujourdhui: string = isoDuJour(),
): Etat {
  // Valeurs arrondies au dixième : le journal est synchronisé en entier à chaque changement.
  const r = (n: number) => Math.round(n * 10) / 10
  const { kcal, proteines, glucides, lipides } = entree.pour
  const avecId: EntreeJournal = {
    ...entree,
    quantite: r(entree.quantite),
    pour: { kcal: r(kcal), proteines: r(proteines), glucides: r(glucides), lipides: r(lipides) },
    id: nouvelId('e'),
  }
  return oublierAnciennes(majJour(e, date, profilId, (l) => [...l, avecId]), aujourdhui)
}

export function modifierEntree(
  e: Etat,
  date: string,
  profilId: string,
  id: string,
  partiel: Partial<Pick<EntreeJournal, 'quantite' | 'moment'>>,
): Etat {
  return majJour(e, date, profilId, (l) => l.map((x) => (x.id === id ? { ...x, ...partiel } : x)))
}

export function supprimerEntree(e: Etat, date: string, profilId: string, id: string): Etat {
  return majJour(e, date, profilId, (l) => l.filter((x) => x.id !== id))
}

export function enregistrerProfil(e: Etat, p: Profil): Etat {
  const existe = e.profils.some((x) => x.id === p.id)
  return { ...e, profils: existe ? e.profils.map((x) => (x.id === p.id ? p : x)) : [...e.profils, p] }
}

/** Supprime un profil et tout son journal. */
export function supprimerProfil(e: Etat, id: string): Etat {
  const journal = Object.fromEntries(
    Object.entries(e.journal)
      .map(([d, parProfil]) => {
        const copie = { ...parProfil }
        delete copie[id]
        return [d, copie] as const
      })
      .filter(([, parProfil]) => Object.keys(parProfil).length > 0),
  )
  return { ...e, profils: e.profils.filter((p) => p.id !== id), journal }
}

/** Derniers aliments notés par une personne, sans doublon, du plus récent au plus ancien. */
export function recents(e: Etat, profilId: string, limite = 15): EntreeJournal[] {
  const vus = new Set<string>()
  const resultat: EntreeJournal[] = []
  for (const date of Object.keys(e.journal).sort().reverse()) {
    for (const x of [...entreesDuJour(e, date, profilId)].reverse()) {
      const cle = `${x.source.type}:${x.source.id}`
      if (vus.has(cle)) continue
      vus.add(cle)
      resultat.push(x)
      if (resultat.length >= limite) return resultat
    }
  }
  return resultat
}

/** Repas du menu prévus ce jour-là (midi → déjeuner, soir → dîner). */
export function repasPrevus(e: Etat, date: string): (RepasPlanifie & { momentJournal: MomentJournal })[] {
  const jour = jourDeLaSemaine(date)
  return (e.semaines[lundiDuJour(date)]?.repas ?? [])
    .filter((r) => r.jour === jour)
    .map((r) => ({ ...r, momentJournal: r.moment === 'midi' ? 'dejeuner' : 'diner' }))
}

/** Moment proposé par défaut selon l'heure. */
export function momentSelonHeure(heure: number = new Date().getHours()): MomentJournal {
  if (heure < 10) return 'petit-dejeuner'
  if (heure < 15) return 'dejeuner'
  if (heure >= 18) return 'diner'
  return 'collation'
}
