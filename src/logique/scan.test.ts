import { describe, expect, test } from 'vitest'
import { ajouterPage, texteDeLaPage, type LigneLue } from './scan'

/** Page lue : « # » pour une ligne en gros caractères, « ~ » pour une ligne mal lue, ligne vide entre deux paragraphes. */
function page(texte: string): LigneLue[] {
  let paragraphe = 0
  const lignes: LigneLue[] = []
  for (const brute of texte.trim().split('\n')) {
    const l = brute.trim()
    if (!l) paragraphe++
    else lignes.push({ texte: l.replace(/^[#~] /, ''), confiance: l.startsWith('~ ') ? 20 : 93, hauteur: l.startsWith('# ') ? 70 : 30, paragraphe })
  }
  return lignes
}
const lire = (t: string) => texteDeLaPage(page(t))

describe('page de recette photographiée', () => {
  test('livre : titre sur deux lignes, lignes et mots coupés, numéro de page', () => {
    expect(
      lire(`
        PLATS D'HIVER

        # Blanquette de poulet
        # aux champignons

        Pour 4 personnes — Préparation : 25 min — Cuisson : 1 h 10

        INGRÉDIENTS

        800 g de blancs de poulet
        250 g de champignons
        de Paris
        20 cl de crème fraîche
        épaisse
        4 citron
        Sel, poivre

        PRÉPARATION

        Coupez le poulet. Nettoyez les champignons et émincez-
        les.

        Faites revenir le poulet 5 min. sans le laisser colorer. Salez, poi-
        vrez et servez.

        47
        ~ ;: ‘ pi $
      `),
    ).toBe(`Blanquette de poulet aux champignons
PLATS D'HIVER
Préparation : 25 min
Cuisson : 1 h 10
Pour 4 personnes

Ingrédients
800 g de blancs de poulet
250 g de champignons de Paris
20 cl de crème fraîche épaisse
½ citron
Sel, poivre

Préparation
Coupez le poulet. Nettoyez les champignons et émincez-les.
Faites revenir le poulet 5 min sans le laisser colorer. Salez, poivrez et servez.`)
  })

  test('magazine : titre en capitales, liste en continu aux puces mal lues, étapes numérotées', () => {
    expect(
      lire(`
        # TARTE AUX POIREAUX

        Pour 6 pers. • Préparation 20 min • Cuisson 45 min

        1 pâte brisée - 4 poireaux » 1 bûche de chèvre - 3 œufs » 20 cl de crème liquide «
        1 cuil. à soupe d'huile d'olive + 1 pincée de muscade » sel et poivre

        1. Lavez et émincez les poireaux. Faites-les fondre 15 min dans une poêle
        avec l'huile d'olive.

        2. Préchauffez le four à 180 °C (th. 6).
      `),
    ).toBe(`Tarte aux poireaux
Préparation 20 min
Cuisson 45 min
Pour 6 personnes

Ingrédients
1 pâte brisée
4 poireaux
1 bûche de chèvre
3 œufs
20 cl de crème liquide
1 cuil. à soupe d'huile d'olive
1 pincée de muscade
sel et poivre

Préparation
1. Lavez et émincez les poireaux. Faites-les fondre 15 min dans une poêle avec l'huile d'olive.
2. Préchauffez le four à 180 °C (th 6).`)
  })

  test("capture d'un site : temps sous leur libellé, puces, « Étape 1 »", () => {
    expect(
      lire(`
        # Pâtes au saumon

        Préparation Cuisson Repos
        10 min 15 min 5 min

        Ingrédients
        2 personnes

        < 200 g de tagliatelles
        e 2 pavés de saumon

        Préparation

        Étape 1
        Faire cuire les pâtes.

        Étape 2
        Ajouter le saumon.
      `),
    ).toBe(`Pâtes au saumon
Préparation 10 min
Cuisson 15 min
Repos 5 min
2 personnes

Ingrédients
200 g de tagliatelles
2 pavés de saumon

Préparation
Étape 1 Faire cuire les pâtes.
Étape 2 Ajouter le saumon.`)
  })

  test('ingrédients dans un encadré à droite, lus après les étapes', () => {
    const t = lire(`
      # Crumble aux pommes

      Préchauffer le four à 180 °C. Éplucher les pommes et les couper
      en morceaux.

      Verser la pâte et enfourner 35 min.

      Pour 6 personnes
      Cuisson : 35 min

      6 pommes
      150 g de farine
    `)
    expect(t.split('\n\n')).toEqual([
      'Crumble aux pommes\nPour 6 personnes\nCuisson : 35 min',
      'Ingrédients\n6 pommes\n150 g de farine',
      'Préparation\nPréchauffer le four à 180 °C. Éplucher les pommes et les couper en morceaux.\nVerser la pâte et enfourner 35 min.',
    ])
  })

  test('sous-titres écartés, étape « 1 Préparez » après la liste', () => {
    const t = lire(`
      # Quiche lorraine

      Pour la pâte :
      250 g de farine
      125 g de beurre

      Pour la garniture :
      4 œufs
      noix de muscade

      1 Préparez la pâte : mélangez la farine et le beurre.
      2 Battez les œufs.
    `)
    expect(t.split('\n\n').slice(1)).toEqual([
      'Ingrédients\n250 g de farine\n125 g de beurre\n4 œufs\nnoix de muscade',
      'Préparation\n1 Préparez la pâte : mélangez la farine et le beurre.\n2 Battez les œufs.',
    ])
  })

  test('erreurs de lecture habituelles des quantités', () => {
    const t = lire(`
      Ingrédients
      200 9 de farine
      2509 de sucre
      20 cI de lait
      1 I de bouillon
      Va oignon
      1C.às. de curry
      ½ C.àc. de cumin
    `)
    expect(t.split('\n').slice(1)).toEqual(['200 g de farine', '250 g de sucre', '20 cl de lait', '1 l de bouillon', '½ oignon', '1 c. à soupe de curry', '½ c. à café de cumin'])
  })

  test('rien de lisible', () => {
    expect(lire('~ ]J6 |{ zz\n12')).toBe('')
    expect(texteDeLaPage([])).toBe('')
  })
})

describe('recette sur deux pages', () => {
  const une = 'Lasagnes\nPour 6 personnes\n\nIngrédients\n2 aubergines'
  test('page suivante avec seulement des étapes', () => {
    const deux = lire('1. Couper les aubergines.\n2. Enfourner 40 min.')
    expect(ajouterPage(une, deux)).toBe(`${une}\n\nPréparation\n1. Couper les aubergines.\n2. Enfourner 40 min.`)
  })
  test('ingrédients et étapes des deux pages réunis', () => {
    expect(ajouterPage(`${une}\n\nPréparation\nCouper.`, 'Ingrédients\n250 g de ricotta\n\nPréparation\nEnfourner.')).toBe(
      `${une}\n250 g de ricotta\n\nPréparation\nCouper.\nEnfourner.`,
    )
  })
  test('texte vide ou page vide', () => {
    expect(ajouterPage('  ', une)).toBe(une)
    expect(ajouterPage(une, '')).toBe(une)
  })
})
