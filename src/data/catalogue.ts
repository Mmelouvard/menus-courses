import { INGREDIENTS } from './ingredients'
import { LOTS } from './recettes'
import type { Ingredient, Recette } from './types'

/** Tous les ingrédients connus : référentiel + ingrédients ajoutés par les lots de recettes. */
export const TOUS_INGREDIENTS: Ingredient[] = [
  ...INGREDIENTS,
  ...Object.values(LOTS).flatMap((lot) => lot.nouveauxIngredients),
]

export const INGREDIENT_PAR_ID: ReadonlyMap<string, Ingredient> = new Map(TOUS_INGREDIENTS.map((i) => [i.id, i]))

/** Les recettes de départ fournies avec l'appli. */
export const RECETTES_BASE: Recette[] = Object.values(LOTS).flatMap((lot) => lot.recettes)
