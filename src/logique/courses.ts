import type { Ingredient, Rayon, Recette } from '../data/types'
import type { Reglages } from './etat'
import { enUniteBase, formaterConditionnement, formaterQuantiteBase, nomAuPluriel } from './quantites'

export interface LigneCourses {
  /** Identifiant de l'ingrédient (sert aussi à mémoriser la case cochée). */
  id: string
  ingredient: Ingredient
  nom: string
  /** Quantité totale nécessaire, dans l'unité de base. */
  quantite: number
  /** Ce qu'il faut acheter, ex. « 2 pots de 20 cl », « 450 g », « 3 ». */
  achat: string
  /** Quantité réellement utilisée quand elle diffère de l'achat, ex. « 30 cl ». */
  besoin?: string
  /** Titres des recettes qui utilisent l'ingrédient. */
  recettes: string[]
  placard: boolean
}

export interface RepasACuisiner {
  recette: Recette
  couverts: number
}

/** Ensemble des ingrédients considérés comme toujours en stock. */
export function ingredientsDuPlacard(ingredients: Iterable<Ingredient>, reglages: Reglages): Set<string> {
  const ids = new Set<string>()
  for (const i of ingredients) if (i.placard) ids.add(i.id)
  reglages.placardAjouts.forEach((id) => ids.add(id))
  reglages.placardRetraits.forEach((id) => ids.delete(id))
  return ids
}

function arrondiAchat(q: number, ing: Ingredient): number {
  if (ing.unite === 'piece') return Math.ceil(q - 1e-9)
  if (q <= 50) return Math.ceil(q)
  return Math.ceil(q / 10 - 1e-9) * 10
}

/** Additionne les ingrédients des repas (ajustés au nombre de couverts) et calcule ce qu'il faut acheter. */
export function calculerListe(
  repas: RepasACuisiner[],
  ingredients: ReadonlyMap<string, Ingredient>,
  placard: ReadonlySet<string>,
): LigneCourses[] {
  const totaux = new Map<string, { quantite: number; recettes: string[] }>()
  for (const { recette, couverts } of repas) {
    const facteur = couverts / recette.portions
    for (const ir of recette.ingredients) {
      if (!ingredients.has(ir.id)) continue
      const t = totaux.get(ir.id) ?? { quantite: 0, recettes: [] }
      t.quantite += enUniteBase(ir) * facteur
      if (!t.recettes.includes(recette.titre)) t.recettes.push(recette.titre)
      totaux.set(ir.id, t)
    }
  }

  const lignes: LigneCourses[] = []
  for (const [id, { quantite, recettes }] of totaux) {
    const ing = ingredients.get(id)!
    const pluriel = ing.unite === 'piece' && !ing.libellePiece && quantite > 1
    const ligne: LigneCourses = {
      id,
      ingredient: ing,
      nom: pluriel ? nomAuPluriel(ing) : ing.nom,
      quantite,
      achat: '',
      recettes,
      placard: placard.has(id),
    }
    const cond = ing.conditionnement
    if (cond) {
      const nb = Math.max(1, Math.ceil(quantite / cond.quantite - 1e-9))
      ligne.achat = formaterConditionnement(nb, cond)
      if (quantite > 0 && cond.quantite !== 1 && quantite < nb * cond.quantite - 1e-9) ligne.besoin = formaterQuantiteBase(quantite, ing)
    } else if (quantite > 0) {
      ligne.achat = formaterQuantiteBase(arrondiAchat(quantite, ing), ing)
    } // sinon quantité non précisée : le nom seul

    lignes.push(ligne)
  }
  return lignes.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}

/** Regroupe des éléments par rayon, dans l'ordre des rayons du magasin. */
export function grouperParRayon<T>(elements: T[], rayonDe: (e: T) => Rayon, ordre: Rayon[]): [Rayon, T[]][] {
  const groupes = new Map<Rayon, T[]>()
  for (const e of elements) {
    const r = rayonDe(e)
    groupes.set(r, [...(groupes.get(r) ?? []), e])
  }
  const position = (r: Rayon) => {
    const i = ordre.indexOf(r)
    return i === -1 ? ordre.length : i
  }
  return [...groupes.entries()].sort(([a], [b]) => position(a) - position(b))
}

const sansAccents = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** Produits courants hors recettes, reconnus par leur premier mot. */
const PRODUITS_COURANTS: [string[], Rayon][] = [
  [['cafe', 'the', 'tisane', 'chocolat', 'cereales', 'biscuits', 'gateaux', 'confiture', 'pate a tartiner', 'compote'], 'epicerie-sucree'],
  [['eau', 'jus', 'biere', 'soda', 'sirop', 'champagne'], 'boissons'],
  [['lessive', 'papier', 'pq', 'essuie-tout', 'sopalin', 'liquide', 'eponge', 'eponges', 'sacs', 'dentifrice',
    'shampoing', 'shampooing', 'gel', 'savon', 'deodorant', 'mouchoirs', 'coton', 'adoucissant', 'pastilles'], 'maison'],
  [['fromage', 'yaourts', 'compotes', 'creme', 'jambon'], 'cremerie'],
  [['glace', 'glaces', 'frites', 'surgeles'], 'surgeles'],
  [['pain', 'croissants', 'brioche'], 'boulangerie'],
  [['fruits', 'legumes', 'banane', 'bananes', 'clementine', 'clementines', 'kiwi', 'kiwis', 'raisin', 'mangue', 'mangues', 'ananas',
    'fraise', 'fraises', 'framboise', 'framboises', 'myrtilles', 'melon', 'melons', 'pasteque', 'peche', 'peches', 'abricot', 'abricots',
    'cerise', 'cerises', 'prune', 'prunes', 'figue', 'figues', 'grenade', 'litchis', 'mandarine', 'mandarines', 'pamplemousse', 'nectarine',
    'nectarines', 'artichaut', 'artichauts', 'blette', 'blettes', 'topinambour', 'topinambours', 'rutabaga', 'patisson', 'citrouille',
    'courge', 'courges', 'potimarron', 'echalotes', 'ail', 'herbes', 'salade', 'salades', 'cresson', 'sucrine', 'sucrines'], 'fruits-legumes'],
]

/** Devine le rayon d'un article ajouté à la main à partir des noms d'ingrédients connus. */
export function devinerRayon(libelle: string, ingredients: Iterable<Ingredient>): Rayon {
  const cherche = sansAccents(libelle)
  if (!cherche) return 'autre'
  for (const [mots, rayon] of PRODUITS_COURANTS) {
    if (mots.some((m) => cherche === m || cherche.startsWith(m + ' '))) return rayon
  }
  let meilleur: Ingredient | undefined
  for (const i of ingredients) {
    const nom = sansAccents(i.nom)
    const pluriel = sansAccents(nomAuPluriel(i))
    if (nom === cherche || pluriel === cherche) return i.rayon
    if (!meilleur && (nom.startsWith(cherche) || cherche.startsWith(nom.split(' ')[0]))) meilleur = i
  }
  return meilleur?.rayon ?? 'autre'
}
