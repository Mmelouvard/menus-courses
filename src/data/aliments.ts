import type { Nutriments } from './types'

// Aliments courants de la table Ciqual (ANSES, Licence Ouverte), pour le journal des calories.
// Le fichier aliments.json (≈ 3 000 aliments) est produit par scripts/extraire-ciqual.py ; il n'est
// chargé qu'à l'ouverture de la recherche, dans un fichier à part.

export interface Aliment {
  code: string
  nom: string
  /** Pour 100 g. */
  pour100g: Nutriments
}

type Brut = [code: string, nom: string, kcal: number, proteines: number, glucides: number, lipides: number]

let enCache: Promise<Aliment[]> | null = null

export function chargerAliments(): Promise<Aliment[]> {
  enCache ??= import('./aliments.json').then((m) =>
    (m.default as unknown as Brut[]).map(([code, nom, kcal, proteines, glucides, lipides]) => ({
      code,
      nom,
      pour100g: { kcal, proteines, glucides, lipides },
    })),
  )
  return enCache
}

const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .toLowerCase()

/**
 * Aliments dont le nom contient tous les mots cherchés (« yaourt nature » trouve « Yaourt, lait entier, nature »).
 * En tête : ceux dont le nom commence par la recherche, puis les noms les plus courts (les plus simples).
 */
export function chercherAliments(aliments: readonly Aliment[], recherche: string, limite = 30): Aliment[] {
  const r = normaliser(recherche.trim())
  const mots = r.split(/\s+/).filter((m) => m.length > 0)
  if (!mots.length) return []
  return aliments
    .map((a) => ({ a, n: normaliser(a.nom) }))
    .filter(({ n }) => mots.every((m) => n.includes(m)))
    .sort((x, y) => Number(!x.n.startsWith(mots[0])) - Number(!y.n.startsWith(mots[0])) || x.n.length - y.n.length)
    .slice(0, limite)
    .map(({ a }) => a)
}
