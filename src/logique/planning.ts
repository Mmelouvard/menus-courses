import type { Recette } from '../data/types'
import type { Creneau, RepasPlanifie, Reglages } from './etat'
import { estLongue } from './suggestions'

const c = (jour: number, moment: Creneau['moment']): Creneau => ({ jour, moment })

/** Créneaux du week-end, dans l'ordre où on y place les plats longs. */
const WEEKEND: Creneau[] = [c(5, 'soir'), c(6, 'midi'), c(6, 'soir'), c(5, 'midi')]
/** Ordre de remplissage pour les autres plats : soirs de semaine, puis week-end, puis midis de semaine. */
const ORDRE: Creneau[] = [
  c(0, 'soir'), c(1, 'soir'), c(2, 'soir'), c(3, 'soir'), c(4, 'soir'),
  c(5, 'soir'), c(6, 'soir'), c(6, 'midi'), c(5, 'midi'),
  c(0, 'midi'), c(1, 'midi'), c(2, 'midi'), c(3, 'midi'), c(4, 'midi'),
]

export const estWeekend = (cr: Creneau) => cr.jour >= 5

const meme = (a: Creneau, b: Creneau) => a.jour === b.jour && a.moment === b.moment
const rang = (cr: Creneau) => cr.jour * 2 + (cr.moment === 'midi' ? 0 : 1)

/** Range des repas dans l'ordre de la semaine. */
export function trierRepas<T extends Creneau>(repas: T[]): T[] {
  return [...repas].sort((a, b) => rang(a) - rang(b))
}

/** Répartit les recettes choisies sur la semaine : les plats longs au week-end, les autres en semaine. */
export function repartirSurLaSemaine(recettes: Recette[], reglages: Reglages, couverts: number): RepasPlanifie[] {
  const libres = [...ORDRE]
  const repas: RepasPlanifie[] = []
  const placer = (r: Recette, preferes: Creneau[]) => {
    const cr = preferes.find((p) => libres.some((l) => meme(l, p))) ?? libres[0]
    if (!cr) return
    libres.splice(libres.findIndex((l) => meme(l, cr)), 1)
    repas.push({ recetteId: r.id, couverts, jour: cr.jour, moment: cr.moment })
  }
  const longues = recettes.filter((r) => estLongue(r, reglages))
  longues.forEach((r) => placer(r, WEEKEND))
  recettes.filter((r) => !longues.includes(r)).forEach((r) => placer(r, ORDRE))
  return trierRepas(repas)
}

/** Déplace le repas n° `index` vers un créneau ; s'il est occupé, les deux repas échangent leur place. */
export function deplacerRepas(repas: RepasPlanifie[], index: number, vers: Creneau): RepasPlanifie[] {
  const source = repas[index]
  if (!source) return repas
  return trierRepas(
    repas.map((r, i) => {
      if (i === index) return { ...r, jour: vers.jour, moment: vers.moment }
      if (meme(r, vers)) return { ...r, jour: source.jour, moment: source.moment }
      return r
    }),
  )
}

/** Un plat long placé un jour de semaine. */
export function tropLongPourLeCreneau(r: Recette, cr: Creneau, reglages: Reglages): boolean {
  return !estWeekend(cr) && estLongue(r, reglages)
}

export const TOUS_LES_CRENEAUX: Creneau[] = trierRepas(ORDRE)
