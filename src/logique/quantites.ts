import type { Conditionnement, Ingredient, IngredientRecette } from '../data/types'

/** Équivalence des cuillères et pincées dans l'unité de base (g ou ml). */
export const EQUIVALENCES = { cas: 15, cac: 5, pincee: 0.5 } as const

/** Quantité d'un ingrédient de recette exprimée dans l'unité de base de l'ingrédient. */
export function enUniteBase(ir: IngredientRecette): number {
  if (ir.unite === 'cas' || ir.unite === 'cac' || ir.unite === 'pincee') return ir.quantite * EQUIVALENCES[ir.unite]
  return ir.quantite
}

/** Met un mot au pluriel (règles simples du français). */
export function pluraliserMot(mot: string): string {
  if (/[sxz]$/i.test(mot)) return mot
  if (/(eau|au|eu)$/i.test(mot)) return mot + 'x'
  if (/al$/i.test(mot)) return mot.slice(0, -2) + 'aux'
  return mot + 's'
}

/** Met au pluriel le premier mot d'un libellé (« pot de 20 cl » → « pots de 20 cl »). */
export function pluraliserLibelle(libelle: string): string {
  const [premier, ...reste] = libelle.split(' ')
  return [pluraliserMot(premier), ...reste].join(' ')
}

export function nomAuPluriel(ing: Ingredient): string {
  return ing.nomPluriel ?? pluraliserLibelle(ing.nom)
}

function nombre(n: number, decimales = 1): string {
  return n.toLocaleString('fr-FR', { maximumFractionDigits: decimales })
}

const FRACTIONS: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' }

/** Arrondit au quart et affiche les fractions usuelles : 1.5 → « 1 ½ ». */
export function formaterFraction(n: number): string {
  const q = Math.round(n * 4) / 4
  if (q === 0) return n > 0 ? '¼' : '0'
  const entier = Math.floor(q)
  const reste = q - entier
  if (reste === 0) return String(entier)
  return entier === 0 ? FRACTIONS[reste] : `${entier} ${FRACTIONS[reste]}`
}

function arrondiPoids(g: number): number {
  if (g < 10) return Math.round(g * 2) / 2
  if (g < 100) return Math.round(g)
  return Math.round(g / 5) * 5
}

export function formaterGrammes(g: number): string {
  if (g >= 1000) return `${nombre(g / 1000, 2)} kg`
  return `${nombre(arrondiPoids(g))} g`
}

export function formaterMillilitres(ml: number): string {
  if (ml >= 1000) return `${nombre(ml / 1000, 2)} l`
  if (ml < 50) return `${nombre(Math.round(ml))} ml`
  return `${nombre(Math.round(ml / 5) / 2)} cl`
}

export function formaterPieces(n: number, ing: Ingredient): string {
  const texte = formaterFraction(n)
  if (!ing.libellePiece) return texte
  return `${texte} ${n > 1 ? pluraliserMot(ing.libellePiece) : ing.libellePiece}`
}

/** Une quantité exprimée dans l'unité de base de l'ingrédient, ex. « 450 g », « 25 cl », « 3 gousses ». */
export function formaterQuantiteBase(q: number, ing: Ingredient): string {
  if (ing.unite === 'g') return formaterGrammes(q)
  if (ing.unite === 'ml') return formaterMillilitres(q)
  return formaterPieces(q, ing)
}

const LIBELLE_CUILLERE = { cas: 'c. à soupe', cac: 'c. à café', pincee: 'pincée' } as const

/** Quantité affichée dans une recette, ajustée au nombre de couverts (facteur), dans l'unité de la recette. */
export function formaterQuantiteRecette(ir: IngredientRecette, ing: Ingredient, facteur = 1): string {
  if (!(ir.quantite > 0)) return '' // quantité pas encore précisée (recette perso)
  const q = ir.quantite * facteur
  if (ir.unite === 'cas' || ir.unite === 'cac' || ir.unite === 'pincee') {
    const libelle = LIBELLE_CUILLERE[ir.unite]
    return `${formaterFraction(q)} ${q > 1 && ir.unite === 'pincee' ? 'pincées' : libelle}`
  }
  return formaterQuantiteBase(q, ing)
}

/** « 2 pots de 20 cl », « 1 botte ». */
export function formaterConditionnement(nb: number, c: Conditionnement): string {
  return `${nb} ${nb > 1 ? (c.libellePluriel ?? pluraliserLibelle(c.libelle)) : c.libelle}`
}
