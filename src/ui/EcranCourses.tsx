import { useMemo, useState, type FormEvent } from 'react'
import { RAYONS } from '../data/rayons'
import type { Rayon } from '../data/types'
import {
  ajouterArticle,
  basculerAchatPlacard,
  cocherArticle,
  cocherManuel,
  effacerCoches,
  supprimerManuel,
  toutDecocher,
} from '../logique/actions'
import { calculerListe, devinerRayon, grouperParRayon, ingredientsDuPlacard, type LigneCourses } from '../logique/courses'
import { formaterJourMois } from '../logique/dates'
import { LISTE_VIDE, type ArticleManuel } from '../logique/etat'
import { listeEnTexte, type ArticleAExporter } from '../logique/export'
import { modifier } from '../logique/magasin'
import { useApp, useDonnees } from './contexte'
import { AvisHorsLigne } from './BlocSynchro'
import { BudgetCourses } from './BudgetCourses'
import { NavSemaine } from './NavSemaine'
import { partagerTexte } from './partage'

type Element = { type: 'ligne'; ligne: LigneCourses; coche: boolean } | { type: 'manuel'; article: ArticleManuel; coche: boolean }

const rayonDe = (el: Element): Rayon => (el.type === 'ligne' ? el.ligne.ingredient.rayon : el.article.rayon)

/** Liste de courses calculée pour une semaine (sert aussi au badge de l'onglet). */
export function useListeCourses(debut: string) {
  const { etat, parId, ingredients, listeIngredients } = useDonnees(debut)
  const semaine = etat.semaines[debut]
  const liste = etat.listes[debut] ?? LISTE_VIDE
  const lignes = useMemo(() => {
    if (!semaine?.repas) return []
    const repas = semaine.repas.flatMap((r) => {
      const recette = parId.get(r.recetteId)
      return recette ? [{ recette, couverts: r.couverts }] : []
    })
    return calculerListe(repas, ingredients, ingredientsDuPlacard(listeIngredients, etat.reglages))
  }, [semaine, parId, ingredients, listeIngredients, etat.reglages])
  const elements: Element[] = [
    ...lignes
      .filter((l) => !l.placard || liste.placardAAcheter.includes(l.id))
      .map((ligne): Element => ({ type: 'ligne', ligne, coche: liste.coches.includes(ligne.id) })),
    ...liste.manuels.map((article): Element => ({ type: 'manuel', article, coche: article.coche })),
  ]
  const placard = lignes.filter((l) => l.placard && !liste.placardAAcheter.includes(l.id))
  return { etat, semaine, liste, elements, placard, listeIngredients, restants: elements.filter((e) => !e.coche).length }
}

