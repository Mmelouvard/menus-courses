import { useRef, type ChangeEvent } from 'react'
import { RECETTES_BASE } from '../data/catalogue'
import { RAYONS } from '../data/rayons'
import { modifierReglages, oublierProduitHabituel } from '../logique/actions'
import { ETAT_INITIAL, type Etat, type Reglages } from '../logique/etat'
import { lireEtat, modifier, remplacerEtat } from '../logique/magasin'
import { budgetSemaine } from '../logique/budget'
import { ingredientsDuPlacard } from '../logique/courses'
import { useSynchro } from '../synchro/controleur'
import { BlocInstallation } from './BlocInstallation'
import { BlocSynchro } from './BlocSynchro'
import { ChoixIngredient, Stepper } from './composants'
import { useApp, useDonnees } from './contexte'

/** Budgets proposés : 0 (pas de suivi), puis de 50 à 400 € par pas de 10. */
const BUDGETS = [0, ...Array.from({ length: 36 }, (_, i) => 50 + i * 10)]

export function EcranReglages() {
  const { debut } = useApp()
  const { etat, ingredients, listeIngredients } = useDonnees(debut)
  const synchro = useSynchro()
  const partage = synchro.email !== null
  const r = etat.reglages
  const fichier = useRef<HTMLInputElement>(null)
  const maj = (partiel: Partial<Reglages>) => modifier((e) => modifierReglages(e, partiel))
  const placard = [...ingredientsDuPlacard(listeIngredients, r)]
    .map((id) => ingredients.get(id))
    .filter((i) => !!i)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const retirerDuPlacard = (id: string) =>
    maj(
      ingredients.get(id)?.placard
        ? { placardRetraits: [...r.placardRetraits, id] }
        : { placardAjouts: r.placardAjouts.filter((x) => x !== id) },
    )
  const ajouterAuPlacard = (id: string) =>
    maj(
      ingredients.get(id)?.placard
        ? { placardRetraits: r.placardRetraits.filter((x) => x !== id) }
        : { placardAjouts: [...r.placardAjouts, id] },
    )
  const deplacerRayon = (i: number, sens: -1 | 1) => {
    const ordre = [...r.ordreRayons]
    ;[ordre[i], ordre[i + sens]] = [ordre[i + sens], ordre[i]]
    maj({ ordreRayons: ordre })
  }

  const exporter = () => {
    const blob = new Blob([JSON.stringify(lireEtat(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `menus-courses-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const importer = async (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]
    if (!f) return
    try {
      const lu = JSON.parse(await f.text()) as Etat
      if (lu.version !== 1 || typeof lu.semaines !== 'object') throw new Error('format')
      if (confirm('Remplacer toutes les données de l’appli par cette sauvegarde ?' + (partage ? ' (sur tous les téléphones du compte)' : ''))) remplacerEtat(lu)
    } catch {
      alert('Ce fichier n’est pas une sauvegarde de l’appli.')
    }
    ev.target.value = ''
  }

  return (
    <>
      <header className="entete">
        <h1>Réglages</h1>
      </header>

      <BlocSynchro />
      <BlocInstallation />

      <div className="bloc">
        <h2>Menus de la semaine</h2>
        <div className="ligne-reglage">
          <span className="libelle">Personnes par défaut</span>
          <Stepper valeur={r.couverts} min={1} max={12} onChange={(v) => maj({ couverts: v })} libelle="personnes" />
        </div>
        <div className="ligne-reglage">
          <span className="libelle">
            Temps maximum en semaine
            <small>Préparation + cuisson. Au-delà, plutôt le week-end.</small>
          </span>
          <select value={r.tempsMaxSemaine} onChange={(e) => maj({ tempsMaxSemaine: Number(e.target.value) })}>
            {[20, 30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </div>
        <div className="ligne-reglage">
          <span className="libelle">
            Repas longs par semaine
            <small>Ceux qui dépassent le temps maximum</small>
          </span>
          <Stepper valeur={r.maxRepasLongs} min={0} max={4} onChange={(v) => maj({ maxRepasLongs: v })} libelle="repas longs" />
        </div>
        <div className="ligne-reglage">
          <span className="libelle">Repas avec viande au maximum</span>
          <Stepper valeur={r.maxViande} min={0} max={14} onChange={(v) => maj({ maxViande: v })} libelle="repas avec viande" />
        </div>
        <div className="ligne-reglage">
          <span className="libelle">
            Recettes €€€ conseillées au maximum
            <small>Au-delà, simple avertissement</small>
          </span>
          <Stepper valeur={r.maxPrixEleve} min={0} max={14} onChange={(v) => maj({ maxPrixEleve: v })} libelle="recettes chères" />
        </div>
        <div className="ligne-reglage">
          <span className="libelle">Pas la même recette avant</span>
          <select value={r.semainesSansRepetition} onChange={(e) => maj({ semainesSansRepetition: Number(e.target.value) })}>
            {[1, 2, 3, 4, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n} semaine{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="ligne-reglage">
          <span className="libelle">Suggestions proposées</span>
          <Stepper valeur={r.nbSuggestions} min={6} max={30} onChange={(v) => maj({ nbSuggestions: v })} libelle="suggestions" />
        </div>
      </div>

      <div className="bloc">
        <h2>Courses</h2>
        <div className="ligne-reglage">
          <span className="libelle">
            Budget par semaine
            <small>Suivi avec les tickets notés dans l'onglet Courses</small>
          </span>
          <select value={budgetSemaine(r)} onChange={(e) => maj({ budgetSemaine: Number(e.target.value) })}>
            {BUDGETS.map((b) => (
              <option key={b} value={b}>
                {b === 0 ? 'Pas de suivi' : `${b} €`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bloc">
        <h2>Aliments exclus</h2>
        <p className="texte-doux" style={{ marginTop: 0 }}>
          Les recettes qui en contiennent ne sont jamais proposées.
        </p>
        <div className="puces-wrap" style={{ marginBottom: 10 }}>
          {r.alimentsExclus.map((id) => (
            <button key={id} className="puce" onClick={() => maj({ alimentsExclus: r.alimentsExclus.filter((x) => x !== id) })}>
              {ingredients.get(id)?.nom ?? id}
              <span className="x">✕</span>
            </button>
          ))}
        </div>
        <ChoixIngredient
          ingredients={listeIngredients}
          exclure={r.alimentsExclus}
          placeholder="Ajouter un aliment (champignons, poisson blanc…)"
          onChoisir={(i) => maj({ alimentsExclus: [...r.alimentsExclus, i.id] })}
        />
      </div>

      <div className="bloc">
        <h2>Placard</h2>
        <p className="texte-doux" style={{ marginTop: 0 }}>
          Produits toujours en stock : ils ne s'ajoutent pas à la liste, ils apparaissent dans « À vérifier dans le placard ».
        </p>
        <div className="puces-wrap" style={{ marginBottom: 10 }}>
          {placard.map((i) => (
            <button key={i.id} className="puce" onClick={() => retirerDuPlacard(i.id)}>
              {i.nom}
              <span className="x">✕</span>
            </button>
          ))}
        </div>
        <ChoixIngredient ingredients={listeIngredients} exclure={placard.map((i) => i.id)} placeholder="Ajouter au placard…" onChoisir={(i) => ajouterAuPlacard(i.id)} />
      </div>

      <div className="bloc">
        <h2>Ordre des rayons</h2>
        <p className="texte-doux" style={{ marginTop: 0 }}>
          Dans l'ordre où vous les parcourez dans votre magasin.
        </p>
        <ol className="ordre-rayons">
          {r.ordreRayons.map((rayon, i) => (
            <li key={rayon}>
              <span>
                {RAYONS[rayon].emoji} {RAYONS[rayon].nom}
              </span>
              <button className="btn-rond" aria-label={`Monter ${RAYONS[rayon].nom}`} disabled={i === 0} onClick={() => deplacerRayon(i, -1)}>
                ↑
              </button>
              <button
                className="btn-rond"
                aria-label={`Descendre ${RAYONS[rayon].nom}`}
                disabled={i === r.ordreRayons.length - 1}
                onClick={() => deplacerRayon(i, 1)}
              >
                ↓
              </button>
            </li>
          ))}
        </ol>
      </div>

      {etat.produitsHabituels.length > 0 && (
        <div className="bloc">
          <h2>Produits habituels</h2>
          <p className="texte-doux" style={{ marginTop: 0 }}>
            Proposés en raccourci dans la liste de courses. Touchez pour oublier.
          </p>
          <div className="puces-wrap">
            {etat.produitsHabituels.map((p) => (
              <button key={p.libelle} className="puce" onClick={() => modifier((e) => oublierProduitHabituel(e, p.libelle))}>
                {p.libelle}
                <span className="x">✕</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bloc">
        <h2>Données</h2>
        <p className="texte-doux" style={{ marginTop: 0 }}>
          {partage
            ? 'Les données sont enregistrées sur ce téléphone et sur le compte commun. Une sauvegarde reste utile avant un gros changement.'
            : 'Les données sont enregistrées sur cet appareil uniquement.'}
        </p>
        <div className="rangee-boutons">
          <button className="btn secondaire" onClick={exporter}>
            Exporter une sauvegarde
          </button>
          <button className="btn secondaire" onClick={() => fichier.current?.click()}>
            Importer une sauvegarde
          </button>
          <input ref={fichier} type="file" accept="application/json" hidden onChange={importer} />
        </div>
        <button
          className="btn danger large"
          onClick={() =>
            confirm(
              partage
                ? 'Effacer définitivement tous les menus, recettes perso, notes, favoris, journaux de calories, tickets de courses et réglages, sur tous les téléphones du compte ?'
                : 'Effacer définitivement tous les menus, recettes perso, notes, favoris, journaux de calories, tickets de courses et réglages de cet appareil ?',
            ) && remplacerEtat(ETAT_INITIAL)
          }
        >
          Tout effacer
        </button>
      </div>
      <p className="texte-doux" style={{ textAlign: 'center' }}>
        {RECETTES_BASE.length} recettes de départ
        {etat.recettesPerso.length > 0 && ` · ${etat.recettesPerso.length} recette${etat.recettesPerso.length > 1 ? 's' : ''} perso`} ·{' '}
        {listeIngredients.length} ingrédients connus
      </p>
    </>
  )
}
