import { useState } from 'react'
import type { Activite, ObjectifPoids, Profil, Sexe } from '../logique/etat'
import { enregistrerProfil, nouvelId, supprimerProfil } from '../logique/journal'
import { modifier } from '../logique/magasin'
import { ACTIVITES, OBJECTIFS_POIDS, objectifs } from '../logique/nutrition'
import { Feuille } from './composants'

const ANNEE = new Date().getFullYear()

interface Saisie {
  prenom: string
  sexe: Sexe
  anneeNaissance: string
  tailleCm: string
  poidsKg: string
  activite: Activite
  objectif: ObjectifPoids
  kcalPerso: string
}

const nombre = (s: string) => Number.parseFloat(s.replace(',', '.'))

/** Création ou modification d'une personne qui suit ses calories. */
export function FormProfil(props: { profil: Profil | null; onFermer: () => void; onEnregistre: (id: string) => void; partage: boolean }) {
  const { profil, onFermer, onEnregistre, partage } = props
  const [s, setS] = useState<Saisie>(() => ({
    prenom: profil?.prenom ?? '',
    sexe: profil?.sexe ?? 'femme',
    anneeNaissance: profil ? String(profil.anneeNaissance) : '',
    tailleCm: profil ? String(profil.tailleCm) : '',
    poidsKg: profil ? String(profil.poidsKg).replace('.', ',') : '',
    activite: profil?.activite ?? 'leger',
    objectif: profil?.objectif ?? 'maintenir',
    kcalPerso: profil?.kcalPerso ? String(profil.kcalPerso) : '',
  }))
  const [erreur, setErreur] = useState<string | null>(null)
  const maj = (p: Partial<Saisie>) => {
    setS((x) => ({ ...x, ...p }))
    setErreur(null)
  }

  const annee = Math.round(nombre(s.anneeNaissance))
  const taille = nombre(s.tailleCm)
  const poids = nombre(s.poidsKg)
  const valide = s.prenom.trim() && annee > ANNEE - 110 && annee <= ANNEE - 10 && taille >= 100 && taille <= 230 && poids >= 25 && poids <= 300
  const construit = (): Profil => ({
    id: profil?.id ?? nouvelId('p'),
    prenom: s.prenom.trim(),
    sexe: s.sexe,
    anneeNaissance: annee,
    tailleCm: Math.round(taille),
    poidsKg: Math.round(poids * 10) / 10,
    activite: s.activite,
    objectif: s.objectif,
    ...(nombre(s.kcalPerso) > 0 ? { kcalPerso: Math.round(nombre(s.kcalPerso)) } : {}),
  })
  const apercu = valide ? objectifs(construit(), ANNEE) : null

  const enregistrer = () => {
    if (!valide) {
      setErreur('Vérifiez le prénom, l’année de naissance, la taille (en cm) et le poids (en kg).')
      return
    }
    const p = construit()
    modifier((e) => enregistrerProfil(e, p))
    onEnregistre(p.id)
  }
  const supprimer = () => {
    if (!profil) return
    const message = `Supprimer ${profil.prenom} et tout son journal${partage ? ', sur tous les téléphones du compte' : ''} ?`
    if (!confirm(message)) return
    modifier((e) => supprimerProfil(e, profil.id))
    onFermer()
  }

  return (
    <Feuille titre={profil ? `Profil de ${profil.prenom}` : 'Nouveau profil'} onFermer={onFermer}>
      <div className="haut opaque">
        <button className="btn-rond" aria-label="Fermer" onClick={onFermer}>
          ✕
        </button>
        <h1 className="titre-feuille">{profil ? `Profil de ${profil.prenom}` : 'Nouveau profil'}</h1>
        <span style={{ width: 40 }} />
      </div>
      <div className="contenu editeur">
        <div className="bloc formulaire">
          <label className="etiquette">
            Prénom
            <input className="champ" value={s.prenom} onChange={(e) => maj({ prenom: e.target.value })} />
          </label>
          <div className="etiquette" role="group" aria-label="Sexe">
            Sexe (pour le calcul des besoins)
            <div className="puces-wrap">
              {(
                [
                  ['femme', 'Femme'],
                  ['homme', 'Homme'],
                ] as [Sexe, string][]
              ).map(([v, l]) => (
                <button key={v} className={`puce ${s.sexe === v ? 'active' : ''}`} aria-pressed={s.sexe === v} onClick={() => maj({ sexe: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="trois-colonnes">
            <label className="etiquette">
              Née / né en
              <input className="champ" inputMode="numeric" placeholder="1990" value={s.anneeNaissance} onChange={(e) => maj({ anneeNaissance: e.target.value })} />
            </label>
            <label className="etiquette">
              Taille (cm)
              <input className="champ" inputMode="numeric" placeholder="170" value={s.tailleCm} onChange={(e) => maj({ tailleCm: e.target.value })} />
            </label>
            <label className="etiquette">
              Poids (kg)
              <input className="champ" inputMode="decimal" placeholder="65" value={s.poidsKg} onChange={(e) => maj({ poidsKg: e.target.value })} />
            </label>
          </div>
        </div>

        <div className="bloc formulaire">
          <div className="etiquette" role="group" aria-label="Activité">
            Activité
            <div className="choix-liste">
              {ACTIVITES.map(([v, l, detail]) => (
                <button key={v} className={`option-activite ${s.activite === v ? 'actif' : ''}`} aria-pressed={s.activite === v} onClick={() => maj({ activite: v })}>
                  <strong>{l}</strong>
                  <span>{detail}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="etiquette" role="group" aria-label="Objectif">
            Objectif
            <div className="puces-wrap">
              {OBJECTIFS_POIDS.map(([v, l]) => (
                <button key={v} className={`puce ${s.objectif === v ? 'active' : ''}`} aria-pressed={s.objectif === v} onClick={() => maj({ objectif: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bloc formulaire">
          <h2 style={{ margin: 0 }}>Objectif par jour</h2>
          {apercu ? (
            <p style={{ margin: 0 }}>
              <strong className="grand-chiffre">{apercu.kcal.toLocaleString('fr-FR')} kcal</strong>
              <br />
              <span className="texte-doux">
                Protéines {apercu.proteines} g · Glucides {apercu.glucides} g · Lipides {apercu.lipides} g
                <br />
                {apercu.calcule
                  ? `Dépense estimée ${apercu.depense.toLocaleString('fr-FR')} kcal par jour (formule de Mifflin-St Jeor)${s.objectif === 'perdre' ? ', moins 15 %' : s.objectif === 'prendre' ? ', plus 10 %' : ''}.`
                  : 'Objectif saisi à la main.'}
              </span>
            </p>
          ) : (
            <p className="texte-doux" style={{ margin: 0 }}>
              Remplissez l’année de naissance, la taille et le poids pour le calculer.
            </p>
          )}
          <label className="etiquette">
            Ou mon propre objectif (kcal, facultatif)
            <input className="champ" inputMode="numeric" placeholder="Laisser vide pour le calcul" value={s.kcalPerso} onChange={(e) => maj({ kcalPerso: e.target.value })} />
          </label>
        </div>

        {erreur && (
          <div className="alerte" role="alert">
            {erreur}
          </div>
        )}
        {profil && (
          <button className="btn danger large" onClick={supprimer}>
            Supprimer ce profil et son journal
          </button>
        )}
        <div className="barre-basse">
          <button className="btn large" onClick={enregistrer}>
            Enregistrer
          </button>
        </div>
      </div>
    </Feuille>
  )
}
