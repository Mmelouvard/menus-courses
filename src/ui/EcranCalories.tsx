import { useState } from 'react'
import { ajouterJours, formaterJourComplet, isoDuJour } from '../logique/dates'
import type { EntreeJournal, MomentJournal } from '../logique/etat'
import { ajouterEntree, entreesDuJour, MOMENTS, momentSelonHeure, repasPrevus } from '../logique/journal'
import { modifier } from '../logique/magasin'
import { formaterQuantiteEntree, nutrimentsEntree, nutritionRecette, objectifs, totalEntrees } from '../logique/nutrition'
import { useSynchro } from '../synchro/controleur'
import { AjoutAliment, Macros } from './AjoutAliment'
import { useApp, useDonnees } from './contexte'
import { FormProfil } from './FormProfil'

const CLE_PROFIL = 'menus-courses:profil-choisi'
const ANNEE = new Date().getFullYear()
const kcal = (n: number) => Math.round(n).toLocaleString('fr-FR')

function Jauge(props: { libelle: string; valeur: number; objectif: number; unite: string }) {
  const { libelle, valeur, objectif, unite } = props
  const part = objectif > 0 ? Math.min(1, valeur / objectif) : 0
  return (
    <div className="jauge">
      <div className="jauge-texte">
        <span>{libelle}</span>
        <span>
          {Math.round(valeur)} / {objectif} {unite}
        </span>
      </div>
      <div className="jauge-fond" role="progressbar" aria-label={libelle} aria-valuenow={Math.round(valeur)} aria-valuemax={objectif}>
        <div className={`jauge-barre ${valeur > objectif ? 'depasse' : ''}`} style={{ width: `${part * 100}%` }} />
      </div>
    </div>
  )
}

