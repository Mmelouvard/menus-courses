import { ORDRE_RAYONS_DEFAUT } from '../data/rayons'
import type { Ingredient, Nutriments, Rayon, Recette } from '../data/types'

export interface Reglages {
  /** Nombre de personnes par défaut. */
  couverts: number
  /** Temps total maximum (préparation + cuisson) d'un repas de semaine, en minutes. */
  tempsMaxSemaine: number
  maxViande: number
  /** Repas qui dépassent tempsMaxSemaine (réservés au week-end). */
  maxRepasLongs: number
  /** Une recette ne revient pas avant ce nombre de semaines. */
  semainesSansRepetition: number
  /** Recettes €€€ conseillées au maximum par semaine. */
  maxPrixEleve: number
  nbSuggestions: number
  alimentsExclus: string[]
  /** Ingrédients ajoutés au placard en plus de ceux du référentiel. */
  placardAjouts: string[]
  /** Ingrédients du référentiel retirés du placard. */
  placardRetraits: string[]
  ordreRayons: Rayon[]
  /**
   * Budget courses de la semaine en euros (0 : pas de suivi). Absent tant qu'on ne l'a pas choisi : une valeur
   * par défaut enregistrée ici écraserait, à la synchro, celle choisie sur un autre téléphone.
   */
  budgetSemaine?: number
}

export const REGLAGES_DEFAUT: Reglages = {
  couverts: 2,
  tempsMaxSemaine: 45,
  maxViande: 3,
  maxRepasLongs: 2,
  semainesSansRepetition: 4,
  maxPrixEleve: 2,
  nbSuggestions: 15,
  alimentsExclus: [],
  placardAjouts: [],
  placardRetraits: [],
  ordreRayons: ORDRE_RAYONS_DEFAUT,
}

export type Note = 1 | 2 | 3 | 4 | 5

export interface Avis {
  note?: Note
  favori?: boolean
}

export type Moment = 'midi' | 'soir'

export interface Creneau {
  /** 0 = lundi … 6 = dimanche. */
  jour: number
  moment: Moment
}

export interface RepasPlanifie extends Creneau {
  recetteId: string
  couverts: number
}

export interface Semaine {
  /** Lundi de la semaine, 'AAAA-MM-JJ'. */
  debut: string
  nbRepas: number
  couverts: number
  /** Recettes cochées pendant le choix. */
  selection: string[]
  /** Graine du tirage des suggestions (change avec « Autres suggestions »). */
  graine: number
  /** Suggestions déjà vues et écartées, pour en proposer d'autres. */
  ecartees: string[]
  /** Repas répartis sur les jours, une fois la semaine validée. */
  repas: RepasPlanifie[] | null
}

export interface ArticleManuel {
  id: string
  libelle: string
  rayon: Rayon
  coche: boolean
}

export interface EtatListe {
  /** Ingrédients cochés dans la liste générée. */
  coches: string[]
  /** Produits du placard qu'on a décidé d'acheter quand même. */
  placardAAcheter: string[]
  manuels: ArticleManuel[]
}

export const LISTE_VIDE: EtatListe = { coches: [], placardAAcheter: [], manuels: [] }

export interface ProduitHabituel {
  libelle: string
  rayon: Rayon
}

/** Total d'un ticket de caisse, pour suivre le budget courses. */
export interface Ticket {
  id: string
  montant: number
  /** Jour de la saisie, 'AAAA-MM-JJ'. */
  date: string
}

// ——— Suivi des calories ———

export type Sexe = 'femme' | 'homme'
export type Activite = 'sedentaire' | 'leger' | 'modere' | 'actif' | 'tres-actif'
export type ObjectifPoids = 'perdre' | 'maintenir' | 'prendre'

/** Une personne qui suit ce qu'elle mange. */
export interface Profil {
  id: string
  prenom: string
  sexe: Sexe
  anneeNaissance: number
  tailleCm: number
  poidsKg: number
  activite: Activite
  objectif: ObjectifPoids
  /** Objectif de calories saisi à la main : remplace le calcul. */
  kcalPerso?: number
}

export type MomentJournal = 'petit-dejeuner' | 'dejeuner' | 'diner' | 'collation'

/** Un aliment noté dans le journal. Les valeurs sont copiées : modifier une recette ne change pas l'historique. */
export interface EntreeJournal {
  id: string
  moment: MomentJournal
  libelle: string
  /** Grammes, ou nombre de parts pour une recette. */
  quantite: number
  unite: 'g' | 'part'
  /** Valeurs pour 100 g, ou pour 1 part. */
  pour: Nutriments
  source: { type: 'recette' | 'aliment' | 'produit'; id: string }
}

export interface Etat {
  version: 1
  reglages: Reglages
  avis: Record<string, Avis>
  semaines: Record<string, Semaine>
  listes: Record<string, EtatListe>
  produitsHabituels: ProduitHabituel[]
  /** Recettes créées dans l'appli. */
  recettesPerso: Recette[]
  /** Ingrédients ajoutés depuis l'écran de création de recette. */
  ingredientsPerso: Ingredient[]
  profils: Profil[]
  /** Journal : date 'AAAA-MM-JJ' → id du profil → aliments notés. */
  journal: Record<string, Record<string, EntreeJournal[]>>
  /** Tickets de caisse : lundi de la semaine → tickets. */
  tickets: Record<string, Ticket[]>
}

export const ETAT_INITIAL: Etat = {
  version: 1,
  reglages: REGLAGES_DEFAUT,
  avis: {},
  semaines: {},
  listes: {},
  produitsHabituels: [],
  recettesPerso: [],
  ingredientsPerso: [],
  profils: [],
  journal: {},
  tickets: {},
}
