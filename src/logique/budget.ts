import { isoDuJour } from './dates'
import type { Etat, Reglages, Ticket } from './etat'
import { nouvelId } from './journal'

// Budget courses de la semaine : on note le total de chaque ticket de caisse, l'appli affiche ce qui reste.
// Les tickets sont rangés par semaine de menu (celle affichée au moment de la saisie), à part de la liste
// de courses : supprimer un menu ne fait pas disparaître ce qui a été dépensé.

export const BUDGET_SEMAINE_DEFAUT = 200

/** Budget de la semaine en euros ; 0 : pas de suivi. */
export const budgetSemaine = (r: Reglages): number => r.budgetSemaine ?? BUDGET_SEMAINE_DEFAUT

const auCentime = (n: number) => Math.round(n * 100) / 100

/** Lit un montant tapé à la main (« 63,40 », « 1 234.5 € »). null si ce n'est pas un montant positif. */
export function lireMontant(texte: string): number | null {
  const propre = texte.replace(/[\s€]/g, '').replace(',', '.')
  if (!/^\d+(\.\d{0,2})?$/.test(propre)) return null
  const n = Number(propre)
  return n > 0 ? n : null
}

const EXACT = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const ROND = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** « 63,40 € », ou « 63 € » quand le montant est rond. */
export const formaterEuros = (n: number) => (Number.isInteger(n) ? ROND : EXACT).format(n)

export function ticketsDeLaSemaine(e: Etat, debut: string): Ticket[] {
  return e.tickets[debut] ?? []
}

export function bilanBudget(tickets: readonly Ticket[], budget: number) {
  const depense = auCentime(tickets.reduce((s, t) => s + t.montant, 0))
  return { depense, reste: auCentime(budget - depense) }
}

const majTickets = (e: Etat, debut: string, f: (l: Ticket[]) => Ticket[]): Etat => ({
  ...e,
  tickets: { ...e.tickets, [debut]: f(ticketsDeLaSemaine(e, debut)) },
})

export function ajouterTicket(e: Etat, debut: string, montant: number, date: string = isoDuJour()): Etat {
  return majTickets(e, debut, (l) => [...l, { id: nouvelId('t'), montant: auCentime(montant), date }])
}

export function supprimerTicket(e: Etat, debut: string, id: string): Etat {
  return majTickets(e, debut, (l) => l.filter((t) => t.id !== id))
}
