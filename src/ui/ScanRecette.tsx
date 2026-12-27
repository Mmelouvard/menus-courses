import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ajouterPage, texteDeLaPage } from '../logique/scan'

// Recette photographiée (livre, magazine, capture d'écran) : le texte lu rejoint la zone de texte de la dictée,
// où il se corrige avant de remplir la recette.

export function ScanRecette(props: { occupe: boolean; onOccupe: (occupe: boolean) => void; onTexte: (ajouter: (avant: string) => string) => void }) {
  const { occupe, onOccupe, onTexte } = props
  const [avancement, setAvancement] = useState(0)
  const [message, setMessage] = useState<{ texte: string; erreur?: boolean } | null>(null)
  const appareil = useRef<HTMLInputElement>(null)
  const galerie = useRef<HTMLInputElement>(null)
  const arret = useRef<AbortController | null>(null)

  useEffect(() => () => arret.current?.abort(), [])

  const lire = async (e: ChangeEvent<HTMLInputElement>) => {
    const photos = [...(e.target.files ?? [])]
    e.target.value = '' // la même photo peut être reprise
    if (!photos.length) return
    const controle = new AbortController()
    arret.current = controle
    setAvancement(0)
    setMessage(null)
    onOccupe(true)
    try {
      const { lirePhotos } = await import('../logique/lecturePhoto')
      const pages = await lirePhotos(photos, { signal: controle.signal, surProgres: setAvancement })
      const textes = pages.map(texteDeLaPage).filter(Boolean)
      if (textes.length) {
        onTexte((avant) => textes.reduce(ajouterPage, avant))
        setMessage({ texte: '✓ Texte lu. Relisez-le, surtout les quantités, puis touchez « Remplir la recette ». La recette continue sur une autre page ? Photographiez-la aussi.' })
      } else {
        setMessage({ texte: 'Je n’ai pas réussi à lire cette photo. Reprenez-la de plus près, bien à plat et sans ombre. L’écriture à la main ne se lit pas.', erreur: true })
      }
    } catch {
      if (controle.signal.aborted) return
      setMessage({
        texte: navigator.onLine
          ? 'La photo n’a pas pu être lue. Essayez avec une autre photo.'
          : 'La première lecture d’une photo a besoin d’internet. Ensuite, elle marche aussi sans réseau.',
        erreur: true,
      })
    } finally {
      if (arret.current === controle) onOccupe(false)
    }
  }

  return (
    <div className="scan">
      <input ref={appareil} type="file" accept="image/*" capture="environment" hidden aria-label="Prendre la recette en photo" onChange={lire} />
      <input ref={galerie} type="file" accept="image/*" multiple hidden aria-label="Choisir des photos de la recette" onChange={lire} />
      {occupe ? (
        <>
          <p className="texte-doux" role="status" style={{ margin: 0 }}>
            {avancement ? 'Lecture de la photo…' : 'Préparation de la lecture…'}
          </p>
          <div className="jauge-fond" role="progressbar" aria-label="Lecture de la photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avancement * 100)}>
            <div className="jauge-barre" style={{ width: `${Math.max(3, avancement * 100)}%` }} />
          </div>
          <button className="btn secondaire" onClick={() => arret.current?.abort()}>
            Annuler
          </button>
        </>
      ) : (
        <div className="rangee-boutons" style={{ margin: 0 }}>
          <button className="btn" onClick={() => appareil.current?.click()}>
            📷 Photo
          </button>
          <button className="btn secondaire" onClick={() => galerie.current?.click()}>
            🖼️ Galerie
          </button>
        </div>
      )}
      {message && (
        <p className={message.erreur ? 'alerte' : 'dictee-compris'} role="status" style={{ margin: 0 }}>
          {message.texte}
        </p>
      )}
    </div>
  )
}
