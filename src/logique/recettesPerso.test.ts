import { describe, expect, test } from 'vitest'
import { INGREDIENT_PAR_ID, RECETTES_BASE } from '../data/catalogue'
import type { Ingredient, Recette } from '../data/types'
import { basculerSelection, creerSemaine, noter, toutesRecettes, validerSemaine } from './actions'
import { calculerListe, ingredientsDuPlacard } from './courses'
import { ETAT_INITIAL } from './etat'
import {
  aCompleter,
  copieModifiable,
  devinerFeculent,
  devinerProteine,
  enregistrerRecette,
  idUnique,
  slug,
  supprimerRecette,
  tousIngredients,
  verifierRecettePerso,
} from './recettesPerso'

const S = '2026-12-14'

const citronnelle: Ingredient = { id: 'perso-citronnelle', nom: 'Citronnelle fraîche', rayon: 'fruits-legumes', unite: 'piece', libellePiece: 'tige' }

const maRecette: Recette = {
  id: 'perso-poulet-citronnelle',
  titre: 'Poulet à la citronnelle',
  emoji: '🍗',
  portions: 4,
  tempsPreparation: 15,
  tempsCuisson: 20,
  prix: 2,
  proteine: 'volaille',
  feculent: 'riz',
  ingredients: [
    { id: 'poulet-filet', quantite: 600, unite: 'g' },
    { id: 'perso-citronnelle', quantite: 2, unite: 'piece' },
  ],
  etapes: ['Émincer le poulet.', 'Faire sauter avec la citronnelle.'],
  source: { nom: 'Recette perso' },
}

