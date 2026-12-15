import { useEffect, useRef, useState, type FormEvent } from 'react'

// Lecture d'un code-barres avec l'appareil photo.
// Android (Chrome) sait lire les codes-barres tout seul ; sinon (iPhone…), on charge la bibliothèque
// barcode-detector, dont le fichier .wasm (≈ 1 Mo) est servi par l'appli elle-même, pas par un CDN.

interface Detecteur {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

async function creerDetecteur(): Promise<Detecteur> {
  type Natif = { new (o: { formats: string[] }): Detecteur; getSupportedFormats(): Promise<string[]> }
  const natif = (globalThis as { BarcodeDetector?: Natif }).BarcodeDetector
  if (natif) {
    try {
      const formats = (await natif.getSupportedFormats()).filter((f) => FORMATS.includes(f))
      if (formats.length) return new natif({ formats })
    } catch {
      // on passe à la bibliothèque
    }
  }
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasm }] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ])
  prepareZXingModule({
    overrides: { locateFile: (chemin: string, prefixe: string) => (chemin.endsWith('.wasm') ? wasm : prefixe + chemin) },
  })
  return new BarcodeDetector({ formats: FORMATS as never })
}

export function Scanner(props: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const surCode = useRef(props.onCode)
  useEffect(() => {
    surCode.current = props.onCode
  })
  const [etat, setEtat] = useState<'demarrage' | 'actif' | 'erreur'>('demarrage')
  const [message, setMessage] = useState('')
  const [saisie, setSaisie] = useState('')

  useEffect(() => {
    let flux: MediaStream | null = null
    let fini = false
    let minuteur: ReturnType<typeof setTimeout> | undefined
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('indisponible')
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        const v = video.current
        if (fini || !v) return
        v.srcObject = flux
        await v.play()
        const detecteur = await creerDetecteur()
        if (fini) return
        setEtat('actif')
        const boucle = async () => {
          if (fini) return
          try {
            if (v.readyState >= 2) {
              const code = (await detecteur.detect(v)).find((c) => /^\d{8,14}$/.test(c.rawValue))
              if (code && !fini) {
                fini = true
                navigator.vibrate?.(60)
                surCode.current(code.rawValue)
                return
              }
            }
          } catch {
            // image illisible : on réessaie
          }
          minuteur = setTimeout(boucle, 200)
        }
        void boucle()
      } catch (e) {
        if (fini) return
        setEtat('erreur')
        setMessage(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'L’accès à l’appareil photo est refusé. Autorisez-le dans les réglages du téléphone, ou tapez le numéro ci-dessous.'
            : 'Appareil photo indisponible. Tapez le numéro écrit sous le code-barres.',
        )
      }
    })()
    return () => {
      fini = true
      clearTimeout(minuteur)
      flux?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const valider = (ev: FormEvent) => {
    ev.preventDefault()
    const code = saisie.replace(/\D/g, '')
    if (code.length >= 8) props.onCode(code)
  }

  return (
    <div className="scanner">
      {etat !== 'erreur' && (
        <div className="viseur">
          <video ref={video} playsInline muted autoPlay />
          <span className="cadre" aria-hidden />
        </div>
      )}
      <p className="texte-doux" role="status">
        {etat === 'demarrage' ? 'Ouverture de l’appareil photo…' : etat === 'actif' ? 'Visez le code-barres du produit.' : message}
      </p>
      <form className="ligne-saisie" onSubmit={valider}>
        <input
          className="champ"
          inputMode="numeric"
          placeholder="Numéro sous le code-barres"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
        />
        <button className="btn" disabled={saisie.replace(/\D/g, '').length < 8}>
          Chercher
        </button>
      </form>
    </div>
  )
}
