import { useCallback, useMemo, useState } from 'react'
import type { Recette } from './data/types'
import { lundiDe } from './logique/dates'
import { EcranCalories } from './ui/EcranCalories'
import { EcranCourses, useListeCourses } from './ui/EcranCourses'
import { EcranMenu } from './ui/EcranMenu'
import { EcranRecettes } from './ui/EcranRecettes'
import { EcranReglages } from './ui/EcranReglages'
import { EditeurRecette } from './ui/EditeurRecette'
import { FicheRecette } from './ui/FicheRecette'
import { AppContexte, type AppCtx, type Onglet } from './ui/contexte'

const ONGLETS: [Onglet, string, string][] = [
  ['menu', '🗓️', 'Menu'],
  ['courses', '🛒', 'Courses'],
  ['recettes', '📖', 'Recettes'],
  ['calories', '🔥', 'Calories'],
  ['reglages', '⚙️', 'Réglages'],
]

export default function App() {
  const [onglet, setOngletBrut] = useState<Onglet>('menu')
  const [debut, setDebut] = useState(() => lundiDe())
  const [fiche, setFiche] = useState<{ id: string; couverts?: number } | null>(null)
  // Écran de saisie : { initiale: null } pour une nouvelle recette.
  const [editeur, setEditeur] = useState<{ initiale: Recette | null } | null>(null)

  const setOnglet = useCallback((o: Onglet) => {
    setOngletBrut(o)
    window.scrollTo(0, 0)
  }, [])
  const ouvrirFiche = useCallback((id: string, couverts?: number) => setFiche({ id, couverts }), [])
  const fermerFiche = useCallback(() => setFiche(null), [])
  const editerRecette = useCallback((initiale: Recette | null) => {
    setFiche(null)
    setEditeur({ initiale })
  }, [])
  const fermerEditeur = useCallback(() => setEditeur(null), [])
  const recetteEnregistree = useCallback((id: string) => {
    setEditeur(null)
    setFiche({ id })
  }, [])
  const ctx = useMemo<AppCtx>(
    () => ({ debut, setDebut, setOnglet, ouvrirFiche, editerRecette }),
    [debut, setOnglet, ouvrirFiche, editerRecette],
  )
  const { restants } = useListeCourses(debut)

  return (
    <AppContexte.Provider value={ctx}>
      <main className="appli">
        {onglet === 'menu' && <EcranMenu />}
        {onglet === 'courses' && <EcranCourses />}
        {onglet === 'recettes' && <EcranRecettes />}
        {onglet === 'calories' && <EcranCalories />}
        {onglet === 'reglages' && <EcranReglages />}
      </main>
      <nav className="nav" aria-label="Navigation principale">
        <div className="nav-interieur">
          {ONGLETS.map(([id, icone, libelle]) => (
            <button key={id} className={onglet === id ? 'actif' : ''} aria-current={onglet === id ? 'page' : undefined} onClick={() => setOnglet(id)}>
              <span className="icone" aria-hidden>
                {icone}
              </span>
              {libelle}
              {id === 'courses' && restants > 0 && <span className="pastille">{restants}</span>}
            </button>
          ))}
        </div>
      </nav>
      {fiche && <FicheRecette key={fiche.id} recetteId={fiche.id} couverts={fiche.couverts} onFermer={fermerFiche} />}
      {editeur && <EditeurRecette initiale={editeur.initiale} onFermer={fermerEditeur} onEnregistree={recetteEnregistree} />}
    </AppContexte.Provider>
  )
}
