// Modèle de données de l'appli Menus & Courses.

/** Rayons du magasin (l'ordre d'affichage se règle dans les réglages). */
export type Rayon =
  | 'fruits-legumes'
  | 'boulangerie'
  | 'boucherie'
  | 'poissonnerie'
  | 'cremerie'
  | 'charcuterie-traiteur'
  | 'epicerie-salee'
  | 'epicerie-sucree'
  | 'conserves'
  | 'surgeles'
  | 'boissons'
  | 'maison'
  | 'autre'

/** Unité dans laquelle un ingrédient est compté et additionné. */
export type UniteBase = 'g' | 'ml' | 'piece'

/**
 * Unités autorisées dans une recette :
 * - l'unité de base de l'ingrédient ;
 * - ou, pour un ingrédient compté en g ou en ml : cuillère à soupe (cas = 15),
 *   cuillère à café (cac = 5), pincée (pincee = 0,5).
 */
export type UniteRecette = UniteBase | 'cas' | 'cac' | 'pincee'

export interface Conditionnement {
  /** Contenu d'un conditionnement, dans l'unité de base de l'ingrédient. */
  quantite: number
  /** Libellé au singulier, ex. « pot de 20 cl », « botte », « tête ». */
  libelle: string
  /** Libellé au pluriel s'il ne suffit pas d'ajouter un « s » au premier mot. */
  libellePluriel?: string
}

export interface Ingredient {
  /** Identifiant en minuscules avec tirets, ex. « creme-liquide ». */
  id: string
  /** Nom affiché, au singulier, ex. « Oignon ». */
  nom: string
  /** Nom au pluriel si différent du nom + « s ». */
  nomPluriel?: string
  rayon: Rayon
  unite: UniteBase
  /** Pour unite = 'piece' : nom d'une pièce, ex. « gousse », « tranche », « boîte ». */
  libellePiece?: string
  /** Ce qui se vend réellement en magasin ; la liste arrondit à ce conditionnement. */
  conditionnement?: Conditionnement
  /** Produit qu'on a toujours en stock (modifiable dans les réglages). */
  placard?: boolean
  /** Mois de saison en France (1 = janvier), uniquement pour les produits frais saisonniers. */
  saison?: number[]
}

/** Source de protéines principale du plat. */
export type Proteine =
  | 'boeuf'
  | 'veau'
  | 'agneau'
  | 'porc'
  | 'volaille'
  | 'poisson'
  | 'fruits-de-mer'
  | 'oeufs'
  | 'legumineuses'
  | 'fromage'
  | 'vegetal'

/** Féculent principal du plat (sert à varier la semaine). */
export type Feculent =
  | 'pates'
  | 'riz'
  | 'pommes-de-terre'
  | 'semoule'
  | 'pain'
  | 'cereales'
  | 'legumineuses'
  | 'aucun'

/** 1 = économique (€), 2 = moyen (€€), 3 = cher (€€€). */
export type Prix = 1 | 2 | 3

export interface IngredientRecette {
  /** Identifiant d'un ingrédient du référentiel. */
  id: string
  quantite: number
  unite: UniteRecette
  /** Précision affichée, ex. « émincé », « facultatif », « pour servir ». */
  precision?: string
}

export interface Recette {
  /** Identifiant en minuscules avec tirets, unique. */
  id: string
  titre: string
  /** Un emoji qui illustre le plat. */
  emoji: string
  /** Nombre de personnes pour lesquelles les quantités sont données. */
  portions: number
  /** En minutes. */
  tempsPreparation: number
  /** En minutes (0 si pas de cuisson). */
  tempsCuisson: number
  prix: Prix
  proteine: Proteine
  feculent: Feculent
  ingredients: IngredientRecette[]
  /** Étapes dans l'ordre ; une durée écrite « 12 min » pourra lancer un minuteur. */
  etapes: string[]
  tags?: string[]
  /** Pour une recette importée ou personnelle. */
  source?: { nom: string; url?: string }
}

/** Énergie et macronutriments (pour 100 g, pour une part, ou pour une quantité mangée). */
export interface Nutriments {
  kcal: number
  /** En grammes. */
  proteines: number
  glucides: number
  lipides: number
}

export const VIANDES: readonly Proteine[] = ['boeuf', 'veau', 'agneau', 'porc', 'volaille']
export const POISSONS: readonly Proteine[] = ['poisson', 'fruits-de-mer']

export function estViande(r: Pick<Recette, 'proteine'>): boolean {
  return VIANDES.includes(r.proteine)
}

export function estPoisson(r: Pick<Recette, 'proteine'>): boolean {
  return POISSONS.includes(r.proteine)
}

export function tempsTotal(r: Pick<Recette, 'tempsPreparation' | 'tempsCuisson'>): number {
  return r.tempsPreparation + r.tempsCuisson
}
