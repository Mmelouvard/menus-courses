import { describe, expect, test } from 'vitest'
import { INGREDIENT_PAR_ID, RECETTES_BASE, TOUS_INGREDIENTS } from './catalogue'
import { LOTS } from './recettes'
import { estViande } from './types'
import { validerIngredient, validerRecette } from './validation'

describe('référentiel des ingrédients', () => {
  test('ingrédients valides', () => {
    expect(TOUS_INGREDIENTS.flatMap(validerIngredient)).toEqual([])
  })
  test('identifiants uniques', () => {
    const ids = TOUS_INGREDIENTS.map((i) => i.id)
    expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([])
  })
})

for (const [nom, lot] of Object.entries(LOTS)) {
  describe(nom, () => {
    test('recettes valides', () => {
      expect(lot.recettes.flatMap((r) => validerRecette(r, INGREDIENT_PAR_ID))).toEqual([])
    })
    test('nouveaux ingrédients valides', () => {
      expect(lot.nouveauxIngredients.flatMap(validerIngredient)).toEqual([])
    })
  })
}

describe('base de recettes complète', () => {
  test('identifiants de recettes uniques', () => {
    const ids = RECETTES_BASE.map((r) => r.id)
    expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([])
  })
  test('au moins 80 recettes', () => {
    expect(RECETTES_BASE.length).toBeGreaterThanOrEqual(80)
  })
  test('au moins la moitié sans viande', () => {
    const sansViande = RECETTES_BASE.filter((r) => !estViande(r)).length
    expect(sansViande * 2).toBeGreaterThanOrEqual(RECETTES_BASE.length)
  })
})
