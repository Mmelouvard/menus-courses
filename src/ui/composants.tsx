import { useEffect, useState, type ReactNode } from 'react'
import type { Ingredient, Recette } from '../data/types'
import { estPoisson, estViande, tempsTotal } from '../data/types'
import type { Note } from '../logique/etat'

export function Stepper(props: { valeur: number; min: number; max: number; onChange: (v: number) => void; libelle?: string }) {
  const { valeur, min, max, onChange, libelle } = props
  return (
    <span className="stepper">
      <button className="btn-rond" aria-label={`Moins${libelle ? ' de ' + libelle : ''}`} disabled={valeur <= min} onClick={() => onChange(valeur - 1)}>
        −
      </button>
      <span className="valeur">{valeur}</span>
      <button className="btn-rond" aria-label={`Plus${libelle ? ' de ' + libelle : ''}`} disabled={valeur >= max} onClick={() => onChange(valeur + 1)}>
        +
      </button>
    </span>
  )
}

export function Etoiles(props: { note?: Note; onNoter?: (n: Note) => void }) {
  const { note = 0, onNoter } = props
  if (!onNoter) {
    // Lecture seule : du texte, pour pouvoir l'afficher dans un bouton (liste de recettes).
    return (
      <span className="etoiles lecture" aria-label={`Notée ${note} sur 5`}>
        {'★'.repeat(note)}
        <span className="vides">{'★'.repeat(5 - note)}</span>
      </span>
    )
  }
  return (
    <span className="etoiles" role="radiogroup" aria-label="Note">
      {([1, 2, 3, 4, 5] as Note[]).map((n) => (
        <button
          key={n}
          className={n <= note ? 'pleine' : ''}
          aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
          onClick={() => onNoter(n)}
        >
          ★
        </button>
      ))}
    </span>
  )
}

export function familleCss(r: Recette): string {
  return estViande(r) ? 'viande' : estPoisson(r) ? 'poisson' : 'vegetarien'
}

export function Tuile({ recette }: { recette: Recette }) {
  return (
    <span className={`tuile ${familleCss(recette)}`} aria-hidden>
      {recette.emoji}
    </span>
  )
}

export const PRIX = ['', '€', '€€', '€€€']

export function Meta({ recette, deSaison, longue }: { recette: Recette; deSaison?: boolean; longue?: boolean }) {
  return (
    <span className="meta">
      <span>⏱ {tempsTotal(recette)} min</span>
      <span>{PRIX[recette.prix]}</span>
      {estViande(recette) && <span>🥩</span>}
      {estPoisson(recette) && <span>🐟</span>}
      {deSaison && <span title="De saison">🍃</span>}
      {longue && <span>· week-end</span>}
    </span>
  )
}

export function Feuille(props: { onFermer: () => void; children: ReactNode; titre: string }) {
  const { onFermer, children, titre } = props
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer()
    document.addEventListener('keydown', echap)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', echap)
      document.body.style.overflow = ''
    }
  }, [onFermer])
  return (
    <div className="feuille-fond" onClick={onFermer}>
      <div className="feuille" role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export function contient(texte: string, recherche: string): boolean {
  return normaliser(texte).includes(normaliser(recherche.trim()))
}

/** 0 : le nom commence par la recherche, 1 : un de ses mots, 2 : ailleurs. */
function pertinence(nom: string, recherche: string): number {
  const n = normaliser(nom)
  const r = normaliser(recherche.trim())
  return n.startsWith(r) ? 0 : n.split(/[\s'’(-]+/).some((mot) => mot.startsWith(r)) ? 1 : 2
}

/** Champ de recherche d'un ingrédient ; `onCreer` propose d'en ajouter un qui n'existe pas. */
export function ChoixIngredient(props: {
  ingredients: readonly Ingredient[]
  exclure: string[]
  onChoisir: (i: Ingredient) => void
  placeholder: string
  onCreer?: (nom: string) => void
}) {
  const { ingredients, exclure, onChoisir, placeholder, onCreer } = props
  const [texte, setTexte] = useState('')
  const cherche = texte.trim().length >= 2
  const resultats = cherche
    ? ingredients
        .filter((i) => !exclure.includes(i.id) && contient(i.nom, texte))
        .sort((a, b) => pertinence(a.nom, texte) - pertinence(b.nom, texte) || a.nom.localeCompare(b.nom, 'fr'))
        .slice(0, 8)
    : []
  const existeDeja = ingredients.some((i) => normaliser(i.nom) === normaliser(texte.trim()))
  const creer = cherche && onCreer && !existeDeja
  return (
    <div className="autocompletion">
      <input className="champ" value={texte} placeholder={placeholder} onChange={(e) => setTexte(e.target.value)} />
      {(resultats.length > 0 || creer) && (
        <ul>
          {resultats.map((i) => (
            <li key={i.id}>
              <button
                onClick={() => {
                  onChoisir(i)
                  setTexte('')
                }}
              >
                {i.nom}
              </button>
            </li>
          ))}
          {creer && (
            <li>
              <button
                className="creer"
                onClick={() => {
                  onCreer(texte.trim())
                  setTexte('')
                }}
              >
                ＋ Nouvel ingrédient « {texte.trim()} »
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