export function EcranCalories() {
  const { debut } = useApp()
  const { etat, parId, nutrition } = useDonnees(debut)
  const partage = useSynchro().email !== null
  const aujourdhui = isoDuJour()
  const [date, setDate] = useState(aujourdhui)
  const [choisi, setChoisi] = useState<string | null>(() => localStorage.getItem(CLE_PROFIL))
  const [formProfil, setFormProfil] = useState<'nouveau' | 'modifier' | null>(null)
  const [ajout, setAjout] = useState<{ moment: MomentJournal; entree?: EntreeJournal } | null>(null)

  const profil = etat.profils.find((p) => p.id === choisi) ?? etat.profils[0] ?? null
  const choisir = (id: string) => {
    localStorage.setItem(CLE_PROFIL, id)
    setChoisi(id)
  }

  const fenetres = (
    <>
      {formProfil && (
        <FormProfil
          profil={formProfil === 'modifier' ? profil : null}
          partage={partage}
          onFermer={() => setFormProfil(null)}
          onEnregistre={(id) => {
            choisir(id)
            setFormProfil(null)
          }}
        />
      )}
      {ajout && profil && (
        <AjoutAliment date={date} profilId={profil.id} moment={ajout.moment} entree={ajout.entree} onFermer={() => setAjout(null)} />
      )}
    </>
  )

  if (!profil) {
    return (
      <>
        <header className="entete">
          <h1>Calories</h1>
        </header>
        <div className="vide">
          <div className="grand">🔥</div>
          <p>
            Notez ce que vous mangez : les plats du menu sont calculés tout seuls, les autres aliments se cherchent ou se scannent.
            Chacun a son journal et son objectif.
          </p>
          <button className="btn" onClick={() => setFormProfil('nouveau')}>
            Créer mon profil
          </button>
        </div>
        {fenetres}
      </>
    )
  }

  const obj = objectifs(profil, ANNEE)
  const entrees = entreesDuJour(etat, date, profil.id)
  const total = totalEntrees(entrees)
  const restant = obj.kcal - total.kcal
  const prevus = repasPrevus(etat, date).filter((r) => !entrees.some((x) => x.source.type === 'recette' && x.source.id === r.recetteId))
  const libelleDate = date === aujourdhui ? 'Aujourd’hui' : date === ajouterJours(aujourdhui, -1) ? 'Hier' : formaterJourComplet(date)

  const ajouterPrevu = (recetteId: string, moment: MomentJournal) => {
    const r = parId.get(recetteId)
    if (!r) return
    const { parPart } = nutritionRecette(r, nutrition)
    modifier((e) =>
      ajouterEntree(e, date, profil.id, { moment, libelle: r.titre, unite: 'part', quantite: 1, pour: parPart, source: { type: 'recette', id: r.id } }),
    )
  }

  return (
    <>
      <header className="entete">
        <div className="titre-avec-action">
          <h1>Calories</h1>
          <button className="btn-rond" aria-label={`Profil de ${profil.prenom}`} onClick={() => setFormProfil('modifier')}>
            ⚙️
          </button>
        </div>
        <div className="puces" style={{ marginTop: 8 }}>
          {etat.profils.map((p) => (
            <button key={p.id} className={`puce ${p.id === profil.id ? 'active' : ''}`} aria-pressed={p.id === profil.id} onClick={() => choisir(p.id)}>
              {p.prenom}
            </button>
          ))}
          <button className="puce" onClick={() => setFormProfil('nouveau')}>
            ＋ Personne
          </button>
        </div>
        <div className="semaine-nav" style={{ marginTop: 6 }}>
          <button className="btn-rond" aria-label="Jour précédent" onClick={() => setDate(ajouterJours(date, -1))}>
            ‹
          </button>
          <div className="titre">
            <strong>{libelleDate}</strong>
          </div>
          <button className="btn-rond" aria-label="Jour suivant" disabled={date >= aujourdhui} onClick={() => setDate(ajouterJours(date, 1))}>
            ›
          </button>
        </div>
      </header>

      <div className="bloc resume-calories">
        <div className="calcul-restant">
          <div>
            <strong>{kcal(obj.kcal)}</strong>
            <small>Objectif</small>
          </div>
          <span aria-hidden>−</span>
          <div>
            <strong>{kcal(total.kcal)}</strong>
            <small>Mangé</small>
          </div>
          <span aria-hidden>=</span>
          <div className={restant < 0 ? 'depasse' : 'reste'}>
            <strong>{kcal(Math.abs(restant))}</strong>
            <small>{restant < 0 ? 'En trop' : 'Restant'}</small>
          </div>
        </div>
        <Jauge libelle="Calories" valeur={total.kcal} objectif={obj.kcal} unite="kcal" />
        <Jauge libelle="Protéines" valeur={total.proteines} objectif={obj.proteines} unite="g" />
        <Jauge libelle="Glucides" valeur={total.glucides} objectif={obj.glucides} unite="g" />
        <Jauge libelle="Lipides" valeur={total.lipides} objectif={obj.lipides} unite="g" />
      </div>

      {MOMENTS.map(([moment, libelle]) => {
        const liste = entrees.filter((x) => x.moment === moment)
        const prevusIci = prevus.filter((r) => r.momentJournal === moment)
        return (
          <div key={moment} className="bloc moment-journal">
            <div className="ligne-reglage" style={{ paddingTop: 0 }}>
              <h2 style={{ margin: 0 }}>{libelle}</h2>
              <span className="texte-doux">{liste.length > 0 && `${kcal(totalEntrees(liste).kcal)} kcal`}</span>
            </div>
            {liste.map((x) => {
              const n = nutrimentsEntree(x)
              return (
                <button key={x.id} className="entree-journal" onClick={() => setAjout({ moment, entree: x })}>
                  <span className="texte">
                    <span>{x.libelle}</span>
                    <small>
                      {formaterQuantiteEntree(x)} · <Macros n={n} compact />
                    </small>
                  </span>
                  <strong>{kcal(n.kcal)}</strong>
                </button>
              )
            })}
            {prevusIci.map((r) => {
              const recette = parId.get(r.recetteId)
              if (!recette) return null
              const parPart = nutritionRecette(recette, nutrition).parPart
              return (
                <div key={`${r.recetteId}-${r.moment}`} className="prevu-journal">
                  <span>
                    🍽 Prévu : {recette.titre}
                    {parPart.kcal > 0 && <small> · {kcal(parPart.kcal)} kcal la part</small>}
                  </span>
                  <button className="btn secondaire" disabled={parPart.kcal === 0} onClick={() => ajouterPrevu(r.recetteId, moment)}>
                    J’ai mangé ça
                  </button>
                </div>
              )
            })}
            <button className="btn discret" onClick={() => setAjout({ moment })}>
              ＋ Ajouter
            </button>
          </div>
        )
      })}
      {date === aujourdhui && entrees.length === 0 && (
        <p className="texte-doux" style={{ textAlign: 'center' }}>
          Astuce : « ＋ Ajouter » propose aussi vos aliments récents et les plats du menu.
        </p>
      )}
      <div style={{ height: 72 }} aria-hidden />
      <button className="bouton-flottant" aria-label="Ajouter un aliment" onClick={() => setAjout({ moment: momentSelonHeure() })}>
        ＋
      </button>
      {fenetres}
    </>
  )
}
