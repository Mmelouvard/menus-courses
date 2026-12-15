import { useState } from 'react'
import { basculerFavori, basculerSelection, noter } from '../logique/actions'
import { nutritionRecette } from '../logique/nutrition'
import { aCompleter, copieModifiable, supprimerRecette } from '../logique/recettesPerso'
import { useSynchro } from '../synchro/controleur'
import { libelleSemaine } from '../logique/dates'
import { modifier } from '../logique/magasin'
import { formaterQuantiteRecette, nomAuPluriel } from '../logique/quantites'
import { estDeSaison, estLongue, raisonBlocage, raisonExclusion } from '../logique/suggestions'
import { Etoiles, Feuille, Meta, Stepper, Tuile } from './composants'
import { useApp, useDonnees } from './contexte'

const NOM_PROTEINE: Record<string, string> = {
  boeuf: 'Bœuf', veau: 'Veau', agneau: 'Agneau', porc: 'Porc', volaille: 'Volaille', poisson: 'Poisson',
  'fruits-de-mer': 'Fruits de mer', oeufs: 'Œufs', legumineuses: 'Légumineuses', fromage: 'Fromage', vegetal: 'Végétal',
}

export function FicheRecette(props: { recetteId: string; couverts?: number; onFermer: () => void }) {
  const { debut, editerRecette } = useApp()
  const { etat, parId, contexte, ingredients, recettes, nutrition } = useDonnees(debut)
  const recette = parId.get(props.recetteId)
  const [couverts, setCouverts] = useState(props.couverts ?? etat.reglages.couverts)
  const partage = useSynchro().email !== null
  if (!recette) return null

  const avis = etat.avis[recette.id] ?? {}
  const facteur = couverts / recette.portions
  const semaine = etat.semaines[debut]
  const enChoix = semaine && !semaine.repas
  const choisie = semaine?.selection.includes(recette.id) ?? false
  const selection = (semaine?.selection ?? []).map((id) => parId.get(id)!).filter(Boolean)
  const blocage = enChoix ? raisonBlocage(recette, selection, etat.reglages, semaine.nbRepas) : null
  const exclusion = raisonExclusion(recette, contexte)
  const passages = Object.values(etat.semaines)
    .filter((s) => s.repas?.some((r) => r.recetteId === recette.id))
    .map((s) => s.debut)
    .sort()
  const perso = etat.recettesPerso.some((r) => r.id === recette.id)
  const valeurs = nutritionRecette(recette, nutrition)
  const manque = perso ? aCompleter(recette, ingredients) : []
  const supprimer = () => {
    const prevue = Object.values(etat.semaines).some((s) => s.selection.includes(recette.id) || s.repas?.some((r) => r.recetteId === recette.id))
    const message = [
      `Supprimer la recette « ${recette.titre} » ?`,
      prevue ? 'Elle sera aussi retirée des menus où elle est prévue.' : '',
      partage ? 'Elle disparaîtra de tous les téléphones du compte.' : '',
    ]
      .filter(Boolean)
      .join('\n')
    if (!confirm(message)) return
    props.onFermer()
    modifier((e) => supprimerRecette(e, recette.id))
  }

  return (
    <Feuille titre={recette.titre} onFermer={props.onFermer}>
      <div className="haut">
        <button className="btn-rond" aria-label="Fermer" onClick={props.onFermer}>
          ✕
        </button>
        <button
          className="btn-rond"
          aria-label={avis.favori ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          aria-pressed={!!avis.favori}
          onClick={() => modifier((e) => basculerFavori(e, recette.id))}
        >
          {avis.favori ? '❤️' : '🤍'}
        </button>
      </div>
      <Tuile recette={recette} />
      <div className="contenu">
        <h1>{recette.titre}</h1>
        <Meta recette={recette} deSaison={estDeSaison(recette, ingredients, contexte.mois)} />
        <div className="badges">
          {recette.tempsPreparation > 0 && <span className="badge">Préparation {recette.tempsPreparation} min</span>}
          {recette.tempsCuisson > 0 && <span className="badge">Cuisson {recette.tempsCuisson} min</span>}
          <span className="badge">{NOM_PROTEINE[recette.proteine]}</span>
          {estLongue(recette, etat.reglages) && <span className="badge">Plutôt le week-end</span>}
        </div>
        {valeurs.parPart.kcal > 0 && (
          <p className="texte-doux" style={{ margin: '8px 0 0' }}>
            🔥 ≈ {Math.round(valeurs.parPart.kcal)} kcal par part · protéines {Math.round(valeurs.parPart.proteines)} g · glucides{' '}
            {Math.round(valeurs.parPart.glucides)} g · lipides {Math.round(valeurs.parPart.lipides)} g
            {valeurs.manquants.length > 0 && ` (sans ${valeurs.manquants.join(', ').toLowerCase()})`}
          </p>
        )}

        <div className="ligne-reglage">
          <span className="libelle">Ma note</span>
          <Etoiles note={avis.note} onNoter={(n) => modifier((e) => noter(e, recette.id, n))} />
        </div>
        {avis.note !== undefined && avis.note <= 2 && (
          <p className="texte-doux">Notée {avis.note}/5 : elle ne sera plus proposée dans les suggestions.</p>
        )}
        {passages.length > 0 && (
          <p className="texte-doux">Au menu : {passages.map((d) => libelleSemaine(d).toLowerCase()).join(', ')}</p>
        )}

        {enChoix && (
          <div className="rangee-boutons">
            <button
              className={`btn large ${choisie ? 'secondaire' : ''}`}
              disabled={!choisie && !!blocage}
              onClick={() => modifier((e) => basculerSelection(e, debut, recette.id))}
            >
              {choisie ? '✓ Dans ma semaine (retirer)' : blocage ? blocage : '+ Ajouter à ma semaine'}
            </button>
          </div>
        )}
        {enChoix && !choisie && exclusion && <p className="texte-doux">Normalement écartée des suggestions : {exclusion.toLowerCase()}.</p>}

        <div className="bloc">
          <div className="ligne-reglage" style={{ paddingTop: 0 }}>
            <h2 style={{ margin: 0 }}>Ingrédients</h2>
            <Stepper valeur={couverts} min={1} max={12} onChange={setCouverts} libelle="couverts" />
          </div>
          <p className="texte-doux" style={{ margin: '6px 0' }}>
            Pour {couverts} personne{couverts > 1 ? 's' : ''}
          </p>
          {recette.ingredients.length === 0 && <p className="texte-doux">Pas encore d'ingrédients.</p>}
          <ul className="ingredients">
            {recette.ingredients.map((ir) => {
              const ing = ingredients.get(ir.id)
              if (!ing) return null
              const pluriel = ing.unite === 'piece' && !ing.libellePiece && ir.quantite * facteur > 1
              return (
                <li key={ir.id}>
                  <span className="q">{formaterQuantiteRecette(ir, ing, facteur)}</span>
                  <span>
                    {pluriel ? nomAuPluriel(ing) : ing.nom}
                    {ir.precision && <span className="p"> · {ir.precision}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="bloc">
          <h2>Préparation</h2>
          {recette.etapes.length === 0 && <p className="texte-doux">Pas encore d'étapes.</p>}
          <ol className="etapes">
            {recette.etapes.map((etape, i) => (
              <li key={i}>
                <span>{etape}</span>
              </li>
            ))}
          </ol>
        </div>
        {recette.source && (
          <p className="texte-doux">
            Source : {recette.source.url ? <a href={recette.source.url}>{recette.source.nom}</a> : recette.source.nom}
          </p>
        )}

        <div className="bloc">
          <h2>{perso ? 'Ma recette' : 'À mon goût'}</h2>
          {perso && manque.length > 0 && (
            <p className="a-completer">À compléter : {manque.join(', ')}.</p>
          )}
          {perso ? (
            <div className="rangee-boutons" style={{ margin: 0 }}>
              <button className="btn secondaire" onClick={() => editerRecette(recette)}>
                ✏️ Modifier
              </button>
              <button className="btn danger" onClick={supprimer}>
                🗑 Supprimer
              </button>
            </div>
          ) : (
            <>
              <p className="texte-doux" style={{ marginTop: 0 }}>
                Créez votre version de cette recette (quantités, ingrédients, étapes). L'originale reste disponible.
              </p>
              <button className="btn secondaire large" onClick={() => editerRecette(copieModifiable(recette, recettes.map((r) => r.id)))}>
                ✏️ Faire ma version
              </button>
            </>
          )}
        </div>
      </div>
    </Feuille>
  )
}
