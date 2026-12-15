import { describe, expect, test } from 'vitest'
import type { Ingredient, Recette } from '../data/types'
import { calculerListe, devinerRayon, grouperParRayon, ingredientsDuPlacard } from './courses'
import { ajouterJours, ecartSemaines, lundiDe, moisDeLaSemaine } from './dates'
import { REGLAGES_DEFAUT, type Semaine } from './etat'
import { deplacerRepas, repartirSurLaSemaine } from './planning'
import { formaterFraction, formaterQuantiteRecette, pluraliserLibelle } from './quantites'
import {
  bilanSelection,
  genererSuggestions,
  raisonBlocage,
  raisonExclusion,
  recettesRecentes,
  scoreSaison,
  type Contexte,
} from './suggestions'

// ——— Données de test ———
const ING: Ingredient[] = [
  { id: 'creme', nom: 'Crème', rayon: 'cremerie', unite: 'ml', conditionnement: { quantite: 200, libelle: 'pot de 20 cl' } },
  { id: 'oignon', nom: 'Oignon', rayon: 'fruits-legumes', unite: 'piece' },
  { id: 'ail', nom: 'Ail', rayon: 'fruits-legumes', unite: 'piece', libellePiece: 'gousse', placard: true },
  { id: 'tomate', nom: 'Tomate', rayon: 'fruits-legumes', unite: 'piece', saison: [6, 7, 8, 9] },
  { id: 'poireau', nom: 'Poireau', rayon: 'fruits-legumes', unite: 'piece', saison: [10, 11, 12, 1, 2, 3] },
  { id: 'farine', nom: 'Farine', rayon: 'epicerie-salee', unite: 'g', placard: true },
  { id: 'poulet', nom: 'Poulet', rayon: 'boucherie', unite: 'g' },
  { id: 'persil', nom: 'Persil', rayon: 'fruits-legumes', unite: 'piece', libellePiece: 'botte', conditionnement: { quantite: 1, libelle: 'botte' } },
]
const PAR_ID = new Map(ING.map((i) => [i.id, i]))

let n = 0
function recette(partiel: Partial<Recette>): Recette {
  n++
  return {
    id: `r${n}`,
    titre: `Recette ${n}`,
    emoji: '🍽️',
    portions: 2,
    tempsPreparation: 15,
    tempsCuisson: 15,
    prix: 1,
    proteine: 'vegetal',
    feculent: 'aucun',
    ingredients: [{ id: 'oignon', quantite: 1, unite: 'piece' }],
    etapes: ['a', 'b', 'c'],
    ...partiel,
  }
}

function contexte(recettes: Recette[], partiel: Partial<Contexte> = {}): Contexte {
  return { recettes, ingredients: PAR_ID, reglages: REGLAGES_DEFAUT, avis: {}, recentes: new Set(), mois: 12, ...partiel }
}

// ——— Dates ———
describe('dates', () => {
  test('lundi de la semaine', () => {
    expect(lundiDe(new Date(2026, 11, 17))).toBe('2026-12-14') // jeudi
    expect(lundiDe(new Date(2026, 11, 20))).toBe('2026-12-14') // dimanche
    expect(lundiDe(new Date(2026, 11, 14))).toBe('2026-12-14') // lundi
  })
  test('calculs sur les semaines', () => {
    expect(ajouterJours('2026-12-28', 7)).toBe('2027-01-04')
    expect(ecartSemaines('2026-12-14', '2027-01-04')).toBe(3)
    expect(moisDeLaSemaine('2026-12-28')).toBe(12) // jeudi 31 décembre
  })
})

// ——— Quantités ———
describe('quantités', () => {
  test('fractions', () => {
    expect(formaterFraction(1.5)).toBe('1 ½')
    expect(formaterFraction(0.75)).toBe('¾')
    expect(formaterFraction(3)).toBe('3')
  })
  test('pluriels des conditionnements', () => {
    expect(pluraliserLibelle('pot de 20 cl')).toBe('pots de 20 cl')
    expect(pluraliserLibelle('morceau de 100 g')).toBe('morceaux de 100 g')
    expect(pluraliserLibelle('bocal de 150 g')).toBe('bocaux de 150 g')
  })
  test('affichage dans une recette, ajusté aux couverts', () => {
    expect(formaterQuantiteRecette({ id: 'ail', quantite: 1, unite: 'piece' }, PAR_ID.get('ail')!, 1.5)).toBe('1 ½ gousses')
    expect(formaterQuantiteRecette({ id: 'creme', quantite: 200, unite: 'ml' }, PAR_ID.get('creme')!)).toBe('20 cl')
    expect(formaterQuantiteRecette({ id: 'farine', quantite: 2, unite: 'cas' }, PAR_ID.get('farine')!)).toBe('2 c. à soupe')
  })
})