export function EcranCourses() {
  const { debut, setOnglet } = useApp()
  const { etat, semaine, liste, elements, placard, listeIngredients, restants } = useListeCourses(debut)
  const [saisie, setSaisie] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const groupes = grouperParRayon(elements, rayonDe, etat.reglages.ordreRayons).map(
    ([rayon, els]) => [rayon, [...els].sort((a, b) => Number(a.coche) - Number(b.coche))] as const,
  )
  const nbCoches = elements.length - restants
  const enListe = new Set(liste.manuels.map((m) => m.libelle.toLowerCase()))
  const habituels = etat.produitsHabituels.filter((p) => !enListe.has(p.libelle.toLowerCase()))

  const ajouter = (libelle: string, rayon?: Rayon) =>
    modifier((e) => ajouterArticle(e, debut, libelle, rayon ?? devinerRayon(libelle, listeIngredients)))
  const soumettre = (ev: FormEvent) => {
    ev.preventDefault()
    ajouter(saisie)
    setSaisie('')
  }
  /** Envoie les articles pas encore cochés vers l'appli de notes du téléphone. */
  const envoyerVersNotes = async () => {
    const articles: ArticleAExporter[] = elements
      .filter((el) => !el.coche)
      .map((el) =>
        el.type === 'ligne'
          ? { nom: el.ligne.nom, quantite: el.ligne.achat, rayon: el.ligne.ingredient.rayon }
          : { nom: el.article.libelle, rayon: el.article.rayon },
      )
    const texte = listeEnTexte(`Liste de courses · semaine du ${formaterJourMois(debut)}`, articles, etat.reglages.ordreRayons)
    const resultat = await partagerTexte(texte, `liste-de-courses-${debut}`)
    const messages = {
      partage: null,
      annule: null,
      copie: 'Liste copiée : collez-la dans une nouvelle note.',
      fichier: 'Liste téléchargée en fichier texte.',
    }
    setMessage(messages[resultat])
    if (messages[resultat]) setTimeout(() => setMessage(null), 4000)
  }

  return (
    <>
      <header className="entete">
        <NavSemaine />
        {elements.length > 0 && (
          <>
            <p className="texte-doux" style={{ margin: '10px 0 0', textAlign: 'center' }}>
              {restants === 0 ? 'Tout est dans le caddie 🎉' : `${restants} article${restants > 1 ? 's' : ''} à prendre`}
            </p>
            <div className="progression">
              <span style={{ width: `${(nbCoches / elements.length) * 100}%` }} />
            </div>
          </>
        )}
        {elements.length > 0 && <AvisHorsLigne />}
      </header>

      <BudgetCourses key={debut} debut={debut} />

      {!semaine?.repas && (
        <div className="vide">
          <div className="grand">🛒</div>
          <p>Pas encore de menu validé pour cette semaine.</p>
          <button className="btn" onClick={() => setOnglet('menu')}>
            Choisir les repas
          </button>
        </div>
      )}

      <form className="ajout" onSubmit={soumettre} style={{ marginTop: 8 }}>
        <input className="champ" placeholder="Ajouter : café, lessive, yaourts…" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
        <button className="btn" disabled={!saisie.trim()} aria-label="Ajouter l'article">
          +
        </button>
      </form>
      {habituels.length > 0 && (
        <div className="puces" style={{ marginTop: 8 }}>
          {habituels.map((p) => (
            <button key={p.libelle} className="puce" onClick={() => ajouter(p.libelle, p.rayon)}>
              + {p.libelle}
            </button>
          ))}
        </div>
      )}

      {restants > 0 && (
        <div className="bloc">
          <button className="btn large" onClick={envoyerVersNotes}>
            📤 Envoyer la liste vers Notes
          </button>
          <p className="texte-doux" style={{ marginBottom: 0 }}>
            Choisissez Notes sur iPhone, Samsung Notes sur Samsung. Seuls les articles pas encore cochés sont envoyés.
            Astuce : dans la note, sélectionnez les lignes puis touchez l'icône de liste à cocher pour pouvoir les cocher
            en magasin.
          </p>
          {message && (
            <div className="alerte" role="status">
              {message}
            </div>
          )}
        </div>
      )}

      {groupes.map(([rayon, els]) => (
        <section key={rayon}>
          <h2 className="rayon-titre">
            <span>{RAYONS[rayon].emoji}</span> {RAYONS[rayon].nom}
          </h2>
          <div className="articles">
            {els.map((el) =>
              el.type === 'ligne' ? (
                <label key={el.ligne.id} className={`article ${el.coche ? 'coche' : ''}`}>
                  <input type="checkbox" checked={el.coche} onChange={() => modifier((e) => cocherArticle(e, debut, el.ligne.id))} />
                  <span className="texte">
                    <span className="nom">{el.ligne.nom}</span>
                    <span className="detail">
                      {el.ligne.besoin && <>Besoin : {el.ligne.besoin} · </>}
                      {el.ligne.recettes.join(', ')}
                    </span>
                    {el.ligne.placard && (
                      <button
                        className="btn discret"
                        style={{ padding: '2px 0', fontSize: '0.78rem' }}
                        onClick={(ev) => {
                          ev.preventDefault()
                          modifier((e) => basculerAchatPlacard(e, debut, el.ligne.id))
                        }}
                      >
                        ↩ Remettre au placard
                      </button>
                    )}
                  </span>
                  <span className="qte">{el.ligne.achat}</span>
                </label>
              ) : (
                <label key={el.article.id} className={`article ${el.coche ? 'coche' : ''}`}>
                  <input type="checkbox" checked={el.coche} onChange={() => modifier((e) => cocherManuel(e, debut, el.article.id))} />
                  <span className="texte">
                    <span className="nom">{el.article.libelle}</span>
                  </span>
                  <button
                    className="btn discret"
                    aria-label={`Supprimer ${el.article.libelle}`}
                    onClick={(ev) => {
                      ev.preventDefault()
                      modifier((e) => supprimerManuel(e, debut, el.article.id))
                    }}
                  >
                    ✕
                  </button>
                </label>
              ),
            )}
          </div>
        </section>
      ))}

      {placard.length > 0 && (
        <details className="placard">
          <summary>🫙 À vérifier dans le placard ({placard.length})</summary>
          <p className="texte-doux" style={{ marginTop: 0 }}>
            Vous en avez normalement toujours. S'il en manque, ajoutez-les à la liste.
          </p>
          <div className="articles">
            {placard.map((l) => (
              <div key={l.id} className="article">
                <span className="texte">
                  <span className="nom">{l.nom}</span>
                  <span className="detail">{l.recettes.join(', ')}</span>
                </span>
                <button className="btn secondaire" style={{ padding: '6px 12px' }} onClick={() => modifier((e) => basculerAchatPlacard(e, debut, l.id))}>
                  J'en ai besoin
                </button>
              </div>
            ))}
          </div>
        </details>
      )}

      {elements.length > 0 && (
        <div className="rangee-boutons" style={{ marginTop: 20 }}>
          <button className="btn secondaire" onClick={() => modifier((e) => toutDecocher(e, debut))} disabled={nbCoches === 0}>
            Tout décocher
          </button>
          {liste.manuels.some((m) => m.coche) && (
            <button className="btn secondaire" onClick={() => modifier((e) => effacerCoches(e, debut))}>
              Effacer les ajouts cochés
            </button>
          )}
        </div>
      )}
    </>
  )
}
