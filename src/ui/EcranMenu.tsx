import { useMemo, useState } from 'react'
import { INGREDIENT_PAR_ID } from '../data/catalogue'
import type { Recette } from '../data/types'
import {
  autresSuggestions,
  basculerSelection,
  changerCouvertsRepas,
  changerCouvertsSemaine,
  changerNbRepas,
  creerSemaine,
  deplacer,
  modifierChoix,
  supprimerSemaine,
  validerSemaine,
} from '../logique/actions'
import { JOURS, ajouterJours, formaterJourMois } from '../logique/dates'
import type { Creneau, Semaine } from '../logique/etat'
import { modifier } from '../logique/magasin'
import { TOUS_LES_CRENEAUX, tropLongPourLeCreneau } from '../logique/planning'
import {
  bilanSelection,
  estDeSaison,
  estLongue,
  genererSuggestions,
  raisonBlocage,
  raisonExclusion,
} from '../logique/suggestions'
import { Feuille, Meta, Stepper, Tuile, contient } from './composants'
import { useApp, useDonnees } from './contexte'
import { NavSemaine } from './NavSemaine'

export function EcranMenu() {
  const { debut } = useApp()
  const { etat } = useDonnees(debut)
  const semaine = etat.semaines[debut]
  return (
    <>
      <header className="entete">
        <NavSemaine />
      </header>
      {!semaine ? <Demarrage /> : semaine.repas ? <Planning semaine={semaine} /> : <Choix semaine={semaine} />}
    </>
  )
}

// ——— 1. Démarrer la semaine ———

function Demarrage() {
  const { debut } = useApp()
  const { etat } = useDonnees(debut)
  const precedente = Object.values(etat.semaines).sort((a, b) => b.debut.localeCompare(a.debut))[0]
  const [nbRepas, setNbRepas] = useState(precedente?.nbRepas ?? 5)
  const [couverts, setCouverts] = useState(etat.reglages.couverts)
  return (
    <div className="bloc">
      <h2>Combien de repas cette semaine ?</h2>
      <div className="ligne-reglage">
        <span className="libelle">Repas à cuisiner</span>
        <Stepper valeur={nbRepas} min={1} max={14} onChange={setNbRepas} libelle="repas" />
      </div>
      <div className="ligne-reglage">
        <span className="libelle">Personnes</span>
        <Stepper valeur={couverts} min={1} max={12} onChange={setCouverts} libelle="personnes" />
      </div>
      <div className="rangee-boutons">
        <button className="btn large" onClick={() => modifier((e) => creerSemaine(e, debut, nbRepas, couverts))}>
          Voir les suggestions
        </button>
      </div>
    </div>
  )
}

// ——— 2. Choisir les recettes ———

