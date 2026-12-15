import { useEffect, useRef, useState } from 'react'

// Dictée d'une recette : reconnaissance vocale du navigateur quand elle existe (Chrome sur Android, Safari),
// sinon le micro du clavier du téléphone dans la zone de texte. Le texte reste modifiable avant de remplir.

interface ResultatReco {
  isFinal: boolean
  0: { transcript: string }
}
interface Reconnaissance {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<ResultatReco> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type ConstructeurReco = new () => Reconnaissance
const fenetre = window as unknown as { SpeechRecognition?: ConstructeurReco; webkitSpeechRecognition?: ConstructeurReco }
const Reco = fenetre.SpeechRecognition ?? fenetre.webkitSpeechRecognition

const EXEMPLE =
  '« Poulet au curry pour 4 personnes, préparation 15 minutes, cuisson 30 minutes. Ingrédients : 600 g de poulet, 2 oignons, 1 boîte de lait de coco, 2 cuillères à soupe de curry. Étapes : faire revenir les oignons, ensuite ajouter le poulet et le curry, puis verser le lait de coco et laisser mijoter 20 minutes. »'

/** onRemplir lit le texte, remplit l'éditeur et renvoie ce qui a été compris. */
export function BlocDictee(props: { ouvertAuDepart: boolean; onRemplir: (texte: string) => string }) {
  const [ouvert, setOuvert] = useState(props.ouvertAuDepart)
  const [texte, setTexte] = useState('')
  const [provisoire, setProvisoire] = useState('')
  const [ecoute, setEcoute] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [compris, setCompris] = useState<string | null>(null)
  const reco = useRef<Reconnaissance | null>(null)
  const continuer = useRef(false)
  const silences = useRef(0)

  useEffect(
    () => () => {
      continuer.current = false
      reco.current?.abort()
    },
    [],
  )

  const demarrer = () => {
    if (!Reco) return
    reco.current?.abort()
    const r = new Reco()
    r.lang = 'fr-FR'
    // Une phrase à la fois, relancée tant qu'on n'arrête pas : le mode continu répète des phrases sur Android.
    r.continuous = false
    r.interimResults = true
    r.onresult = (e) => {
      let enCours = ''
      for (let k = e.resultIndex; k < e.results.length; k++) {
        const resultat = e.results[k]
        const dit = resultat[0].transcript.trim()
        if (resultat.isFinal) {
          if (dit) setTexte((x) => (x.trim() ? `${x.trimEnd()} ${dit}` : dit))
          silences.current = 0
        } else enCours += dit
      }
      setProvisoire(enCours)
    }
    r.onerror = (e) => {
      if (e.error === 'aborted') return
      if (e.error === 'no-speech') {
        silences.current++
        if (silences.current >= 2) continuer.current = false
        return
      }
      continuer.current = false
      setMessage(
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'Le micro n’est pas autorisé pour l’appli. Autorisez-le dans les réglages du navigateur, ou touchez la zone de texte et utilisez le micro du clavier.'
          : e.error === 'network'
            ? 'La dictée a besoin d’une connexion. Vous pouvez aussi utiliser le micro du clavier.'
            : 'La dictée s’est arrêtée. Reprenez, ou utilisez le micro du clavier.',
      )
    }
    r.onend = () => {
      setProvisoire('')
      if (continuer.current) {
        try {
          r.start()
          return
        } catch {
          continuer.current = false
        }
      }
      setEcoute(false)
    }
    reco.current = r
    continuer.current = true
    silences.current = 0
    setMessage(null)
    try {
      r.start()
      setEcoute(true)
    } catch {
      continuer.current = false
      setMessage('La dictée n’a pas pu démarrer : touchez la zone de texte et utilisez le micro du clavier.')
    }
  }

  const arreter = () => {
    continuer.current = false
    reco.current?.stop()
  }

  const remplir = () => {
    arreter()
    setCompris(props.onRemplir(texte))
    setOuvert(false)
  }

  if (!ouvert) {
    return (
      <div className="dictee-ferme">
        {compris && (
          <p className="dictee-compris" role="status">
            {compris}
          </p>
        )}
        <button className="btn secondaire large" onClick={() => setOuvert(true)}>
          🎤 {compris ? 'Reprendre la dictée' : 'Dicter ou coller la recette'}
        </button>
      </div>
    )
  }

  return (
    <div className="bloc formulaire dictee">
      <div className="titre-avec-action">
        <h2 style={{ margin: 0 }}>🎤 Dicter la recette</h2>
        <button className="btn discret" onClick={() => (arreter(), setOuvert(false))}>
          Fermer
        </button>
      </div>
      <p className="texte-doux" style={{ margin: 0 }}>
        Dites le nom, pour combien de personnes et les temps, puis « ingrédients » et la liste, puis « étapes ». Ce qui manque se complète après. Par exemple :
      </p>
      <p className="texte-doux exemple-dictee">{EXEMPLE}</p>
      {Reco ? (
        <button className={`btn large ${ecoute ? 'danger' : ''}`} onClick={ecoute ? arreter : demarrer} aria-pressed={ecoute}>
          {ecoute ? '⏹ J’ai fini de parler' : texte ? '🎤 Continuer à dicter' : '🎤 Appuyer pour parler'}
        </button>
      ) : (
        <p className="texte-doux" style={{ margin: 0 }}>
          Touchez la zone de texte, puis le micro 🎤 du clavier pour dicter.
        </p>
      )}
      {ecoute && <p className="ecoute-en-cours">● À l’écoute… parlez normalement, l’appli écrit au fur et à mesure.</p>}
      <textarea
        className="champ"
        rows={7}
        aria-label="Texte de la recette"
        value={provisoire ? `${texte} ${provisoire}`.trim() : texte}
        readOnly={ecoute}
        placeholder="Le texte dicté s’affiche ici, et se corrige à la main. Vous pouvez aussi y coller une recette copiée d’un site."
        onChange={(e) => setTexte(e.target.value)}
      />
      {message && (
        <p className="alerte" role="status" style={{ margin: 0 }}>
          {message}
        </p>
      )}
      <div className="rangee-boutons" style={{ margin: 0 }}>
        {texte && !ecoute && (
          <button className="btn secondaire" onClick={() => (setTexte(''), setMessage(null))}>
            Effacer
          </button>
        )}
        <button className="btn" disabled={!texte.trim()} onClick={remplir}>
          Remplir la recette
        </button>
      </div>
    </div>
  )
}
