import { describe, expect, test } from 'vitest'
import { creerSemaine, modifierReglages, supprimerSemaine } from './actions'
import {
  BUDGET_SEMAINE_DEFAUT,
  ajouterTicket,
  bilanBudget,
  budgetSemaine,
  formaterEuros,
  lireMontant,
  supprimerTicket,
  ticketsDeLaSemaine,
} from './budget'
import { ETAT_INITIAL, type Etat } from './etat'
import { fusionner } from './fusion'

const S = '2026-12-21'
const S2 = '2026-12-28'
const montants = (e: Etat, debut = S) => ticketsDeLaSemaine(e, debut).map((t) => t.montant).sort((a, b) => a - b)
/** Espace insécable (fine ou non) → espace simple, pour comparer. */
const simple = (t: string) => t.replace(/\s/g, ' ')

describe('budget courses de la semaine', () => {
  test('lit les montants tapés à la main', () => {
    expect(['63,40', '63.4', ' 63 € ', '1 234,5', '0,99', '12,'].map(lireMontant)).toEqual([63.4, 63.4, 63, 1234.5, 0.99, 12])
    expect(['', 'abc', '0', '-5', '12,345', '1,2,3'].map(lireMontant)).toEqual([null, null, null, null, null, null])
  })

  test('affiche les centimes seulement quand il y en a', () => {
    expect([63, 63.4].map((n) => simple(formaterEuros(n)))).toEqual(['63 €', '63,40 €'])
  })

  test('additionne les tickets au centime et calcule le reste', () => {
    const e = [0.1, 0.2, 63.4].reduce((etat, m) => ajouterTicket(etat, S, m), ETAT_INITIAL)
    expect(bilanBudget(ticketsDeLaSemaine(e, S), 200)).toEqual({ depense: 63.7, reste: 136.3 })
    expect(bilanBudget(ticketsDeLaSemaine(e, S), 50).reste).toBe(-13.7)
  })

  test('chaque semaine a ses tickets, et un ticket se supprime', () => {
    const e = ajouterTicket(ajouterTicket(ETAT_INITIAL, S, 50), S2, 80)
    expect([montants(e), montants(e, S2)]).toEqual([[50], [80]])
    expect(montants(supprimerTicket(e, S, ticketsDeLaSemaine(e, S)[0].id))).toEqual([])
  })

  test('supprimer le menu de la semaine garde les tickets', () => {
    const e = ajouterTicket(creerSemaine(ETAT_INITIAL, S, 4, 2), S, 50)
    expect(montants(supprimerSemaine(e, S))).toEqual([50])
  })

  test('un ticket noté sur chaque téléphone en même temps : les deux sont gardés', () => {
    const base = ajouterTicket(ETAT_INITIAL, S, 10)
    expect(montants(fusionner(base, ajouterTicket(base, S, 20), ajouterTicket(base, S, 30)))).toEqual([10, 20, 30])
  })

  test('un ticket supprimé d’un côté pendant que l’autre en ajoute un', () => {
    const base = ajouterTicket(ETAT_INITIAL, S, 10)
    const local = supprimerTicket(base, S, ticketsDeLaSemaine(base, S)[0].id)
    expect(montants(fusionner(base, local, ajouterTicket(base, S, 30)))).toEqual([30])
  })

  test('un téléphone mis à jour plus tard n’écrase pas le budget choisi sur l’autre', () => {
    // La base enregistrée par l'ancienne version ne connaît ni les tickets ni le budget.
    const { tickets: _, ...ancienne } = ETAT_INITIAL
    const base = ancienne as Etat
    const local = ETAT_INITIAL // ce que charge la nouvelle version, sans rien toucher
    const distant = ajouterTicket(modifierReglages(ETAT_INITIAL, { budgetSemaine: 140 }), S, 42)
    const r = fusionner(base, local, distant)
    expect([budgetSemaine(r.reglages), montants(r)]).toEqual([140, [42]])
    expect(budgetSemaine(ETAT_INITIAL.reglages)).toBe(BUDGET_SEMAINE_DEFAUT)
  })
})
