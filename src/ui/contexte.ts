import { createContext, useContext, useMemo } from 'react'
import { INGREDIENT_PAR_ID } from '../data/catalogue'
import type { Recette } from '../data/types'
import { toutesRecettes } from '../logique/actions'
import { moisDeLaSemaine } from '../logique/dates'
import { useEtat } from '../logique/magasin'
import { recettesRecentes, type Contexte } from '../logique/suggestions'

export type Onglet = 'menu' | 'courses' | 'recettes' | 'reglages'

export interface AppCtx {
  debut: string
  setDebut: (debut: string) => void
  setOnglet: (o: Onglet) => void
  ouvrirFiche: (recetteId: string, couverts?: number) => void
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
    const contexte: Contexte = {
      recettes,
      ingredients: INGREDIENT_PAR_ID,
      reglages: etat.reglages,
      avis: etat.avis,
      recentes: recettesRecentes(etat.semaines, debut, etat.reglages.semainesSansRepetition),
      mois: moisDeLaSemaine(debut),
    }
    return { etat, recettes, parId, contexte }
  }, [etat, debut])
}
