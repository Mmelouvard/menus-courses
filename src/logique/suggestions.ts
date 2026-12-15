import type { Feculent, Ingredient, Recette } from '../data/types'
import { estPoisson, estViande, tempsTotal } from '../data/types'
import { ecartSemaines } from './dates'
import type { Avis, Reglages, Semaine } from './etat'

export interface Contexte {
  recettes: Recette[]
  ingredients: ReadonlyMap<string, Ingredient>
  reglages: Reglages
  avis: Record<string, Avis>
  /** Recettes au menu d'une autre semaine trop proche (règle « pas de répétition »). */
  recentes: ReadonlySet<string>
  /** Mois de la semaine planifiée (1-12), pour la saison. */
  mois: number
}

/** Générateur pseudo-aléatoire reproductible (mulberry32) : même graine, mêmes suggestions. */
export function aleatoire(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function estLongue(r: Recette, reglages: Reglages): boolean {
  return tempsTotal(r) > reglages.tempsMaxSemaine
}

/** Recettes au menu des autres semaines validées, à moins de `semainesSansRepetition` semaines. */
export function recettesRecentes(
  semaines: Record<string, Semaine>,
  debut: string,
  semainesSansRepetition: number,
): Set<string> {
  const ids = new Set<string>()
  for (const s of Object.values(semaines)) {
    if (s.debut === debut || !s.repas) continue
    if (Math.abs(ecartSemaines(debut, s.debut)) < semainesSansRepetition) s.repas.forEach((r) => ids.add(r.recetteId))
  }
  return ids
}

/** Pourquoi une recette ne peut pas être proposée (null si elle peut l'être). */
export function raisonExclusion(r: Recette, ctx: Contexte): string | null {
  const exclu = r.ingredients.find((i) => ctx.reglages.alimentsExclus.includes(i.id))
  if (exclu) return `Contient ${ctx.ingredients.get(exclu.id)?.nom.toLowerCase() ?? exclu.id}`
  const note = ctx.avis[r.id]?.note
  if (note !== undefined && note <= 2) return 'Mal notée'
  if (ctx.recentes.has(r.id)) return 'Déjà au menu récemment'
  if (ctx.reglages.maxRepasLongs === 0 && estLongue(r, ctx.reglages)) return 'Trop longue'
  return null
}

/**
 * Adéquation à la saison, de -1 (hors saison) à 1 (tout est de saison).
 * Seuls les produits frais saisonniers comptent ; 0 si la recette n'en contient pas.
 */
export function scoreSaison(r: Recette, ingredients: ReadonlyMap<string, Ingredient>, mois: number): number {
  let dedans = 0
  let dehors = 0
  for (const ir of r.ingredients) {
    const saison = ingredients.get(ir.id)?.saison
    if (!saison) continue
    if (saison.includes(mois)) dedans++
    else dehors++
  }
  const total = dedans + dehors
  if (total === 0) return 0
  return Math.max(-1, Math.min(1, (dedans - 2 * dehors) / total))
}

export function estDeSaison(r: Recette, ingredients: ReadonlyMap<string, Ingredient>, mois: number): boolean {
  return scoreSaison(r, ingredients, mois) > 0.5
}

/** Intérêt d'une recette pour la semaine (hors part aléatoire). */
export function scoreRecette(r: Recette, ctx: Contexte): number {
  let s = 1.2 * scoreSaison(r, ctx.ingredients, ctx.mois)
  const avis = ctx.avis[r.id]
  if (avis?.favori) s += 0.7
  if (avis?.note === 5) s += 0.5
  if (avis?.note === 4) s += 0.25
  if (r.prix === 1) s += 0.15
  if (r.prix === 3) s -= 0.25
  return s
}

type Famille = 'viande' | 'poisson' | 'vegetarien'

export function famille(r: Recette): Famille {
  return estViande(r) ? 'viande' : estPoisson(r) ? 'poisson' : 'vegetarien'
}

export interface OptionsSuggestions {
  nb: number
  graine: number
  /** Recettes à ne pas proposer (déjà cochées, déjà écartées). */
  exclure: ReadonlySet<string>
}

/**
 * Tire des suggestions variées : les mieux notées et de saison d'abord, avec une part de hasard,
 * au moins quelques poissons et plats végétariens, pas trop de viande, de plats longs ou chers,
 * et pas toujours le même féculent ni la même protéine.
 */
export function genererSuggestions(ctx: Contexte, opts: OptionsSuggestions): Recette[] {
  const hasard = aleatoire(opts.graine)
  const candidates = ctx.recettes
    .filter((r) => !opts.exclure.has(r.id) && raisonExclusion(r, ctx) === null)
    .map((r) => ({ r, score: scoreRecette(r, ctx) + hasard() * 1.0 }))
    .sort((a, b) => b.score - a.score)
    .map((c) => c.r)

  const nb = opts.nb
  const max = {
    viande: Math.ceil(nb * 0.4),
    longues: Math.max(ctx.reglages.maxRepasLongs + 1, 2),
    cheres: 3,
    parProteine: 3,
    parFeculent: Math.ceil(nb / 3),
  }
  const choisies: Recette[] = []
  const compte = (pred: (r: Recette) => boolean) => choisies.filter(pred).length
  /** Niveau 2 : toutes les limites ; 1 : sans les limites de variété ; 0 : aucune limite. */
  const respecteMaxima = (r: Recette, niveau: 0 | 1 | 2) =>
    niveau === 0 ||
    ((famille(r) !== 'viande' || compte((c) => famille(c) === 'viande') < max.viande) &&
      (!estLongue(r, ctx.reglages) || compte((c) => estLongue(c, ctx.reglages)) < max.longues) &&
      (r.prix !== 3 || compte((c) => c.prix === 3) < max.cheres) &&
      (niveau === 1 ||
        (compte((c) => c.proteine === r.proteine) < max.parProteine &&
          (r.feculent === 'aucun' || compte((c) => c.feculent === r.feculent) < max.parFeculent))))

  const prendre = (pred: (r: Recette) => boolean, combien: number, niveau: 0 | 1 | 2) => {
    for (const r of candidates) {
      if (combien <= 0 || choisies.length >= nb) return
      if (choisies.includes(r) || !pred(r) || !respecteMaxima(r, niveau)) continue
      choisies.push(r)
      combien--
    }
  }

  // 1. Minimums : quelques poissons et plats végétariens.
  prendre((r) => famille(r) === 'poisson', Math.round(nb * 0.15), 2)
  prendre((r) => famille(r) === 'vegetarien', Math.round(nb * 0.3), 2)
  // 2. Le reste par ordre d'intérêt, en respectant toutes les limites…
  prendre(() => true, nb, 2)
  // 3. …puis en relâchant la variété, et en dernier recours toutes les limites.
  prendre(() => true, nb, 1)
  prendre(() => true, nb, 0)
  return choisies
}

export interface Bilan {
  nb: number
  viande: number
  poisson: number
  longues: number
  cheres: number
  feculents: Partial<Record<Feculent, number>>
  /** Préférences non respectées (non bloquant). */
  alertes: string[]
}

const NOM_FECULENT: Record<Feculent, string> = {
  pates: 'des pâtes',
  riz: 'du riz',
  'pommes-de-terre': 'des pommes de terre',
  semoule: 'de la semoule',
  pain: 'du pain',
  cereales: 'des céréales',
  legumineuses: 'des légumineuses',
  aucun: '',
}

export function bilanSelection(selection: Recette[], reglages: Reglages, nbRepas: number): Bilan {
  const feculents: Partial<Record<Feculent, number>> = {}
  for (const r of selection) feculents[r.feculent] = (feculents[r.feculent] ?? 0) + 1
  const bilan: Bilan = {
    nb: selection.length,
    viande: selection.filter(estViande).length,
    poisson: selection.filter(estPoisson).length,
    longues: selection.filter((r) => estLongue(r, reglages)).length,
    cheres: selection.filter((r) => r.prix === 3).length,
    feculents,
    alertes: [],
  }
  if (bilan.cheres > reglages.maxPrixEleve) bilan.alertes.push(`${bilan.cheres} recettes €€€ (conseillé : ${reglages.maxPrixEleve} au plus)`)
  for (const [f, n] of Object.entries(feculents) as [Feculent, number][]) {
    if (f !== 'aucun' && n >= 3) bilan.alertes.push(`${n} fois ${NOM_FECULENT[f]}`)
  }
  if (selection.length === nbRepas && nbRepas >= 4 && bilan.poisson === 0) bilan.alertes.push('Pas de poisson cette semaine')
  return bilan
}

/** Pourquoi on ne peut pas cocher cette recette en plus de la sélection (null si possible). */
export function raisonBlocage(r: Recette, selection: Recette[], reglages: Reglages, nbRepas: number): string | null {
  if (selection.some((s) => s.id === r.id)) return null
  if (selection.length >= nbRepas) return 'Semaine complète'
  if (estViande(r) && selection.filter(estViande).length >= reglages.maxViande) {
    return `Déjà ${reglages.maxViande} repas avec viande`
  }
  if (estLongue(r, reglages) && selection.filter((s) => estLongue(s, reglages)).length >= reglages.maxRepasLongs) {
    return `Déjà ${reglages.maxRepasLongs} repas longs`
  }
  return null
}
