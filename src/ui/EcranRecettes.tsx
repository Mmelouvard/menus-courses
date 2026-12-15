import { useState } from 'react'
import { INGREDIENT_PAR_ID } from '../data/catalogue'
import type { Recette } from '../data/types'
import { estPoisson, estViande, tempsTotal } from '../data/types'
import { estDeSaison } from '../logique/suggestions'
import { Etoiles, Meta, Tuile, contient } from './composants'
import { useApp, useDonnees } from './contexte'

type Filtre = 'toutes' | 'favoris' | 'vegetarien' | 'poisson' | 'viande' | 'rapide' | 'saison'

const FILTRES: [Filtre, string][] = [
  ['toutes', 'Toutes'],
  ['favoris', '❤️ Favoris'],
  ['saison', '🍃 De saison'],
  ['rapide', '⚡ Rapide'],
  ['vegetarien', '🥗 Végé'],
  ['poisson', '🐟 Poisson'],
  ['viande', '🥩 Viande'],
]

export function EcranRecettes() {
  const { debut, ouvrirFiche } = useApp()
  const { etat, recettes, contexte } = useDonnees(debut)
  const [texte, setTexte] = useState('')
  const [filtre, setFiltre] = useState<Filtre>('toutes')

  const garder = (r: Recette): boolean => {
    switch (filtre) {
      case 'favoris':
        return !!etat.avis[r.id]?.favori
      case 'vegetarien':
        return !estViande(r) && !estPoisson(r)
      case 'poisson':
        return estPoisson(r)
      case 'viande':
        return estViande(r)
      case 'rapide':
        return tempsTotal(r) <= 30
      case 'saison':
        return estDeSaison(r, INGREDIENT_PAR_ID, contexte.mois)
      default:
        return true
    }
  }
  const trouvees = recettes
    .filter((r) => garder(r) && (contient(r.titre, texte) || r.ingredients.some((i) => contient(INGREDIENT_PAR_ID.get(i.id)?.nom ?? '', texte))))
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))

  return (
    <>
      <header className="entete">
        <h1>Recettes</h1>
        <input
          className="champ"
          style={{ marginTop: 10 }}
          placeholder="Chercher un plat ou un ingrédient…"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
        />
        <div className="puces" style={{ marginTop: 10 }}>
          {FILTRES.map(([f, libelle]) => (
            <button key={f} className={`puce ${filtre === f ? 'active' : ''}`} onClick={() => setFiltre(f)}>
              {libelle}
            </button>
          ))}
        </div>
      </header>
      <p className="texte-doux">
        {trouvees.length} recette{trouvees.length > 1 ? 's' : ''}
      </p>
      {trouvees.length === 0 && filtre === 'favoris' && (
        <div className="vide">
          <div className="grand">🤍</div>
          <p>Touchez le cœur d'une recette pour l'ajouter à vos favoris.</p>
        </div>
      )}
      <div className="liste-recettes">
        {trouvees.map((r) => (
          <button key={r.id} className="ligne-recette" onClick={() => ouvrirFiche(r.id)}>
            <Tuile recette={r} />
            <span className="texte">
              <strong>
                {etat.avis[r.id]?.favori && '❤️ '}
                {r.titre}
              </strong>
              <Meta recette={r} />
              {etat.avis[r.id]?.note && <Etoiles note={etat.avis[r.id].note} />}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
