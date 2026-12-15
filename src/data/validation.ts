import { RAYONS } from './rayons'
import type { Feculent, Ingredient, Proteine, Recette } from './types'
import { VIANDES, POISSONS } from './types'

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
const PROTEINES: Proteine[] = [
  'boeuf', 'veau', 'agneau', 'porc', 'volaille', 'poisson', 'fruits-de-mer', 'oeufs', 'legumineuses', 'fromage', 'vegetal',
]
const FECULENTS: Feculent[] = ['pates', 'riz', 'pommes-de-terre', 'semoule', 'pain', 'cereales', 'legumineuses', 'aucun']
const UNITES_BASE = ['g', 'ml', 'piece']

/** Ingrédients qui sont de la viande, même hors du rayon boucherie. */
const CHARCUTERIE = ['lardons', 'jambon-blanc', 'jambon-cru', 'chorizo', 'chair-a-saucisse', 'mortadelle', 'bacon']

export function contientViande(ing: Ingredient): boolean {
  return ing.rayon === 'boucherie' || CHARCUTERIE.includes(ing.id)
}

export function contientPoisson(ing: Ingredient): boolean {
  return ing.rayon === 'poissonnerie' || ing.id === 'thon'
}

export function validerIngredient(ing: Ingredient): string[] {
  const e: string[] = []
  const p = `ingrédient « ${ing.id} »`
  if (!ID.test(ing.id)) e.push(`${p} : identifiant invalide (minuscules et tirets)`)
  if (!ing.nom?.trim()) e.push(`${p} : nom manquant`)
  if (!(ing.rayon in RAYONS)) e.push(`${p} : rayon inconnu « ${ing.rayon} »`)
  if (!UNITES_BASE.includes(ing.unite)) e.push(`${p} : unité « ${ing.unite} » invalide (g, ml ou piece)`)
  if (ing.libellePiece && ing.unite !== 'piece') e.push(`${p} : libellePiece n'a de sens que pour unite = 'piece'`)
  if (ing.conditionnement && !(ing.conditionnement.quantite > 0)) e.push(`${p} : conditionnement.quantite doit être > 0`)
  if (ing.saison?.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) e.push(`${p} : mois de saison hors 1-12`)
  return e
}

export function validerRecette(r: Recette, ingredients: ReadonlyMap<string, Ingredient>): string[] {
  const e: string[] = []
  const p = `recette « ${r.id} »`
  if (!ID.test(r.id)) e.push(`${p} : identifiant invalide (minuscules et tirets)`)
  if (!r.titre?.trim()) e.push(`${p} : titre manquant`)
  if (!r.emoji?.trim()) e.push(`${p} : emoji manquant`)
  if (r.portions !== 2) e.push(`${p} : les recettes de départ sont données pour 2 personnes (portions = 2)`)
  if (!Number.isInteger(r.tempsPreparation) || r.tempsPreparation <= 0) e.push(`${p} : tempsPreparation invalide`)
  if (!Number.isInteger(r.tempsCuisson) || r.tempsCuisson < 0) e.push(`${p} : tempsCuisson invalide`)
  if (![1, 2, 3].includes(r.prix)) e.push(`${p} : prix doit valoir 1, 2 ou 3`)
  if (!PROTEINES.includes(r.proteine)) e.push(`${p} : proteine inconnue « ${r.proteine} »`)
  if (!FECULENTS.includes(r.feculent)) e.push(`${p} : feculent inconnu « ${r.feculent} »`)
  if (!Array.isArray(r.etapes) || r.etapes.length < 3) e.push(`${p} : au moins 3 étapes attendues`)
  else if (r.etapes.some((s) => !s?.trim())) e.push(`${p} : étape vide`)
  if (!Array.isArray(r.ingredients) || r.ingredients.length < 3) e.push(`${p} : au moins 3 ingrédients attendus`)

  const vus = new Set<string>()
  let viande = false
  let poisson = false
  for (const ir of r.ingredients ?? []) {
    const ing = ingredients.get(ir.id)
    if (!ing) {
      e.push(`${p} : ingrédient inconnu « ${ir.id} » (à ajouter dans nouveauxIngredients)`)
      continue
    }
    if (vus.has(ir.id)) e.push(`${p} : ingrédient « ${ir.id} » présent deux fois`)
    vus.add(ir.id)
    if (!(ir.quantite > 0)) e.push(`${p} : quantité invalide pour « ${ir.id} »`)
    const uniteOk =
      ir.unite === ing.unite || (['cas', 'cac', 'pincee'].includes(ir.unite) && ing.unite !== 'piece')
    if (!uniteOk) {
      e.push(
        `${p} : unité « ${ir.unite} » interdite pour « ${ir.id} » (unité de base : ${ing.unite}` +
          (ing.unite === 'piece' ? ')' : ', ou cas / cac / pincee)'),
      )
    }
    if (contientViande(ing)) viande = true
    if (contientPoisson(ing)) poisson = true
  }
  if (viande && !VIANDES.includes(r.proteine)) {
    e.push(`${p} : contient de la viande mais proteine = « ${r.proteine} » (la règle « viande 3 fois max » serait faussée)`)
  }
  if (VIANDES.includes(r.proteine) && !viande) e.push(`${p} : proteine = viande mais aucun ingrédient carné`)
  if (POISSONS.includes(r.proteine) && !poisson) e.push(`${p} : proteine = poisson mais aucun poisson ni fruit de mer`)
  return e
}
