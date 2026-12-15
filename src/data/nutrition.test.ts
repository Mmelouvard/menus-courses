import { describe, expect, test } from 'vitest'
import { INGREDIENT_PAR_ID, RECETTES_BASE, TOUS_INGREDIENTS } from './catalogue'
import { CORRESPONDANCES, valeursCiqual } from './nutrition'
import { nutritionRecette } from '../logique/nutrition'

describe('valeurs nutritionnelles des ingrédients', () => {
  test('chaque ingrédient est relié à un aliment Ciqual (ou déclaré négligeable)', () => {
    expect(TOUS_INGREDIENTS.filter((i) => !CORRESPONDANCES[i.id]).map((i) => i.id)).toEqual([])
    expect(Object.keys(CORRESPONDANCES).filter((id) => !INGREDIENT_PAR_ID.has(id))).toEqual([])
  })

  test('les codes cités existent dans nutrition-valeurs.json', () => {
    const absents = Object.entries(CORRESPONDANCES).filter(([, c]) => c.ciqual && !valeursCiqual(c.ciqual))
    expect(absents.map(([id]) => id)).toEqual([])
  })

  test('les ingrédients comptés à la pièce ont un poids', () => {
    const sansPoids = TOUS_INGREDIENTS.filter((i) => i.unite === 'piece' && CORRESPONDANCES[i.id]?.ciqual && !CORRESPONDANCES[i.id].g)
    expect(sansPoids.map((i) => i.id)).toEqual([])
  })

  test('toutes les recettes de départ ont des calories vraisemblables', () => {
    const s = { ingredients: INGREDIENT_PAR_ID, correspondances: CORRESPONDANCES, valeurs: valeursCiqual }
    const horsLimites = RECETTES_BASE.map((r) => ({ id: r.id, ...nutritionRecette(r, s) })).filter(
      (x) => x.manquants.length > 0 || x.parPart.kcal < 300 || x.parPart.kcal > 1500,
    )
    expect(horsLimites.map((x) => `${x.id} ${Math.round(x.parPart.kcal)} kcal ${x.manquants.join(',')}`)).toEqual([])
  })
})