function Choix({ semaine }: { semaine: Semaine }) {
  const { debut, ouvrirFiche } = useApp()
  const { etat, parId, contexte, recettes } = useDonnees(debut)
  const { reglages } = etat
  const [recherche, setRecherche] = useState(false)

  const suggestions = useMemo(
    () => genererSuggestions(contexte, { nb: reglages.nbSuggestions, graine: semaine.graine, exclure: new Set(semaine.ecartees) }),
    [contexte, reglages.nbSuggestions, semaine.graine, semaine.ecartees],
  )
  const selection = semaine.selection.map((id) => parId.get(id)).filter((r): r is Recette => !!r)
  const bilan = bilanSelection(selection, reglages, semaine.nbRepas)
  const complet = selection.length === semaine.nbRepas
  const horsGrille = selection.filter((r) => !suggestions.includes(r))

  const basculer = (r: Recette) => modifier((e) => basculerSelection(e, debut, r.id))
  const plusDeSuggestions = () => {
    const ecartees = new Set([...semaine.ecartees, ...suggestions.map((r) => r.id)])
    const restantes = recettes.filter((r) => !ecartees.has(r.id) && raisonExclusion(r, contexte) === null).length
    modifier((e) => autresSuggestions(e, debut, suggestions.map((r) => r.id), restantes < reglages.nbSuggestions / 2))
  }

  return (
    <>
      <div className="bloc">
        <div className="ligne-reglage" style={{ paddingTop: 0 }}>
          <span className="libelle">Repas</span>
          <Stepper valeur={semaine.nbRepas} min={1} max={14} onChange={(v) => modifier((e) => changerNbRepas(e, debut, v))} libelle="repas" />
        </div>
        <div className="ligne-reglage" style={{ paddingBottom: 0 }}>
          <span className="libelle">Personnes</span>
          <Stepper valeur={semaine.couverts} min={1} max={12} onChange={(v) => modifier((e) => changerCouvertsSemaine(e, debut, v))} libelle="personnes" />
        </div>
        <div className="compteurs">
          <span className={`compteur ${complet ? 'ok' : ''}`}>
            {selection.length}/{semaine.nbRepas} repas
          </span>
          <span className={`compteur ${bilan.viande >= reglages.maxViande ? 'plein' : ''}`}>
            🥩 Viande {bilan.viande}/{reglages.maxViande}
          </span>
          <span className={`compteur ${bilan.poisson > 0 ? 'ok' : ''}`}>🐟 Poisson {bilan.poisson}</span>
          <span className={`compteur ${bilan.longues >= reglages.maxRepasLongs ? 'plein' : ''}`}>
            ⏱ Longs {bilan.longues}/{reglages.maxRepasLongs}
          </span>
          <span className={`compteur ${bilan.cheres > reglages.maxPrixEleve ? 'plein' : ''}`}>
            €€€ {bilan.cheres}/{reglages.maxPrixEleve}
          </span>
        </div>
        {bilan.alertes.map((a) => (
          <div key={a} className="alerte">
            ⚠️ {a}
          </div>
        ))}
        {horsGrille.length > 0 && (
          <div className="puces-wrap" style={{ marginTop: 10 }}>
            {horsGrille.map((r) => (
              <button key={r.id} className="puce active" onClick={() => basculer(r)}>
                {r.emoji} {r.titre}
                <span className="x">✕</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grille">
        {suggestions.map((r) => {
          const choisie = semaine.selection.includes(r.id)
          const blocage = raisonBlocage(r, selection, reglages, semaine.nbRepas)
          return (
            <div key={r.id} className={`carte-recette ${choisie ? 'choisie' : ''} ${blocage && !choisie ? 'bloquee' : ''}`}>
              <button className="corps" onClick={() => ouvrirFiche(r.id, semaine.couverts)}>
                <Tuile recette={r} />
                <span className="infos">
                  <h3>{r.titre}</h3>
                  <Meta
                    recette={r}
                    deSaison={estDeSaison(r, INGREDIENT_PAR_ID, contexte.mois)}
                    longue={estLongue(r, reglages)}
                  />
                  {blocage && !choisie && blocage !== 'Semaine complète' && <span className="raison">{blocage}</span>}
                </span>
              </button>
              {etat.avis[r.id]?.favori && <span className="coeur">❤️</span>}
              <button
                className="choix"
                aria-label={choisie ? `Retirer ${r.titre}` : `Choisir ${r.titre}`}
                aria-pressed={choisie}
                disabled={!choisie && !!blocage}
                onClick={() => basculer(r)}
              >
                {choisie ? '✓' : '+'}
              </button>
            </div>
          )
        })}
      </div>

      <div className="rangee-boutons">
        <button className="btn secondaire" onClick={plusDeSuggestions}>
          🔄 Autres suggestions
        </button>
        <button className="btn secondaire" onClick={() => setRecherche(true)}>
          🔍 Chercher
        </button>
      </div>
      <button
        className="btn discret large"
        onClick={() => confirm('Effacer le menu de cette semaine ?') && modifier((e) => supprimerSemaine(e, debut))}
      >
        Recommencer la semaine
      </button>

      <div className="barre-basse">
        <button className="btn large" disabled={!complet} onClick={() => modifier((e) => validerSemaine(e, debut, reglages))}>
          {complet
            ? 'Valider ma semaine'
            : `Choisissez encore ${semaine.nbRepas - selection.length} repas`}
        </button>
      </div>

      {recherche && <RechercheRecette semaine={semaine} onFermer={() => setRecherche(false)} />}
    </>
  )
}

function RechercheRecette({ semaine, onFermer }: { semaine: Semaine; onFermer: () => void }) {
  const { debut, ouvrirFiche } = useApp()
  const { etat, parId, recettes } = useDonnees(debut)
  const [texte, setTexte] = useState('')
  const selection = semaine.selection.map((id) => parId.get(id)).filter((r): r is Recette => !!r)
  const trouvees = recettes.filter((r) => contient(r.titre, texte)).sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))
  return (
    <Feuille titre="Chercher une recette" onFermer={onFermer}>
      <div className="contenu">
        <div className="semaine-nav" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>Chercher une recette</h1>
          <button className="btn-rond" aria-label="Fermer" onClick={onFermer}>
            ✕
          </button>
        </div>
        <input className="champ" autoFocus placeholder="Poulet, curry, gratin…" value={texte} onChange={(e) => setTexte(e.target.value)} />
        <div className="liste-recettes" style={{ marginTop: 12 }}>
          {trouvees.map((r) => {
            const choisie = semaine.selection.includes(r.id)
            const blocage = raisonBlocage(r, selection, etat.reglages, semaine.nbRepas)
            return (
              <div key={r.id} className="ligne-recette">
                <Tuile recette={r} />
                <button className="texte" style={{ border: 0, background: 'none', textAlign: 'left', padding: 0 }} onClick={() => ouvrirFiche(r.id, semaine.couverts)}>
                  <strong>{r.titre}</strong>
                  <Meta recette={r} />
                  {blocage && !choisie && <span className="raison">{blocage}</span>}
                </button>
                <button
                  className="btn-rond"
                  aria-label={choisie ? `Retirer ${r.titre}` : `Choisir ${r.titre}`}
                  disabled={!choisie && !!blocage}
                  onClick={() => modifier((e) => basculerSelection(e, debut, r.id))}
                  style={choisie ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}
                >
                  {choisie ? '✓' : '+'}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </Feuille>
  )
}

// ——— 3. La semaine répartie sur les jours ———

const MOMENT = { midi: 'Midi', soir: 'Soir' }

function Planning({ semaine }: { semaine: Semaine }) {
  const { debut, ouvrirFiche, setOnglet } = useApp()
  const { etat, parId } = useDonnees(debut)
  const [aDeplacer, setADeplacer] = useState<number | null>(null)
  const repas = semaine.repas ?? []
  const indexDe = (cr: Creneau) => repas.findIndex((r) => r.jour === cr.jour && r.moment === cr.moment)
  const creneaux = aDeplacer === null ? TOUS_LES_CRENEAUX.filter((cr) => indexDe(cr) !== -1) : TOUS_LES_CRENEAUX

  const deposer = (cr: Creneau) => {
    if (aDeplacer === null) return
    modifier((e) => deplacer(e, debut, aDeplacer, cr))
    setADeplacer(null)
  }

  return (
    <>
      {aDeplacer !== null ? (
        <div className="alerte" style={{ position: 'sticky', top: 90, zIndex: 4 }}>
          Touchez le créneau où mettre « {parId.get(repas[aDeplacer]?.recetteId)?.titre} ».{' '}
          <button className="btn discret" onClick={() => setADeplacer(null)}>
            Annuler
          </button>
        </div>
      ) : (
        <p className="texte-doux">Touchez ⇅ pour déplacer un repas, ou une recette pour l'ouvrir.</p>
      )}

      {JOURS.map((jour, j) => {
        const duJour = creneaux.filter((cr) => cr.jour === j)
        if (duJour.length === 0) return null
        return (
          <section key={jour}>
            <div className="jour">
              {jour} <small>{formaterJourMois(ajouterJours(debut, j))}</small>
            </div>
            {duJour.map((cr) => {
              const i = indexDe(cr)
              const r = i === -1 ? undefined : repas[i]
              const recette = r && parId.get(r.recetteId)
              return (
                <div key={cr.moment} className="creneau">
                  {!r || !recette ? (
                    <button className="creneau-vide cible" onClick={() => deposer(cr)}>
                      {MOMENT[cr.moment]} · mettre ici
                    </button>
                  ) : (
                    <div className={`ligne-recette ${aDeplacer === i ? 'en-deplacement' : aDeplacer !== null ? 'cible' : ''}`}>
                      <Tuile recette={recette} />
                      <button
                        className="texte"
                        style={{ border: 0, background: 'none', textAlign: 'left', padding: 0 }}
                        onClick={() => (aDeplacer !== null ? deposer(cr) : ouvrirFiche(recette.id, r.couverts))}
                      >
                        <span className="moment">{MOMENT[cr.moment]}</span>
                        <strong>{recette.titre}</strong>
                        <Meta recette={recette} />
                        {tropLongPourLeCreneau(recette, cr, etat.reglages) && (
                          <span className="raison">⚠️ Long pour un soir de semaine</span>
                        )}
                      </button>
                      <span className="actions-repas">
                        <select
                          aria-label={`Nombre de personnes pour ${recette.titre}`}
                          value={r.couverts}
                          onChange={(ev) => modifier((e) => changerCouvertsRepas(e, debut, i, Number(ev.target.value)))}
                        >
                          {Array.from({ length: 12 }, (_, n) => n + 1).map((n) => (
                            <option key={n} value={n}>
                              👤 {n}
                            </option>
                          ))}
                        </select>
                        <button className="btn-rond" aria-label={`Déplacer ${recette.titre}`} onClick={() => setADeplacer(aDeplacer === i ? null : i)}>
                          ⇅
                        </button>
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        )
      })}

      <div className="rangee-boutons">
        <button className="btn secondaire" onClick={() => modifier((e) => modifierChoix(e, debut))}>
          ✏️ Modifier mes choix
        </button>
        <button className="btn" onClick={() => setOnglet('courses')}>
          🛒 Liste de courses
        </button>
      </div>
    </>
  )
}