// ——— Liste de courses ———
describe('liste de courses', () => {
  const a = recette({
    titre: 'A',
    ingredients: [
      { id: 'creme', quantite: 150, unite: 'ml' },
      { id: 'oignon', quantite: 1, unite: 'piece' },
      { id: 'farine', quantite: 2, unite: 'cas' },
    ],
  })
  const b = recette({
    titre: 'B',
    ingredients: [
      { id: 'creme', quantite: 100, unite: 'ml' },
      { id: 'oignon', quantite: 0.5, unite: 'piece' },
      { id: 'persil', quantite: 0.5, unite: 'piece' },
    ],
  })
  const placard = ingredientsDuPlacard(ING, REGLAGES_DEFAUT)
  const liste = calculerListe([{ recette: a, couverts: 2 }, { recette: b, couverts: 2 }], PAR_ID, placard)
  const ligne = (id: string) => liste.find((l) => l.id === id)!

  test('additionne et arrondit au conditionnement', () => {
    expect(ligne('creme').achat).toBe('2 pots de 20 cl')
    expect(ligne('creme').besoin).toBe('25 cl')
    expect(ligne('creme').recettes).toEqual(['A', 'B'])
  })
  test('arrondit les pièces à l’unité supérieure', () => {
    expect(ligne('oignon').achat).toBe('2')
    expect(ligne('oignon').nom).toBe('Oignons')
    expect(ligne('persil').achat).toBe('1 botte')
    expect(ligne('persil').besoin).toBeUndefined()
  })
  test('sépare les produits du placard', () => {
    expect(ligne('farine').placard).toBe(true)
    expect(ligne('creme').placard).toBe(false)
  })
  test('ajuste les quantités au nombre de couverts', () => {
    const pour4 = calculerListe([{ recette: a, couverts: 4 }], PAR_ID, placard)
    expect(pour4.find((l) => l.id === 'oignon')!.achat).toBe('2')
    expect(pour4.find((l) => l.id === 'creme')!.achat).toBe('2 pots de 20 cl')
  })
  test('le placard se règle', () => {
    const p = ingredientsDuPlacard(ING, { ...REGLAGES_DEFAUT, placardAjouts: ['oignon'], placardRetraits: ['ail'] })
    expect(p.has('oignon')).toBe(true)
    expect(p.has('ail')).toBe(false)
  })
  test('regroupe par rayon dans l’ordre du magasin', () => {
    const groupes = grouperParRayon(liste, (l) => l.ingredient.rayon, ['cremerie', 'fruits-legumes'])
    expect(groupes.map(([r]) => r)).toEqual(['cremerie', 'fruits-legumes', 'epicerie-salee'])
  })
  test('devine le rayon des ajouts manuels', () => {
    expect(devinerRayon('Café moulu', ING)).toBe('epicerie-sucree')
    expect(devinerRayon('lessive', ING)).toBe('maison')
    expect(devinerRayon('Oignons', ING)).toBe('fruits-legumes')
    expect(devinerRayon('truc inconnu', ING)).toBe('autre')
  })
})

