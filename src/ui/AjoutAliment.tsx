import { useEffect, useMemo, useState } from 'react'
import { chargerAliments, chercherAliments, type Aliment } from '../data/aliments'
import type { Nutriments, Recette } from '../data/types'
import type { EntreeJournal, MomentJournal } from '../logique/etat'
import { ajouterEntree, modifierEntree, MOMENTS, recents, repasPrevus, supprimerEntree } from '../logique/journal'
import { modifier } from '../logique/magasin'
import { fois, nutritionRecette } from '../logique/nutrition'
import { chercherProduit, ErreurOFF } from '../logique/openfoodfacts'
import { contient, Feuille } from './composants'
import { useApp, useDonnees } from './contexte'
import { Scanner } from './Scanner'

/** Ce qu'on s'apprête à noter. */
interface Choix {
  libelle: string
  unite: 'g' | 'part'
  pour: Nutriments
  source: EntreeJournal['source']
  quantite: number
  /** Portion indiquée sur l'emballage (produits scannés). */
  portionG?: number
  /** Ingrédients de la recette sans valeurs connues. */
  manquants?: string[]
}

const arrondi = (n: number) => Math.round(n)

export function Macros({ n, compact }: { n: Nutriments; compact?: boolean }) {
  return (
    <span className={`macros ${compact ? 'compact' : ''}`}>
      <span>P {arrondi(n.proteines)} g</span>
      <span>G {arrondi(n.glucides)} g</span>
      <span>L {arrondi(n.lipides)} g</span>
    </span>
  )
}

function Moments(props: { valeur: MomentJournal; onChange: (m: MomentJournal) => void }) {
  return (
    <div className="puces" role="group" aria-label="Repas">
      {MOMENTS.map(([m, libelle]) => (
        <button key={m} className={`puce ${props.valeur === m ? 'active' : ''}`} aria-pressed={props.valeur === m} onClick={() => props.onChange(m)}>
          {libelle}
        </button>
      ))}
    </div>
  )
}

