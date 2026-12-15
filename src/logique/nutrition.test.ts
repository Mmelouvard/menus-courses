import { describe, expect, test } from 'vitest'
import type { Correspondance } from '../data/nutrition'
import type { Ingredient, Nutriments, Recette } from '../data/types'
import { basculerSelection, creerSemaine, validerSemaine } from './actions'
import { ETAT_INITIAL, type EntreeJournal, type Etat, type Profil } from './etat'
import {
  ajouterEntree,
  CONSERVATION_JOURS,
  entreesDuJour,
  enregistrerProfil,
  modifierEntree,
  momentSelonHeure,
  recents,
  repasPrevus,
  supprimerEntree,
  supprimerProfil,
} from './journal'
import { formaterQuantiteEntree, metabolismeDeBase, nutritionRecette, objectifs, totalEntrees } from './nutrition'
import { RECETTES_BASE } from '../data/catalogue'
import { ajouterJours } from './dates'

const marie: Profil = {
  id: 'p1',
  prenom: 'Marie',
  sexe: 'femme',
  anneeNaissance: 1996,
  tailleCm: 165,
  poidsKg: 60,
  activite: 'sedentaire',
  objectif: 'maintenir',
}

describe('objectif du jour', () => {
  test('Mifflin-St Jeor, activité et objectif', () => {
    // 10×60 + 6,25×165 − 5×30 − 161 = 1320,25
    expect(metabolismeDeBase(marie, 2026)).toBeCloseTo(1320.25)
    const o = objectifs(marie, 2026)
    expect(o.kcal).toBe(1580) // 1320,25 × 1,2 = 1584 → arrondi à 10
    expect(o.calcule).toBe(true)
    expect(o.proteines).toBe(79) // 20 % / 4
    expect(o.glucides).toBe(178) // 45 % / 4
    expect(o.lipides).toBe(61) // 35 % / 9
    expect(objectifs({ ...marie, objectif: 'perdre' }, 2026).kcal).toBe(1350)
    expect(objectifs({ ...marie, objectif: 'prendre', activite: 'modere' }, 2026).kcal).toBe(2250)
  })
  test('jamais en dessous du plancher, et saisie à la main prioritaire', () => {
    expect(objectifs({ ...marie, poidsKg: 40, tailleCm: 150, objectif: 'perdre' }, 2026).kcal).toBe(1200)
    const perso = objectifs({ ...marie, kcalPerso: 1900 }, 2026)
    expect(perso.kcal).toBe(1900)
    expect(perso.calcule).toBe(false)
  })
})

describe('calories d’une recette', () => {
  const ing = (id: string, unite: Ingredient['unite']): Ingredient => ({ id, nom: id, rayon: 'autre', unite })
  const ingredients = new Map([ing('riz', 'g'), ing('huile', 'ml'), ing('oeuf', 'piece'), ing('sel', 'g'), ing('mystere', 'g')].map((i) => [i.id, i]))
  const valeurs: Record<string, Nutriments> = {
    R: { kcal: 350, proteines: 7, glucides: 78, lipides: 1 },
    H: { kcal: 900, proteines: 0, glucides: 0, lipides: 100 },
    O: { kcal: 140, proteines: 12.5, glucides: 0.5, lipides: 10 },
  }
  const correspondances: Record<string, Correspondance> = {
    riz: { ciqual: 'R' },
    huile: { ciqual: 'H', densite: 0.92 },
    oeuf: { ciqual: 'O', g: 50 },
    sel: { ciqual: null },
  }
  const recette = {
    portions: 2,
    ingredients: [
      { id: 'riz', quantite: 200, unite: 'g' },
      { id: 'huile', quantite: 1, unite: 'cas' }, // 15 ml × 0,92 = 13,8 g
      { id: 'oeuf', quantite: 2, unite: 'piece' }, // 100 g
      { id: 'sel', quantite: 1, unite: 'pincee' },
      { id: 'mystere', quantite: 10, unite: 'g' },
    ],
  } as Recette

  test('somme des ingrédients divisée par le nombre de parts', () => {
    const { parPart, manquants } = nutritionRecette(recette, { ingredients, correspondances, valeurs: (c) => valeurs[c] })
    // riz 700 + huile 124,2 + œufs 140 = 964,2 kcal → 482,1 par part
    expect(parPart.kcal).toBeCloseTo(482.1)
    expect(parPart.lipides).toBeCloseTo((2 + 13.8 + 10) / 2)
    expect(manquants).toEqual(['mystere'])
  })

  test('huile de friture : seule une partie est absorbée', () => {
    const friture = { portions: 1, ingredients: [{ id: 'huile', quantite: 100, unite: 'ml', precision: 'pour la friture' }] } as Recette
    const { parPart } = nutritionRecette(friture, { ingredients, correspondances, valeurs: (c) => valeurs[c] })
    expect(parPart.kcal).toBeCloseTo(900 * 0.92 * 0.15)
  })
})