// ——— Suggestions ———
describe('suggestions', () => {
  test('exclut les aliments refusés, les recettes mal notées et récentes', () => {
    const r = recette({ ingredients: [{ id: 'poireau', quantite: 1, unite: 'piece' }] })
    expect(raisonExclusion(r, contexte([r], { reglages: { ...REGLAGES_DEFAUT, alimentsExclus: ['poireau'] } }))).toBe(
      'Contient poireau',
    )
    expect(raisonExclusion(r, contexte([r], { avis: { [r.id]: { note: 2 } } }))).toBe('Mal notée')
    expect(raisonExclusion(r, contexte([r], { recentes: new Set([r.id]) }))).toBe('Déjà au menu récemment')
    expect(raisonExclusion(r, contexte([r]))).toBeNull()
  })

  test('saison', () => {
    const ete = recette({ ingredients: [{ id: 'tomate', quantite: 2, unite: 'piece' }] })
    const hiver = recette({ ingredients: [{ id: 'poireau', quantite: 2, unite: 'piece' }] })
    expect(scoreSaison(ete, PAR_ID, 12)).toBe(-1)
    expect(scoreSaison(hiver, PAR_ID, 12)).toBe(1)
    expect(scoreSaison(recette({}), PAR_ID, 12)).toBe(0)
  })

  test('propose des recettes variées, sans doublon, avec poisson et végétarien', () => {
    const recettes = [
      ...Array.from({ length: 30 }, () => recette({ proteine: 'volaille', ingredients: [{ id: 'poulet', quantite: 200, unite: 'g' }] })),
      ...Array.from({ length: 10 }, () => recette({ proteine: 'poisson' })),
      ...Array.from({ length: 10 }, () => recette({ proteine: 'oeufs' })),
    ]
    const s = genererSuggestions(contexte(recettes), { nb: 15, graine: 42, exclure: new Set() })
    expect(s).toHaveLength(15)
    expect(new Set(s.map((r) => r.id)).size).toBe(15)
    expect(s.filter((r) => r.proteine === 'volaille').length).toBeLessThanOrEqual(6)
    expect(s.filter((r) => r.proteine === 'poisson').length).toBeGreaterThanOrEqual(2)
    expect(s.filter((r) => r.proteine === 'oeufs').length).toBeGreaterThanOrEqual(3)
  })

  test('même graine, mêmes suggestions ; autre graine, autres suggestions', () => {
    const recettes = Array.from({ length: 40 }, (_, i) => recette({ proteine: i % 2 ? 'oeufs' : 'legumineuses' }))
    const ctx = contexte(recettes)
    const ids = (g: number) => genererSuggestions(ctx, { nb: 10, graine: g, exclure: new Set() }).map((r) => r.id)
    expect(ids(1)).toEqual(ids(1))
    expect(ids(1)).not.toEqual(ids(2))
  })

  test('n’en propose pas plus qu’il n’y a de recettes', () => {
    const recettes = [recette({}), recette({})]
    expect(genererSuggestions(contexte(recettes), { nb: 15, graine: 1, exclure: new Set() })).toHaveLength(2)
  })
})

// ——— Sélection ———
describe('sélection de la semaine', () => {
  const viande = () => recette({ proteine: 'boeuf', ingredients: [{ id: 'poulet', quantite: 200, unite: 'g' }] })
  test('viande 3 fois au maximum', () => {
    const selection = [viande(), viande(), viande()]
    expect(raisonBlocage(viande(), selection, REGLAGES_DEFAUT, 5)).toBe('Déjà 3 repas avec viande')
    expect(raisonBlocage(recette({ proteine: 'poisson' }), selection, REGLAGES_DEFAUT, 5)).toBeNull()
  })
  test('repas longs limités', () => {
    const long = () => recette({ tempsCuisson: 60 })
    expect(raisonBlocage(long(), [long(), long()], REGLAGES_DEFAUT, 5)).toBe('Déjà 2 repas longs')
  })
  test('semaine complète', () => {
    expect(raisonBlocage(recette({}), [recette({}), recette({})], REGLAGES_DEFAUT, 2)).toBe('Semaine complète')
  })
  test('alertes : féculents répétés, pas de poisson, trop de €€€', () => {
    const sel = [
      recette({ feculent: 'pates', prix: 3 }),
      recette({ feculent: 'pates', prix: 3 }),
      recette({ feculent: 'pates', prix: 3 }),
      recette({}),
    ]
    const b = bilanSelection(sel, REGLAGES_DEFAUT, 4)
    expect(b.alertes).toContain('3 fois des pâtes')
    expect(b.alertes).toContain('Pas de poisson cette semaine')
    expect(b.alertes.some((a) => a.startsWith('3 recettes €€€'))).toBe(true)
  })
  test('recettes récentes : autres semaines validées proches seulement', () => {
    const s = (debut: string, ids: string[] | null): Semaine => ({
      debut, nbRepas: 1, couverts: 2, selection: [], graine: 1, ecartees: [],
      repas: ids && ids.map((recetteId) => ({ recetteId, couverts: 2, jour: 0, moment: 'soir' })),
    })
    const semaines = {
      '2026-11-30': s('2026-11-30', ['a']),
      '2026-11-09': s('2026-11-09', ['b']), // 5 semaines avant : trop ancienne
      '2026-12-21': s('2026-12-21', ['c']), // semaine suivante
      '2026-12-07': s('2026-12-07', null), // pas validée
      '2026-12-14': s('2026-12-14', ['d']), // la semaine elle-même
    }
    expect([...recettesRecentes(semaines, '2026-12-14', 4)].sort()).toEqual(['a', 'c'])
  })
})