describe('recettes perso', () => {
  test('identifiants lisibles et uniques', () => {
    expect(slug('Bœuf sauté aux oignons !')).toBe('boeuf-saute-aux-oignons')
    expect(slug('   ')).toBe('sans-nom')
    expect(idUnique('Pho', [])).toBe('perso-pho')
    expect(idUnique('Pho', ['perso-pho', 'perso-pho-2'])).toBe('perso-pho-3')
  })

  test('enregistrer ajoute la recette et ses nouveaux ingrédients, puis la remplace', () => {
    const e = enregistrerRecette(ETAT_INITIAL, maRecette, [citronnelle, { ...citronnelle, id: 'perso-inutile' }])
    expect(e.recettesPerso.map((r) => r.id)).toEqual([maRecette.id])
    expect(e.ingredientsPerso.map((i) => i.id)).toEqual(['perso-citronnelle']) // seuls ceux utilisés
    expect(toutesRecettes(e)).toHaveLength(RECETTES_BASE.length + 1)

    const e2 = enregistrerRecette(e, { ...maRecette, titre: 'Poulet citronnelle' }, [citronnelle])
    expect(e2.recettesPerso).toHaveLength(1)
    expect(e2.recettesPerso[0].titre).toBe('Poulet citronnelle')
    expect(e2.ingredientsPerso).toHaveLength(1) // pas de doublon
  })

  test('la recette perso arrive dans la liste de courses, au bon rayon et pour le bon nombre', () => {
    const e = enregistrerRecette(ETAT_INITIAL, maRecette, [citronnelle])
    const ingredients = new Map(tousIngredients(e).map((i) => [i.id, i]))
    const lignes = calculerListe([{ recette: maRecette, couverts: 2 }], ingredients, ingredientsDuPlacard(tousIngredients(e), e.reglages))
    const ligne = lignes.find((l) => l.id === 'perso-citronnelle')
    expect(ligne?.ingredient.rayon).toBe('fruits-legumes')
    expect(ligne?.quantite).toBe(1) // 2 tiges pour 4 → 1 pour 2
  })

  test('supprimer la retire aussi des menus et des notes', () => {
    let e = enregistrerRecette(ETAT_INITIAL, maRecette, [citronnelle])
    e = creerSemaine(e, S, 2, 2)
    e = basculerSelection(e, S, maRecette.id)
    e = basculerSelection(e, S, RECETTES_BASE[0].id)
    e = validerSemaine(e, S, e.reglages)
    e = noter(e, maRecette.id, 5)
    const apres = supprimerRecette(e, maRecette.id)
    expect(apres.recettesPerso).toEqual([])
    expect(apres.semaines[S].selection).toEqual([RECETTES_BASE[0].id])
    expect(apres.semaines[S].repas?.map((r) => r.recetteId)).toEqual([RECETTES_BASE[0].id])
    expect(apres.avis[maRecette.id]).toBeUndefined()
  })

  test('copie d’une recette de base : nouvel identifiant, même contenu, indépendante', () => {
    const base = RECETTES_BASE[0]
    const copie = copieModifiable(base, RECETTES_BASE.map((r) => r.id))
    expect(copie.id).toMatch(/^perso-/)
    expect(copie.titre).toBe(`${base.titre} (ma version)`)
    copie.ingredients[0].quantite = 999
    expect(base.ingredients[0].quantite).not.toBe(999)
  })

  test('vérification avant enregistrement', () => {
    const ingredients = new Map([...INGREDIENT_PAR_ID, [citronnelle.id, citronnelle]])
    expect(verifierRecettePerso(maRecette, ingredients)).toEqual([])
    // Seul le nom est obligatoire.
    const vide = { ...maRecette, titre: ' ', ingredients: [], etapes: [], tempsPreparation: 0, tempsCuisson: 0 }
    expect(verifierRecettePerso(vide, ingredients)).toEqual(['Donnez un nom à la recette.'])
    const brouillon = { ...vide, titre: 'Gratin de mamie' }
    expect(verifierRecettePerso(brouillon, ingredients)).toEqual([])
    expect(aCompleter(brouillon, ingredients)).toEqual(['les ingrédients', 'les étapes', 'le temps'])
    const sansQuantite = { ...maRecette, ingredients: [{ id: 'poulet-filet', quantite: 0, unite: 'g' as const }] }
    expect(verifierRecettePerso(sansQuantite, ingredients)).toEqual([])
    expect(aCompleter(sansQuantite, ingredients)).toEqual([`la quantité de ${INGREDIENT_PAR_ID.get('poulet-filet')!.nom.toLowerCase()}`])
    expect(aCompleter(maRecette, ingredients)).toEqual([])
    const fausseVege = { ...maRecette, proteine: 'vegetal' as const }
    expect(verifierRecettePerso(fausseVege, ingredients)[0]).toMatch(/viande/)
  })

  test('quantité non précisée : le nom seul dans la liste de courses', () => {
    const ingredients = new Map([...INGREDIENT_PAR_ID, [citronnelle.id, citronnelle]])
    const r = { ...maRecette, ingredients: [{ id: 'poulet-filet', quantite: 0, unite: 'g' as const }, { id: 'perso-citronnelle', quantite: 0, unite: 'piece' as const }] }
    const lignes = calculerListe([{ recette: r, couverts: 2 }], ingredients, new Set())
    const ligne = (id: string) => lignes.find((l) => l.id === id)!
    expect([ligne('perso-citronnelle').achat, ligne('perso-citronnelle').besoin]).toEqual(['', undefined]) // pas de « 0 tige »
    expect(ligne('poulet-filet').besoin).toBeUndefined() // pas de « Besoin : 0 g »
    expect(ligne('poulet-filet').achat).not.toMatch(/^0/)
  })
})

describe('type de plat deviné', () => {
  const ing = (id: string) => INGREDIENT_PAR_ID.get(id)!
  test('viande, poisson, rien', () => {
    expect(devinerProteine([ing('oignon'), ing('poulet-filet')])).toBe('volaille')
    expect(devinerProteine([ing('porc-echine')])).toBe('porc')
    expect(devinerProteine([ing('crevettes')])).toBe('fruits-de-mer')
    expect(devinerProteine([ing('saumon-pave')])).toBe('poisson')
    expect(devinerProteine([ing('oignon'), ing('carotte')])).toBeNull()
  })
  test('féculent', () => {
    expect(devinerFeculent([ing('oignon'), ing('pomme-de-terre')])).toBe('pommes-de-terre')
    expect(devinerFeculent([ing('carotte')])).toBeNull()
  })
})