/** Feuille « Ajouter un aliment » (ou modifier une entrée existante si `entree` est donnée). */
export function AjoutAliment(props: {
  date: string
  profilId: string
  moment: MomentJournal
  entree?: EntreeJournal
  onFermer: () => void
}) {
  const { date, profilId, entree, onFermer } = props
  const { debut } = useApp()
  const { etat, recettes, parId, nutrition } = useDonnees(debut)
  const [moment, setMoment] = useState<MomentJournal>(entree?.moment ?? props.moment)
  const [etape, setEtape] = useState<'recherche' | 'scanner' | 'quantite'>(entree ? 'quantite' : 'recherche')
  const [choix, setChoix] = useState<Choix | null>(entree ? { ...entree } : null)
  const [quantite, setQuantite] = useState(entree ? String(entree.quantite).replace('.', ',') : '')
  const [texte, setTexte] = useState('')
  const [aliments, setAliments] = useState<Aliment[] | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [recherchePdt, setRecherchePdt] = useState(false)

  useEffect(() => {
    if (entree) return
    let actif = true
    chargerAliments()
      .then((a) => actif && setAliments(a))
      .catch(() => actif && setAliments([]))
    return () => {
      actif = false
    }
  }, [entree])

  const choisirRecette = (r: Recette, parts = 1) => {
    const { parPart, manquants } = nutritionRecette(r, nutrition)
    setChoix({ libelle: r.titre, unite: 'part', pour: parPart, source: { type: 'recette', id: r.id }, quantite: parts, manquants })
    setQuantite(String(parts).replace('.', ','))
    setEtape('quantite')
  }
  const choisir = (c: Choix) => {
    setChoix(c)
    setQuantite(String(c.quantite).replace('.', ','))
    setEtape('quantite')
  }
  const surCode = async (code: string) => {
    setRecherchePdt(true)
    setMessage(null)
    try {
      const p = await chercherProduit(code)
      if (!p) {
        setMessage(`Produit ${code} introuvable dans Open Food Facts, ou sans calories indiquées. Cherchez un aliment proche dans la liste.`)
        setEtape('recherche')
        return
      }
      choisir({ libelle: p.nom, unite: 'g', pour: p.pour100g, source: { type: 'produit', id: p.code }, quantite: p.portionG ?? 100, portionG: p.portionG })
    } catch (e) {
      setMessage(e instanceof ErreurOFF ? e.message : 'Recherche du produit impossible.')
      setEtape('recherche')
    } finally {
      setRecherchePdt(false)
    }
  }

  const q = Number.parseFloat(quantite.replace(',', '.'))
  const qValide = Number.isFinite(q) && q > 0
  const total = choix && qValide ? fois(choix.pour, choix.unite === 'g' ? q / 100 : q) : null
  const inconnue = !!choix && choix.pour.kcal === 0 && (choix.manquants?.length ?? 0) > 0

  const valider = () => {
    if (!choix || !qValide || inconnue) return
    if (entree) modifier((e) => modifierEntree(e, date, profilId, entree.id, { quantite: q, moment }))
    else {
      const { libelle, unite, pour, source } = choix
      modifier((e) => ajouterEntree(e, date, profilId, { moment, libelle, unite, pour, source, quantite: q }))
    }
    onFermer()
  }
  const supprimer = () => {
    if (!entree) return
    modifier((e) => supprimerEntree(e, date, profilId, entree.id))
    onFermer()
  }

  const prevus = useMemo(
    () =>
      repasPrevus(etat, date)
        .map((r) => parId.get(r.recetteId))
        .filter((r): r is Recette => !!r),
    [etat, date, parId],
  )
  const derniers = useMemo(() => recents(etat, profilId, 12), [etat, profilId])
  const recettesTrouvees = texte.trim().length >= 2 ? recettes.filter((r) => contient(r.titre, texte)).slice(0, 5) : []
  const alimentsTrouves = aliments && texte.trim().length >= 2 ? chercherAliments(aliments, texte, 25) : []
  const titre = entree ? 'Modifier' : 'Ajouter un aliment'

  return (
    <Feuille titre={titre} onFermer={onFermer}>
      <div className="haut opaque">
        <button
          className="btn-rond"
          aria-label={etape === 'recherche' || entree ? 'Fermer' : 'Retour'}
          onClick={() => (etape === 'recherche' || entree ? onFermer() : setEtape('recherche'))}
        >
          {etape === 'recherche' || entree ? '✕' : '←'}
        </button>
        <h1 className="titre-feuille">{titre}</h1>
        <span style={{ width: 40 }} />
      </div>
      <div className="contenu editeur">
        <Moments valeur={moment} onChange={setMoment} />

        {etape === 'recherche' && (
          <>
            <input
              className="champ"
              style={{ marginTop: 8 }}
              placeholder="Chercher un aliment ou une recette…"
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              autoFocus
            />
            <button className="btn secondaire large" style={{ marginTop: 10 }} onClick={() => setEtape('scanner')}>
              📷 Scanner un code-barres
            </button>
            {message && (
              <div className="alerte" role="alert">
                {message}
              </div>
            )}

            {texte.trim().length < 2 ? (
              <>
                {prevus.length > 0 && (
                  <div className="bloc">
                    <h2>Au menu ce jour-là</h2>
                    <ul className="resultats">
                      {prevus.map((r) => (
                        <li key={r.id}>
                          <button onClick={() => choisirRecette(r)}>
                            <span>
                              {r.emoji} {r.titre}
                            </span>
                            <small>{arrondi(nutritionRecette(r, nutrition).parPart.kcal) || '—'} kcal / part</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="bloc">
                  <h2>Récents</h2>
                  {derniers.length === 0 ? (
                    <p className="texte-doux" style={{ margin: 0 }}>
                      Les aliments que vous notez apparaîtront ici, pour les ajouter en un geste.
                    </p>
                  ) : (
                    <ul className="resultats">
                      {derniers.map((x) => (
                        <li key={x.id}>
                          <button onClick={() => choisir({ ...x })}>
                            <span>{x.libelle}</span>
                            <small>{arrondi(fois(x.pour, x.unite === 'g' ? x.quantite / 100 : x.quantite).kcal)} kcal</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            ) : (
              <>
                {recettesTrouvees.length > 0 && (
                  <div className="bloc">
                    <h2>Recettes</h2>
                    <ul className="resultats">
                      {recettesTrouvees.map((r) => (
                        <li key={r.id}>
                          <button onClick={() => choisirRecette(r)}>
                            <span>
                              {r.emoji} {r.titre}
                            </span>
                            <small>{arrondi(nutritionRecette(r, nutrition).parPart.kcal) || '—'} kcal / part</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="bloc">
                  <h2>Aliments</h2>
                  {aliments === null ? (
                    <p className="texte-doux">Chargement de la liste…</p>
                  ) : aliments.length === 0 ? (
                    <p className="texte-doux" style={{ margin: 0 }}>
                      La liste des aliments n’est pas encore installée.
                    </p>
                  ) : alimentsTrouves.length === 0 ? (
                    <p className="texte-doux" style={{ margin: 0 }}>
                      Aucun aliment trouvé. Essayez un mot plus simple (« yaourt », « pain »).
                    </p>
                  ) : (
                    <ul className="resultats">
                      {alimentsTrouves.map((a) => (
                        <li key={a.code}>
                          <button
                            onClick={() => choisir({ libelle: a.nom, unite: 'g', pour: a.pour100g, source: { type: 'aliment', id: a.code }, quantite: 100 })}
                          >
                            <span>{a.nom}</span>
                            <small>{arrondi(a.pour100g.kcal)} kcal / 100 g</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
            <p className="texte-doux credits">
              Valeurs nutritionnelles : table Ciqual (ANSES) et Open Food Facts (seul le numéro du code-barres est envoyé).
            </p>
          </>
        )}

        {etape === 'scanner' && (
          <div className="bloc">
            {recherchePdt ? <p className="texte-doux">Recherche du produit…</p> : <Scanner onCode={(c) => void surCode(c)} />}
          </div>
        )}

        {etape === 'quantite' && choix && (
          <div className="bloc formulaire">
            <h2 style={{ margin: 0 }}>{choix.libelle}</h2>
            {!inconnue && (
              <span className="texte-doux">
                {arrondi(choix.pour.kcal)} kcal {choix.unite === 'g' ? 'pour 100 g' : 'par part'}
              </span>
            )}
            {inconnue && (
              <div className="alerte">Les calories de cette recette ne sont pas encore connues (valeurs des ingrédients à venir).</div>
            )}
            {!inconnue && (choix.manquants?.length ?? 0) > 0 && (
              <div className="alerte">Estimation sans : {choix.manquants!.join(', ').toLowerCase()}.</div>
            )}
            <label className="etiquette">
              {choix.unite === 'g' ? 'Quantité (g)' : 'Nombre de parts'}
              <input className="champ" inputMode="decimal" value={quantite} onChange={(e) => setQuantite(e.target.value)} />
            </label>
            <div className="puces-wrap">
              {(choix.unite === 'g'
                ? [...(choix.portionG ? [choix.portionG] : []), 30, 50, 100, 125, 200]
                : [0.5, 1, 1.5, 2]
              ).map((v, i) => (
                <button key={`${v}-${i}`} className={`puce ${q === v ? 'active' : ''}`} onClick={() => setQuantite(String(v).replace('.', ','))}>
                  {choix.unite === 'g' ? (i === 0 && choix.portionG ? `1 portion (${v} g)` : `${v} g`) : String(v).replace('.', ',')}
                </button>
              ))}
            </div>
            {total && !inconnue && (
              <div className="total-choix">
                <strong className="grand-chiffre">{arrondi(total.kcal)} kcal</strong>
                <Macros n={total} />
              </div>
            )}
            <div className="rangee-boutons" style={{ margin: 0 }}>
              {entree && (
                <button className="btn danger" onClick={supprimer}>
                  Supprimer
                </button>
              )}
              <button className="btn" disabled={!qValide || inconnue} onClick={valider}>
                {entree ? 'Enregistrer' : moment === 'collation' ? 'Ajouter aux collations' : `Ajouter au ${MOMENTS.find(([m]) => m === moment)![1].toLowerCase()}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </Feuille>
  )
}
