import { useCallback, useMemo, useState } from 'react'
import { lundiDe } from './logique/dates'
import { EcranCourses, useListeCourses } from './ui/EcranCourses'
import { EcranMenu } from './ui/EcranMenu'
import { EcranRecettes } from './ui/EcranRecettes'
import { EcranReglages } from './ui/EcranReglages'
import { FicheRecette } from './ui/FicheRecette'
import { AppContexte, type AppCtx, type Onglet } from './ui/contexte'

const ONGLETS: [Onglet, string, string][] = [
  ['menu', '🗓️', 'Menu'],
  ['courses', '🛒', 'Courses'],
  ['recettes', '📖', 'Recettes'],
  ['reglages', '⚙️', 'Réglages'],
]

export default function App() {
  const [onglet, setOngletBrut] = useState<Onglet>('menu')
  const [debut, setDebut] = useState(() => lundiDe())
  const [fiche, setFiche] = useState<{ id: string; couverts?: number } | null>(null)

  const setOnglet = useCallback((o: Onglet) => {
    setOngletBrut(o)
    window.scrollTo(0, 0)
  }, [])
  const ouvrirFiche = useCallback((id: string, couverts?: number) => setFiche({ id, couverts }), [])
  const fermerFiche = useCallback(() => setFiche(null), [])
  const ctx = useMemo<AppCtx>(() => ({ debut, setDebut, setOnglet, ouvrirFiche }), [debut, setOnglet, ouvrirFiche])
  const { restants } = useListeCourses(debut)

  return (
    <AppContexte.Provider value={ctx}>
      <main className="appli">
        {onglet === 'menu' && <EcranMenu />}
        {onglet === 'courses' && <EcranCourses />}
        {onglet === 'recettes' && <EcranRecettes />}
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
    </AppContexte.Provider>
  )
}
