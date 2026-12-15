import type { Ingredient, Recette } from '../data/types'
import { estPoisson, estViande, tempsTotal } from '../data/types'
import type { Etat } from './etat'

// Recherche de recettes par nom ou ingrédient, et filtres rapides (écran Recettes et choix du menu).

export const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')

export function contient(texte: string, recherche: string): boolean {
  return normaliser(texte).includes(normaliser(recherche.trim()))
}

export type Filtre = 'toutes' | 'favoris' | 'perso' | 'vegetarien' | 'poisson' | 'viande' | 'rapide' | 'saison' | 'blender'

export const FILTRES: [Filtre, string][] = [
  ['toutes', 'Toutes'],
  ['favoris', '❤️ Favoris'],
  ['perso', '📝 Mes recettes'],
  ['saison', '🍃 De saison'],
  ['rapide', '⚡ Rapide'],
  ['blender', '🥣 Au blender'],
  ['vegetarien', '🥗 Végé'],
  ['poisson', '🐟 Poisson'],
  ['viande', '🥩 Viande'],
]

export interface ContexteRecherche {
  etat: Pick<Etat, 'avis' | 'recettesPerso'>
  ingredients: ReadonlyMap<string, Ingredient>
  /** Recette de saison ce mois-ci (pour le filtre « De saison »). */
  deSaison: (r: Recette) => boolean
}

export function garderSelonFiltre(r: Recette, filtre: Filtre, ctx: ContexteRecherche): boolean {
  switch (filtre) {
    case 'favoris':
      return !!ctx.etat.avis[r.id]?.favori
    case 'perso':
      return ctx.etat.recettesPerso.some((p) => p.id === r.id)
    case 'vegetarien':
      return !estViande(r) && !estPoisson(r)
    case 'poisson':
      return estPoisson(r)
    case 'viande':
      return estViande(r)
    case 'blender':
      return !!r.tags?.includes('blender')
    case 'rapide':
      return tempsTotal(r) > 0 && tempsTotal(r) <= 30 // 0 : temps pas encore indiqué
    case 'saison':
      return ctx.deSaison(r)
    default:
      return true
  }
}

/**
 * Recettes qui correspondent à la recherche (chaque mot dans le titre ou dans un ingrédient) et au filtre.
 * En tête, celles dont le titre contient toute la recherche ; puis ordre alphabétique.
 */
export function chercherRecettes(recettes: readonly Recette[], texte: string, filtre: Filtre, ctx: ContexteRecherche): Recette[] {
  const mots = normaliser(texte.trim()).split(/\s+/).filter(Boolean)
  const textes = (r: Recette) => [r.titre, ...r.ingredients.map((i) => ctx.ingredients.get(i.id)?.nom ?? '')].map(normaliser)
  return recettes
    .filter((r) => garderSelonFiltre(r, filtre, ctx))
    .map((r) => ({ r, t: textes(r) }))
    .filter(({ t }) => mots.every((m) => t.some((x) => x.includes(m))))
    .map(({ r, t }) => ({ r, titre: mots.every((m) => t[0].includes(m)) ? 0 : 1 }))
    .sort((a, b) => a.titre - b.titre || a.r.titre.localeCompare(b.r.titre, 'fr'))
    .map(({ r }) => r)
}
