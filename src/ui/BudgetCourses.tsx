import { useState, type FormEvent } from 'react'
import { ajouterTicket, bilanBudget, budgetSemaine, formaterEuros, lireMontant, supprimerTicket, ticketsDeLaSemaine } from '../logique/budget'
import { formaterJourComplet } from '../logique/dates'
import { modifier, useEtat } from '../logique/magasin'

/** Budget courses de la semaine : ce qui reste, et la saisie du total des tickets de caisse. */
export function BudgetCourses({ debut }: { debut: string }) {
  const etat = useEtat()
  const [saisie, setSaisie] = useState('')
  const [erreur, setErreur] = useState(false)
  const budget = budgetSemaine(etat.reglages)
  if (budget === 0) return null

  const tickets = ticketsDeLaSemaine(etat, debut)
  const { depense, reste } = bilanBudget(tickets, budget)

  const noter = (ev: FormEvent) => {
    ev.preventDefault()
    const montant = lireMontant(saisie)
    setErreur(montant === null)
    if (montant === null) return
    modifier((e) => ajouterTicket(e, debut, montant))
    setSaisie('')
  }

  return (
    <div className="bloc budget">
      <h2>Budget courses</h2>
      <p className="reste">
        <strong>{formaterEuros(Math.abs(reste))}</strong> {reste < 0 ? 'de dépassement' : 'restants'} sur {formaterEuros(budget)}
      </p>
      <div className={`progression ${reste < 0 ? 'depassee' : ''}`}>
        <span style={{ width: `${Math.min(100, (depense / budget) * 100)}%` }} />
      </div>
      <form className="ajout" onSubmit={noter}>
        <input
          className="champ"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Total du ticket : 63,40"
          aria-label="Total du ticket de caisse, en euros"
          aria-invalid={erreur}
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value)
            setErreur(false)
          }}
        />
        <button className="btn" disabled={!saisie.trim()} aria-label="Noter le ticket">
          +
        </button>
      </form>
      {erreur && (
        <div className="alerte" role="alert">
          Tapez un montant en euros, par exemple 63,40.
        </div>
      )}
      {tickets.length > 0 && (
        <details>
          <summary>
            {tickets.length} ticket{tickets.length > 1 ? 's' : ''}, {formaterEuros(depense)}
          </summary>
          <ul>
            {[...tickets].reverse().map((t) => (
              <li key={t.id}>
                <span>{formaterJourComplet(t.date)}</span>
                <span>{formaterEuros(t.montant)}</span>
                <button
                  className="btn discret"
                  aria-label={`Supprimer le ticket de ${formaterEuros(t.montant)}`}
                  onClick={() => modifier((e) => supprimerTicket(e, debut, t.id))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
