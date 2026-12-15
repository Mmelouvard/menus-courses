import { createContext, useContext, useMemo } from 'react'
import { CORRESPONDANCES, valeursCiqual } from '../data/nutrition'
import type { Ingredient, Recette } from '../data/types'
import { toutesRecettes } from '../logique/actions'
import { moisDeLaSemaine } from '../logique/dates'
import { useEtat } from '../logique/magasin'
import type { SourcesNutrition } from '../logique/nutrition'
import { tousIngredients } from '../logique/recettesPerso'
import { recettesRecentes, type Contexte } from '../logique/suggestions'

export type Onglet = 'menu' | 'courses' | 'recettes' | 'calories' | 'reglages'

export interface AppCtx {
  debut: string
  setDebut: (debut: string) => void
  setOnglet: (o: Onglet) => void
  ouvrirFiche: (recetteId: string, couverts?: number) => void
  /** Ouvre l'écran de saisie : recette à modifier, ou null pour une nouvelle. */
  editerRecette: (recette: Recette | null) => void
}

export const AppContexte = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const ctx = useContext(AppContexte)
  if (!ctx) throw new Error('useApp hors de AppContexte')
  return ctx
}

/** Données dérivées de l'état, utiles à plusieurs écrans. */
export function useDonnees(debut: string) {
  const etat = useEtat()
  return useMemo(() => {
    const recettes = toutesRecettes(etat)
    const parId = new Map<string, Recette>(recettes.map((r) => [r.id, r]))
    const listeIngredients = tousIngredients(etat)
    const ingredients: ReadonlyMap<string, Ingredient> = new Map(listeIngredients.map((i) => [i.id, i]))
    const contexte: Contexte = {
      recettes,
      ingredients,
      reglages: etat.reglages,
      avis: etat.avis,
      recentes: recettesRecentes(etat.semaines, debut, etat.reglages.semainesSansRepetition),
      mois: moisDeLaSemaine(debut),
    }
    const nutrition: SourcesNutrition = { ingredients, correspondances: CORRESPONDANCES, valeurs: valeursCiqual }
    return { etat, recettes, parId, contexte, ingredients, listeIngredients, nutrition }
  }, [etat, debut])
}
