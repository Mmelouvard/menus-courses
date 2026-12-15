import { ajouterJours, formaterJourMois, libelleSemaine } from '../logique/dates'
import { useApp } from './contexte'

export function NavSemaine() {
  const { debut, setDebut } = useApp()
  return (
    <div className="semaine-nav">
      <button className="btn-rond" aria-label="Semaine précédente" onClick={() => setDebut(ajouterJours(debut, -7))}>
        ‹
      </button>
      <div className="titre">
        <h1>{libelleSemaine(debut)}</h1>
        <small>
          du {formaterJourMois(debut)} au {formaterJourMois(ajouterJours(debut, 6))}
        </small>
      </div>
      <button className="btn-rond" aria-label="Semaine suivante" onClick={() => setDebut(ajouterJours(debut, 7))}>
        ›
      </button>
    </div>
  )
}
