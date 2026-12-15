import { useState } from 'react'
import { chercherRecettes, FILTRES, type Filtre } from '../logique/recherche'
import { estDeSaison } from '../logique/suggestions'
import { Etoiles, Meta, Tuile } from './composants'
import { useApp, useDonnees } from './contexte'

export function EcranRecettes() {
  const { debut, ouvrirFiche, editerRecette } = useApp()
  const { etat, recettes, contexte, ingredients } = useDonnees(debut)
  const [texte, setTexte] = useState('')
  const [filtre, setFiltre] = useState<Filtre>('toutes')
  const idsPerso = new Set(etat.recettesPerso.map((r) => r.id))
  const trouvees = chercherRecettes(recettes, texte, filtre, {
    etat,
    ingredients,
    deSaison: (r) => estDeSaison(r, ingredients, contexte.mois),
  })

  return (
    <>
      <header className="entete">
        <div className="titre-avec-action">
          <h1>Recettes</h1>
          <button className="btn secondaire" onClick={() => editerRecette(null)}>
            ＋ Nouvelle recette
          </button>
        </div>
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
      {trouvees.length === 0 && filtre === 'perso' && !texte.trim() && (
        <div className="vide">
          <div className="grand">📝</div>
          <p>Vos recettes apparaîtront ici. Elles sont proposées dans les menus comme les autres.</p>
          <button className="btn" onClick={() => editerRecette(null)}>
            ＋ Créer ma première recette
          </button>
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
                {idsPerso.has(r.id) && <span className="etiquette-perso">perso</span>}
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