// ——— Planning ———
describe('répartition sur la semaine', () => {
  test('plats longs au week-end, les autres les soirs de semaine', () => {
    const longue = recette({ tempsCuisson: 90 })
    const rapides = [recette({}), recette({}), recette({})]
    const repas = repartirSurLaSemaine([...rapides, longue], REGLAGES_DEFAUT, 2)
    expect(repas.find((r) => r.recetteId === longue.id)).toMatchObject({ jour: 5, moment: 'soir' })
    expect(repas.filter((r) => r.jour < 5 && r.moment === 'soir')).toHaveLength(3)
  })
  test('déplacer un repas vers un créneau occupé échange les deux', () => {
    const [x, y] = [recette({}), recette({})]
    const repas = repartirSurLaSemaine([x, y], REGLAGES_DEFAUT, 2) // lundi soir, mardi soir
    const apres = deplacerRepas(repas, 0, { jour: 1, moment: 'soir' })
    expect(apres.find((r) => r.recetteId === x.id)).toMatchObject({ jour: 1 })
    expect(apres.find((r) => r.recetteId === y.id)).toMatchObject({ jour: 0 })
  })
})

// ——— Avec la vraie base de recettes ———
describe('base de recettes réelle', () => {
  test('en décembre : suggestions variées et de saison', async () => {
    const { RECETTES_BASE, INGREDIENT_PAR_ID } = await import('../data/catalogue')
    for (const graine of [1, 2, 3, 4, 5]) {
      const ctx = { ...contexte(RECETTES_BASE), ingredients: INGREDIENT_PAR_ID, mois: 12 }
      const s = genererSuggestions(ctx, { nb: 15, graine, exclure: new Set() })
      expect(s).toHaveLength(15)
      expect(s.filter((r) => ['boeuf', 'veau', 'agneau', 'porc', 'volaille'].includes(r.proteine)).length).toBeLessThanOrEqual(6)
      expect(s.filter((r) => ['poisson', 'fruits-de-mer'].includes(r.proteine)).length).toBeGreaterThanOrEqual(2)
      expect(s.filter((r) => scoreSaison(r, INGREDIENT_PAR_ID, 12) <= -0.5).length).toBeLessThanOrEqual(1)
    }
  })
})

// ——— Export de la liste vers les notes ———
describe('export de la liste de courses en texte', () => {
  test('titre, rayons dans l’ordre du magasin, un article par ligne', async () => {
    const { listeEnTexte } = await import('./export')
    const texte = listeEnTexte(
      'Liste de courses · semaine du 14 déc.',
      [
        { nom: 'Lessive', rayon: 'maison' },
        { nom: 'Crème liquide', quantite: '1 brique de 20 cl', rayon: 'cremerie' },
        { nom: 'Carottes', quantite: '5', rayon: 'fruits-legumes' },
      ],
      ['fruits-legumes', 'cremerie', 'maison'],
    )
    expect(texte.split('\n')).toEqual([
      'Liste de courses · semaine du 14 déc.',
      '',
      '🥕 FRUITS ET LÉGUMES',
      'Carottes : 5',
      '',
      '🧀 CRÈMERIE, FRAIS',
      'Crème liquide : 1 brique de 20 cl',
      '',
      '🧴 MAISON, HYGIÈNE',
      'Lessive',
    ])
  })
})
