import { describe, expect, test } from 'vitest'
import { RECETTES_BASE, TOUS_INGREDIENTS } from '../data/catalogue'
import { CORRESPONDANCES } from '../data/nutrition'
import { lireRecetteDictee, type ContexteDictee, type RecetteDictee } from './dictee'

const frequence = new Map<string, number>()
for (const r of RECETTES_BASE) for (const i of r.ingredients) frequence.set(i.id, (frequence.get(i.id) ?? 0) + 1)
const ctx: ContexteDictee = { catalogue: TOUS_INGREDIENTS, frequence, poidsPiece: (id) => CORRESPONDANCES[id]?.g }
const lire = (t: string) => lireRecetteDictee(t, ctx)
const lignes = (r: RecetteDictee) => r.lignes.map((l) => [l.ingredient.id, l.quantite, l.unite, ...(l.precision ? [l.precision] : [])])

describe('recette dictée', () => {
  test('dictée sans ponctuation (Android)', () => {
    const r = lire(
      'poulet au curry pour 4 personnes préparation 15 minutes cuisson 30 minutes ingrédients 600 grammes de poulet 2 oignons 1 boîte de lait de coco 2 cuillères à soupe de curry du sel et du poivre étapes faire revenir les oignons dans un peu d’huile ensuite ajouter le poulet et le curry puis verser le lait de coco et laisser mijoter 20 minutes',
    )
    expect([r.titre, r.emoji, r.portions, r.preparation, r.cuisson]).toEqual(['Poulet au curry', '🍛', 4, 15, 30])
    expect(lignes(r)).toEqual([
      ['poulet-filet', 600, 'g'],
      ['oignon', 2, 'piece'],
      ['lait-coco', 400, 'ml'],
      ['curry', 2, 'cas'],
      ['sel', 1, 'pincee'],
      ['poivre', 1, 'pincee'],
    ])
    expect(r.etapes).toEqual([
      'Faire revenir les oignons dans un peu d’huile.',
      'Ajouter le poulet et le curry.',
      'Verser le lait de coco et laisser mijoter 20 minutes.',
    ])
  })

  test('dictée ponctuée (iPhone)', () => {
    const r = lire(
      'Gratin dauphinois. Pour 6 personnes. Préparation : 20 minutes. Cuisson : 1 heure. Ingrédients : 1,5 kg de pommes de terre, 50 cl de crème liquide, 2 gousses d’ail, du beurre, de la muscade. Étapes : Préchauffer le four à 180 degrés. Éplucher et couper les pommes de terre en fines rondelles. Disposer dans un plat beurré, verser la crème et enfourner 1 heure.',
    )
    expect([r.titre, r.emoji, r.portions, r.preparation, r.cuisson]).toEqual(['Gratin dauphinois', '🥘', 6, 20, 60])
    expect(lignes(r)).toEqual([
      ['pomme-de-terre', 1500, 'g'],
      ['creme-liquide', 500, 'ml'],
      ['ail', 2, 'piece'],
      ['beurre', 0, 'g'],
      ['muscade', 0, 'g'],
    ])
    expect(r.etapes).toHaveLength(3)
    expect(r.etapes[2]).toBe('Disposer dans un plat beurré, verser la crème et enfourner 1 heure.')
  })

  test('recette collée depuis un site', () => {
    const r = lire(`Tarte aux poireaux
Ingrédients
1 pâte brisée
3 poireaux
200 g de lardons (fumés)
3 œufs
20 cl de crème fraîche
Sel, poivre
Préparation
1. Émincer les poireaux et les faire fondre 10 min dans du beurre.
2. Faire revenir les lardons.
3. Battre les œufs avec la crème, ajouter poireaux et lardons, verser sur la pâte.
4. Cuire 35 min à 180 °C.`)
    expect([r.titre, r.emoji, r.portions, r.preparation, r.cuisson]).toEqual(['Tarte aux poireaux', '🥧', undefined, undefined, undefined])
    expect(lignes(r)).toEqual([
      ['pate-brisee', 1, 'piece'],
      ['poireau', 3, 'piece'],
      ['lardons', 200, 'g', 'fumés'],
      ['oeuf', 3, 'piece'],
      ['creme-fraiche', 200, 'ml'],
      ['sel', 1, 'pincee'],
      ['poivre', 1, 'pincee'],
    ])
    expect(r.etapes).toEqual([
      'Émincer les poireaux et les faire fondre 10 min dans du beurre.',
      'Faire revenir les lardons.',
      'Battre les œufs avec la crème, ajouter poireaux et lardons, verser sur la pâte.',
      'Cuire 35 min à 180 °C.',
    ])
  })

  test('sans en-têtes : ingrédients après le nom, étapes au premier verbe', () => {
    const r = lire('pâtes carbonara pour 2 personnes 200 g de spaghetti 150 g de lardons 2 jaunes d’oeufs 50 g de parmesan faire cuire les pâtes puis mélanger avec le reste')
    expect([r.titre, r.emoji, r.portions]).toEqual(['Pâtes carbonara', '🍝', 2])
    expect(lignes(r)).toEqual([
      ['spaghetti', 200, 'g'],
      ['lardons', 150, 'g'],
      ['oeuf', 2, 'piece', 'jaunes'],
      ['parmesan', 50, 'g'],
    ])
    expect(r.etapes).toEqual(['Faire cuire les pâtes.', 'Mélanger avec le reste.'])
  })

  test('ingrédients inconnus créés, unités et nombres en lettres', () => {
    const r = lire(
      'salade de quinoa ingrédients 150 g de quinoa 2 mangues 100 g de feta un demi-citron une pincée de piment d’Espelette quelques feuilles de menthe un filet d’huile d’olive 1 tête d’ail 3 pommes de terre',
    )
    expect(r.titre).toBe('Salade de quinoa')
    const mangue = r.lignes[1]
    expect([mangue.ingredient.nom, mangue.nouveau, mangue.ingredient.unite, mangue.ingredient.rayon, mangue.quantite]).toEqual(['Mangue', true, 'piece', 'fruits-legumes', 2])
    expect(lignes(r).filter((l) => l[0] !== mangue.ingredient.id)).toEqual([
      ['quinoa', 150, 'g'],
      ['feta', 100, 'g'],
      ['citron', 0.5, 'piece'],
      ['piment-espelette', 1, 'pincee'],
      ['menthe', 0, 'piece', 'quelques feuilles'],
      ['huile-olive', 1, 'cas', 'un filet'],
      ['ail', 0, 'piece', '1 tête'],
      ['pomme-de-terre', 450, 'g'],
    ])
  })

  test('cas particuliers', () => {
    expect(lire('crêpes de ma grand-mère')).toEqual({ titre: 'Crêpes de ma grand-mère', emoji: undefined, lignes: [], etapes: [] })
    expect(lire('la recette du poulet basquaise cuisson 1h30').titre).toBe('Poulet basquaise')
    expect(lire('la recette du poulet basquaise cuisson 1h30').cuisson).toBe(90)
    expect(lire('soupe prête en une demi-heure').preparation).toBe(30)
    const r = lire('ingrédients 1 boîte de 400 g de tomates concassées 50 g de noix du lait d’amande 2 tranches de jambon le jus d’un citron de l’eau')
    expect(lignes(r).map((l) => l.slice(0, 3))).toEqual([
      ['tomates-concassees', 1, 'piece'],
      ['noix', 50, 'g'],
      [r.lignes[2].ingredient.id, 0, 'g'],
      ['jambon-blanc', 2, 'piece'],
      ['citron', 1, 'piece'],
    ])
    expect(r.lignes[2].ingredient.nom).toBe('Lait d’amande')
    expect(r.lignes[4].precision).toBe('le jus')
    expect(lignes(lire('ingrédients\n1 c. à café de cumin\n1 c. à c. de curcuma\n2 c. à soupe de curry'))).toEqual([
      ['cumin', 1, 'cac'],
      ['curcuma', 1, 'cac'],
      ['curry', 2, 'cas'],
    ])
  })
})
