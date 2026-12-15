import type { Correspondance } from '../data/nutrition'
import type { Ingredient, IngredientRecette, Nutriments, Recette } from '../data/types'
import type { Activite, EntreeJournal, ObjectifPoids, Profil, Sexe } from './etat'
import { enUniteBase } from './quantites'

// Calories : valeurs d'une recette, objectif du jour, totaux du journal (fonctions pures).

export const ZERO: Nutriments = { kcal: 0, proteines: 0, glucides: 0, lipides: 0 }

export function fois(n: Nutriments, f: number): Nutriments {
  return { kcal: n.kcal * f, proteines: n.proteines * f, glucides: n.glucides * f, lipides: n.lipides * f }
}

export function somme(liste: Nutriments[]): Nutriments {
  return liste.reduce(
    (a, n) => ({ kcal: a.kcal + n.kcal, proteines: a.proteines + n.proteines, glucides: a.glucides + n.glucides, lipides: a.lipides + n.lipides }),
    ZERO,
  )
}

/** Grammes d'un ingrédient de recette ; null si on ne sait pas les calculer (poids d'une pièce inconnu). */
export function grammes(ir: IngredientRecette, ing: Ingredient, c: Correspondance): number | null {
  const q = enUniteBase(ir) * (c.comestible ?? 1)
  if (ing.unite === 'g') return q
  if (ing.unite === 'ml') return q * (c.densite ?? 1)
  return c.g ? q * c.g : null
}

/** Une friture n'absorbe qu'une partie de son huile (environ 15 %). */
export const PART_HUILE_FRITURE = 0.15
const pourLaFriture = (ir: IngredientRecette) => /friture/i.test(ir.precision ?? '')

export interface SourcesNutrition {
  ingredients: ReadonlyMap<string, Ingredient>
  correspondances: Readonly<Record<string, Correspondance>>
  valeurs: (code: string) => Nutriments | undefined
}

export interface NutritionRecette {
  /** Valeurs pour une part (recette.portions parts). */
  parPart: Nutriments
  /** Noms des ingrédients sans valeurs connues (le total est alors sous-estimé). */
  manquants: string[]
}

export function nutritionRecette(r: Recette, s: SourcesNutrition): NutritionRecette {
  const manquants: string[] = []
  const parts: Nutriments[] = []
  for (const ir of r.ingredients) {
    const ing = s.ingredients.get(ir.id)
    const c = s.correspondances[ir.id]
    if (!ing) continue
    if (c && c.ciqual === null) continue // négligeable
    const v = c?.ciqual ? s.valeurs(c.ciqual) : undefined
    const g = c && v ? grammes(ir, ing, c) : null
    if (!v || g === null || !(ir.quantite > 0)) {
      manquants.push(ing.nom)
      continue
    }
    parts.push(fois(v, (g / 100) * (pourLaFriture(ir) ? PART_HUILE_FRITURE : 1)))
  }
  return { parPart: fois(somme(parts), 1 / r.portions), manquants }
}

// ——— Objectif du jour ———

export const ACTIVITES: [Activite, string, string, number][] = [
  ['sedentaire', 'Sédentaire', 'Travail assis, peu de marche', 1.2],
  ['leger', 'Peu actif', 'Marche régulière ou sport 1 à 2 fois par semaine', 1.375],
  ['modere', 'Actif', 'Sport 3 à 5 fois par semaine, ou métier debout', 1.55],
  ['actif', 'Très actif', 'Sport presque tous les jours', 1.725],
  ['tres-actif', 'Sportif intense', 'Entraînement soutenu ou métier physique', 1.9],
]

export const OBJECTIFS_POIDS: [ObjectifPoids, string, number][] = [
  ['perdre', 'Perdre du poids', 0.85],
  ['maintenir', 'Garder mon poids', 1],
  ['prendre', 'Prendre du poids', 1.1],
]

/** Part des calories apportée par chaque macronutriment (dans les fourchettes conseillées par l'ANSES). */
export const REPARTITION = { proteines: 0.2, glucides: 0.45, lipides: 0.35 }
const KCAL_PAR_G = { proteines: 4, glucides: 4, lipides: 9 }
const PLANCHER: Record<Sexe, number> = { femme: 1200, homme: 1500 }

/** Métabolisme de base (formule de Mifflin-St Jeor), en kcal par jour. */
export function metabolismeDeBase(p: Pick<Profil, 'sexe' | 'poidsKg' | 'tailleCm' | 'anneeNaissance'>, annee: number): number {
  const age = annee - p.anneeNaissance
  return 10 * p.poidsKg + 6.25 * p.tailleCm - 5 * age + (p.sexe === 'homme' ? 5 : -161)
}

export interface Objectifs extends Nutriments {
  /** Dépense estimée de la journée (métabolisme × activité). */
  depense: number
  /** true si l'objectif vient du calcul, false s'il a été saisi à la main. */
  calcule: boolean
}

export function objectifs(p: Profil, annee: number): Objectifs {
  const facteur = ACTIVITES.find(([a]) => a === p.activite)?.[3] ?? 1.2
  const ajustement = OBJECTIFS_POIDS.find(([o]) => o === p.objectif)?.[2] ?? 1
  const depense = metabolismeDeBase(p, annee) * facteur
  const calcule = Math.max(PLANCHER[p.sexe], Math.round((depense * ajustement) / 10) * 10)
  const kcal = p.kcalPerso && p.kcalPerso > 0 ? p.kcalPerso : calcule
  return {
    kcal,
    proteines: Math.round((kcal * REPARTITION.proteines) / KCAL_PAR_G.proteines),
    glucides: Math.round((kcal * REPARTITION.glucides) / KCAL_PAR_G.glucides),
    lipides: Math.round((kcal * REPARTITION.lipides) / KCAL_PAR_G.lipides),
    depense: Math.round(depense),
    calcule: !(p.kcalPerso && p.kcalPerso > 0),
  }
}

// ——— Journal ———

export function nutrimentsEntree(e: EntreeJournal): Nutriments {
  return fois(e.pour, e.unite === 'g' ? e.quantite / 100 : e.quantite)
}

export function totalEntrees(entrees: EntreeJournal[]): Nutriments {
  return somme(entrees.map(nutrimentsEntree))
}

export function formaterQuantiteEntree(e: Pick<EntreeJournal, 'quantite' | 'unite'>): string {
  if (e.unite === 'g') return `${Math.round(e.quantite)} g`
  const q = Number.isInteger(e.quantite) ? String(e.quantite) : e.quantite.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  return `${q} part${e.quantite > 1 ? 's' : ''}`
}