describe('journal', () => {
  const J = '2026-12-15'
  const pomme: Omit<EntreeJournal, 'id'> = {
    moment: 'collation',
    libelle: 'Pomme',
    quantite: 150,
    unite: 'g',
    pour: { kcal: 54, proteines: 0.3, glucides: 11.6, lipides: 0.3 },
    source: { type: 'aliment', id: '13039' },
  }
  const curry: Omit<EntreeJournal, 'id'> = {
    moment: 'diner',
    libelle: 'Curry vert',
    quantite: 1.5,
    unite: 'part',
    pour: { kcal: 600, proteines: 30, glucides: 70, lipides: 20 },
    source: { type: 'recette', id: 'curry-vert-thai-poulet' },
  }

  test('ajouter, modifier, supprimer, totaliser', () => {
    let e: Etat = enregistrerProfil(ETAT_INITIAL, marie)
    e = ajouterEntree(e, J, 'p1', pomme, J)
    e = ajouterEntree(e, J, 'p1', curry, J)
    const [p, c] = entreesDuJour(e, J, 'p1')
    expect(totalEntrees([p, c]).kcal).toBeCloseTo(81 + 900)
    e = modifierEntree(e, J, 'p1', c.id, { quantite: 1 })
    expect(totalEntrees(entreesDuJour(e, J, 'p1')).kcal).toBeCloseTo(81 + 600)
    e = supprimerEntree(e, J, 'p1', p.id)
    expect(entreesDuJour(e, J, 'p1').map((x) => x.libelle)).toEqual(['Curry vert'])
    expect(entreesDuJour(e, J, 'autre')).toEqual([])
    expect(formaterQuantiteEntree({ quantite: 1.5, unite: 'part' })).toBe('1,5 parts')
    expect(formaterQuantiteEntree({ quantite: 150, unite: 'g' })).toBe('150 g')
  })

  test('deux mois d’historique seulement', () => {
    const vieux = ajouterJours(J, -(CONSERVATION_JOURS + 1))
    let e = ajouterEntree(ETAT_INITIAL, vieux, 'p1', pomme, vieux)
    e = ajouterEntree(e, ajouterJours(J, -CONSERVATION_JOURS), 'p1', pomme, J)
    expect(Object.keys(e.journal)).toEqual([ajouterJours(J, -CONSERVATION_JOURS)])
  })

  test('récents sans doublon, du plus récent au plus ancien', () => {
    let e = ajouterEntree(ETAT_INITIAL, '2026-12-13', 'p1', pomme, J)
    e = ajouterEntree(e, '2026-12-14', 'p1', curry, J)
    e = ajouterEntree(e, J, 'p1', { ...pomme, quantite: 200 }, J)
    expect(recents(e, 'p1').map((x) => `${x.libelle} ${x.quantite}`)).toEqual(['Pomme 200', 'Curry vert 1.5'])
  })

  test('supprimer un profil efface son journal', () => {
    let e = enregistrerProfil(enregistrerProfil(ETAT_INITIAL, marie), { ...marie, id: 'p2', prenom: 'Paul' })
    e = ajouterEntree(e, J, 'p1', pomme, J)
    e = ajouterEntree(e, J, 'p2', pomme, J)
    e = supprimerProfil(e, 'p1')
    expect(e.profils.map((p) => p.id)).toEqual(['p2'])
    expect(Object.keys(e.journal[J])).toEqual(['p2'])
    expect(supprimerProfil(e, 'p2').journal).toEqual({})
  })

  test('repas du menu prévus ce jour-là', () => {
    const lundi = '2026-12-14'
    let e = creerSemaine(ETAT_INITIAL, lundi, 2, 2)
    e = basculerSelection(e, lundi, RECETTES_BASE[0].id)
    e = basculerSelection(e, lundi, RECETTES_BASE[1].id)
    e = validerSemaine(e, lundi, e.reglages)
    const tous = [0, 1, 2, 3, 4, 5, 6].flatMap((j) => repasPrevus(e, ajouterJours(lundi, j)))
    expect(tous).toHaveLength(2)
    expect(tous.every((r) => (r.moment === 'midi' ? r.momentJournal === 'dejeuner' : r.momentJournal === 'diner'))).toBe(true)
  })

  test('moment proposé selon l’heure', () => {
    expect(momentSelonHeure(8)).toBe('petit-dejeuner')
    expect(momentSelonHeure(12)).toBe('dejeuner')
    expect(momentSelonHeure(16)).toBe('collation')
    expect(momentSelonHeure(20)).toBe('diner')
  })
})

describe('aliments et produits', () => {
  test('recherche Ciqual : tous les mots, les plus simples d’abord', async () => {
    const { chercherAliments } = await import('../data/aliments')
    const a = (nom: string) => ({ code: nom, nom, pour100g: { kcal: 0, proteines: 0, glucides: 0, lipides: 0 } })
    const liste = [a('Compote de pomme'), a('Pomme, crue, pulpe et peau'), a('Pomme de terre, cuite'), a('Pomme, crue')]
    expect(chercherAliments(liste, 'pomme crue').map((x) => x.nom)).toEqual(['Pomme, crue', 'Pomme, crue, pulpe et peau'])
    expect(chercherAliments(liste, 'pomme')[0].nom).toBe('Pomme, crue')
    expect(chercherAliments(liste, '  ')).toEqual([])
  })

  test('lecture d’une fiche Open Food Facts', async () => {
    const { lireProduit } = await import('./openfoodfacts')
    const p = lireProduit('3017620422003', {
      status: 1,
      product: {
        product_name: 'Nutella',
        brands: 'Ferrero, Nutella',
        serving_quantity: '15',
        nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 },
      },
    })
    expect(p).toEqual({
      code: '3017620422003',
      nom: 'Nutella · Ferrero',
      pour100g: { kcal: 539, proteines: 6.3, glucides: 57.5, lipides: 30.9 },
      portionG: 15,
    })
    expect(lireProduit('1', { status: 0 })).toBeNull()
    expect(lireProduit('2', { status: 1, product: { product_name: 'Sans valeurs', nutriments: {} } })).toBeNull()
    expect(lireProduit('3', { status: 1, product: { nutriments: { 'energy-kj_100g': 418.4 } } })?.pour100g.kcal).toBe(100)
  })
})
