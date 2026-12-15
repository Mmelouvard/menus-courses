import type { Nutriments } from '../data/types'

// Produits emballés : base libre Open Food Facts (licence ODbL), interrogée avec le seul code-barres.

export interface Produit {
  code: string
  nom: string
  /** Pour 100 g (ou 100 ml). */
  pour100g: Nutriments
  /** Portion indiquée sur l'emballage, en grammes, si connue. */
  portionG?: number
}

const CHAMPS = 'code,product_name,product_name_fr,generic_name_fr,brands,quantity,serving_quantity,nutriments'

const nombre = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number.parseFloat(v.replace(',', '.')) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

/** Lit la réponse de l'API ; null si le produit est inconnu ou sans calories. */
export function lireProduit(code: string, json: unknown): Produit | null {
  const r = json as { status?: number; product?: Record<string, unknown> }
  const p = r?.product
  if (!p || r.status === 0) return null
  const n = (p.nutriments ?? {}) as Record<string, unknown>
  const kj = nombre(n['energy-kj_100g']) ?? (n['energy_unit'] === 'kcal' ? undefined : nombre(n['energy_100g']))
  const kcal = nombre(n['energy-kcal_100g']) ?? (kj !== undefined ? kj / 4.184 : undefined)
  if (kcal === undefined) return null
  const nomBrut = [p.product_name_fr, p.product_name, p.generic_name_fr].find((x) => typeof x === 'string' && x.trim()) as string | undefined
  const marque = typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : ''
  const nom = [nomBrut?.trim() || 'Produit sans nom', marque].filter(Boolean).join(' · ')
  const portion = nombre(p.serving_quantity)
  return {
    code,
    nom,
    pour100g: {
      kcal: Math.round(kcal),
      proteines: nombre(n['proteins_100g']) ?? 0,
      glucides: nombre(n['carbohydrates_100g']) ?? 0,
      lipides: nombre(n['fat_100g']) ?? 0,
    },
    ...(portion && portion > 0 ? { portionG: portion } : {}),
  }
}

export class ErreurOFF extends Error {}

/** Cherche un produit par son code-barres. null : produit inconnu. Lève ErreurOFF si le réseau manque. */
export async function chercherProduit(code: string): Promise<Produit | null> {
  const propre = code.replace(/\D/g, '')
  let reponse: Response
  try {
    reponse = await fetch(`https://world.openfoodfacts.org/api/v2/product/${propre}.json?fields=${CHAMPS}`)
  } catch {
    throw new ErreurOFF('Pas de réseau : impossible d’interroger Open Food Facts.')
  }
  if (reponse.status === 404) return null
  if (!reponse.ok) throw new ErreurOFF(`Open Food Facts ne répond pas (erreur ${reponse.status}).`)
  return lireProduit(propre, await reponse.json())
}
