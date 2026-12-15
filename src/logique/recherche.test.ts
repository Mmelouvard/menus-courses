import { describe, expect, test } from 'vitest'
import type { Ingredient, Recette } from '../data/types'
import { chercherRecettes, contient, type ContexteRecherche } from './recherche'

const ing = (id: string, nom: string, rayon: Ingredient['rayon'] = 'autre'): Ingredient => ({ id, nom, rayon, unite: 'g' })
const ingredients = new Map(
  [ing('poulet', 'Blanc de poulet', 'boucherie'), ing('riz', 'Riz'), ing('curry', 'Curry en poudre'), ing('oeuf', 'Œuf'), ing('saumon', 'Saumon', 'poissonnerie')].map((i) => [i.id, i]),
)
const recette = (id: string, titre: string, ids: string[], proteine: Recette['proteine'], minutes = 30): Recette => ({
  id,
  titre,
  emoji: '🍽',
  portions: 2,
  tempsPreparation: minutes,
  tempsCuisson: 0,
  prix: 1,
  proteine,
  feculent: 'riz',
  ingredients: ids.map((i) => ({ id: i, quantite: 1, unite: 'g' })),
  etapes: [],
})
const recettes = [
  recette('a', 'Poulet au curry et riz', ['poulet', 'riz', 'curry'], 'volaille'),
  recette('b', 'Riz sauté à l’œuf', ['riz', 'oeuf'], 'oeufs', 20),
  recette('c', 'Saumon et riz', ['saumon', 'riz'], 'poisson', 40),
  recette('d', 'Bowl épicé', ['riz', 'curry', 'oeuf'], 'oeufs'),
]
const ctx: ContexteRecherche = { etat: { avis: { c: { favori: true } }, recettesPerso: [] }, ingredients, deSaison: () => true }
const ids = (l: Recette[]) => l.map((r) => r.id)

describe('recherche de recettes', () => {
  test('par titre ou par ingrédient, titres d’abord', () => {
    expect(ids(chercherRecettes(recettes, 'curry', 'toutes', ctx))).toEqual(['a', 'd'])
    expect(ids(chercherRecettes(recettes, 'oeuf', 'toutes', ctx))).toEqual(['b', 'd']) // accents ignorés, « Œuf » trouvé
    expect(ids(chercherRecettes(recettes, 'riz poulet', 'toutes', ctx))).toEqual(['a'])
    expect(ids(chercherRecettes(recettes, 'riz', 'toutes', ctx))).toEqual(['a', 'b', 'c', 'd']) // « Bowl épicé » : riz dans les ingrédients seulement
  })
  test('filtres', () => {
    expect(ids(chercherRecettes(recettes, '', 'vegetarien', ctx))).toEqual(['d', 'b'])
    expect(ids(chercherRecettes(recettes, '', 'favoris', ctx))).toEqual(['c'])
    expect(ids(chercherRecettes(recettes, 'riz', 'rapide', ctx))).toEqual(['a', 'b', 'd']) // 30 min ou moins
    expect(ids(chercherRecettes(recettes, '', 'viande', ctx))).toEqual(['a'])
  })
  test('contient', () => {
    expect(contient('Crème brûlée', ' creme ')).toBe(true)
    expect(contient('Bœuf', 'boeuf')).toBe(true)
    expect(contient('Œuf mollet', 'oeuf')).toBe(true)
  })
})
