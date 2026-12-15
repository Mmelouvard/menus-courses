import { TOUS_INGREDIENTS } from '../data/catalogue'
import type { Feculent, Ingredient, Proteine, Recette } from '../data/types'
import { VIANDES } from '../data/types'
import { contientPoisson, contientViande } from '../data/validation'
import type { Etat } from './etat'

// Recettes et ingrédients créés dans l'appli (fonctions pures).

export function tousIngredients(e: Etat): Ingredient[] {
  return e.ingredientsPerso.length ? [...TOUS_INGREDIENTS, ...e.ingredientsPerso] : TOUS_INGREDIENTS
}

/** « Bœuf sauté aux oignons ! » → « boeuf-saute-aux-oignons ». */
export function slug(texte: string): string {
  return (
    texte
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/œ/gi, 'oe')
      .replace(/æ/gi, 'ae')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/, '') || 'sans-nom'
  )
}

/** Identifiant « perso-… » qui n'existe pas encore. */
export function idUnique(nom: string, existants: Iterable<string>): string {
  const pris = new Set(existants)
  const base = `perso-${slug(nom)}`
  if (!pris.has(base)) return base
  let n = 2
  while (pris.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

/** Ajoute ou remplace une recette perso, avec les nouveaux ingrédients qu'elle utilise. */
export function enregistrerRecette(e: Etat, recette: Recette, nouveaux: Ingredient[] = []): Etat {
  const utilises = new Set(recette.ingredients.map((i) => i.id))
  const connus = new Set(tousIngredients(e).map((i) => i.id))
  const ajouts = nouveaux.filter((i) => utilises.has(i.id) && !connus.has(i.id))
  const existe = e.recettesPerso.some((r) => r.id === recette.id)
  return {
    ...e,
    recettesPerso: existe ? e.recettesPerso.map((r) => (r.id === recette.id ? recette : r)) : [...e.recettesPerso, recette],
    ingredientsPerso: ajouts.length ? [...e.ingredientsPerso, ...ajouts] : e.ingredientsPerso,
  }
}

/** Supprime une recette perso, et la retire des menus où elle était prévue. */
export function supprimerRecette(e: Etat, id: string): Etat {
  const semaines = Object.fromEntries(
    Object.entries(e.semaines).map(([debut, s]) => [
      debut,
      s.selection.includes(id) || s.repas?.some((r) => r.recetteId === id)
        ? { ...s, selection: s.selection.filter((x) => x !== id), repas: s.repas && s.repas.filter((r) => r.recetteId !== id) }
        : s,
    ]),
  )
  const avis = { ...e.avis }
  delete avis[id]
  return { ...e, recettesPerso: e.recettesPerso.filter((r) => r.id !== id), semaines, avis }
}

/** Copie d'une recette, à adapter puis enregistrer comme recette perso. */
export function copieModifiable(r: Recette, existants: Iterable<string>): Recette {
  const titre = `${r.titre} (ma version)`
  return {
    ...r,
    id: idUnique(titre, existants),
    titre,
    ingredients: r.ingredients.map((i) => ({ ...i })),
    etapes: [...r.etapes],
    source: { nom: `D'après « ${r.titre} »` },
  }
}

/**
 * Ce qui empêche d'enregistrer la recette, en phrases simples (liste vide : tout va bien).
 * Seul le nom est obligatoire : quantités (0 = non précisée), étapes et temps (0 = inconnu) peuvent attendre.
 */
export function verifierRecettePerso(r: Recette, ingredients: ReadonlyMap<string, Ingredient>): string[] {
  const erreurs: string[] = []
  if (!r.titre.trim()) erreurs.push('Donnez un nom à la recette.')
  for (const ir of r.ingredients) if (!ingredients.has(ir.id)) erreurs.push(`Ingrédient inconnu : « ${ir.id} ».`)
  const carnes = r.ingredients.map((ir) => ingredients.get(ir.id)).filter((i): i is Ingredient => !!i && contientViande(i))
  if (carnes.length && !VIANDES.includes(r.proteine)) {
    erreurs.push(
      `Elle contient de la viande (${carnes[0].nom.toLowerCase()}) : choisissez une viande comme type de plat, pour que la limite de repas avec viande reste juste.`,
    )
  }
  return erreurs
}

/** Ce qui manque encore à une recette enregistrée incomplète (liste vide : rien). */
export function aCompleter(r: Recette, ingredients: ReadonlyMap<string, Ingredient>): string[] {
  const manque: string[] = []
  if (r.ingredients.length === 0) manque.push('les ingrédients')
  const sansQuantite = r.ingredients.filter((ir) => !(ir.quantite > 0)).map((ir) => (ingredients.get(ir.id)?.nom ?? ir.id).toLowerCase())
  if (sansQuantite.length === 1) manque.push(`la quantité de ${sansQuantite[0]}`)
  else if (sansQuantite.length > 1) manque.push(`les quantités (${sansQuantite.join(', ')})`)
  if (r.etapes.length === 0) manque.push('les étapes')
  if (!(r.tempsPreparation + r.tempsCuisson > 0)) manque.push('le temps')
  return manque
}

const sansAccents = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .toLowerCase()

const PROTEINES_DEVINEES: [RegExp, Proteine][] = [
  [/poulet|dinde|canard|volaille|pintade|caille/, 'volaille'],
  [/veau/, 'veau'],
  [/agneau|mouton/, 'agneau'],
  [/porc|saucisse|lardon|jambon|chorizo|bacon|mortadelle|travers/, 'porc'],
  [/boeuf|steak|bavette|entrecote|rumsteck/, 'boeuf'],
]

/** Type de plat le plus probable d'après les ingrédients (null : rien de parlant). */
export function devinerProteine(ings: Ingredient[]): Proteine | null {
  for (const i of ings) {
    if (!contientViande(i)) continue
    const texte = sansAccents(`${i.id} ${i.nom}`)
    return PROTEINES_DEVINEES.find(([re]) => re.test(texte))?.[1] ?? 'boeuf'
  }
  const mer = ings.find(contientPoisson)
  if (mer) return /crevette|moule|calamar|encornet|saint-jacques|crabe|homard|langoustine|seiche|poulpe/.test(sansAccents(mer.id)) ? 'fruits-de-mer' : 'poisson'
  return null
}

const FECULENTS_DEVINES: [RegExp, Feculent][] = [
  [/riz/, 'riz'],
  [/pates|spaghetti|nouille|tagliatelle|penne|macaroni|lasagne|gnocchi|vermicelle|coquillette|ravioli|udon|ramen/, 'pates'],
  [/pomme-de-terre|patate|frites/, 'pommes-de-terre'],
  [/semoule|couscous/, 'semoule'],
  [/pain|baguette|burger|tortilla|wrap|pizza|brioche/, 'pain'],
  [/quinoa|boulgour|ble|orge|epeautre|sarrasin|polenta/, 'cereales'],
  [/lentille|pois-chiche|haricot-rouge|haricot-blanc|flageolet|feve/, 'legumineuses'],
]

export function devinerFeculent(ings: Ingredient[]): Feculent | null {
  for (const i of ings) {
    const id = sansAccents(i.id)
    const trouve = FECULENTS_DEVINES.find(([re]) => re.test(id))
    if (trouve) return trouve[1]
  }
  return null
}
