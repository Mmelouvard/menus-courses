import langue from '@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz?url'
import { createWorker, OEM, PSM, type Line, type Page, type Worker } from 'tesseract.js'
import moteur from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import programme from 'tesseract.js/dist/worker.min.js?url'
import type { LigneLue } from './scan'

// Lecture du texte d'une photo (Tesseract), entièrement sur le téléphone : la photo n'est envoyée nulle part.
// Le moteur et le français sont servis par l'appli, pas par un CDN, et gardés hors ligne par sw.js.
// Ce fichier n'est chargé qu'à la première photo (import() dans ScanRecette.tsx).

/** Au-delà, la lecture ralentit sans devenir plus juste. */
const COTE_MAX = 2400

export interface OptionsLecture {
  signal: AbortSignal
  /** Avancement de 0 à 1, toutes photos comprises. */
  surProgres: (avancement: number) => void
}

const CASE = 32

/**
 * Efface les ombres : en noir et blanc, chaque point est comparé à la clarté du papier autour de lui.
 * Sans cela, la partie de la page dans l'ombre (celle du téléphone, souvent) n'est pas lue du tout.
 */
function egaliserLumiere({ data, width: l, height: h }: ImageData): void {
  const gris = new Uint8Array(l * h)
  for (let i = 0; i < gris.length; i++) gris[i] = (data[4 * i] * 77 + data[4 * i + 1] * 150 + data[4 * i + 2] * 29) >> 8
  // Clarté du papier par case : le ton que 90 % des points de la case et de ses voisines ne dépassent pas.
  const nx = Math.ceil(l / CASE)
  const ny = Math.ceil(h / CASE)
  const histos = new Uint32Array(nx * ny * 256)
  for (let y = 0; y < h; y++) {
    const rang = Math.floor(y / CASE) * nx
    for (let x = 0; x < l; x++) histos[(rang + Math.floor(x / CASE)) * 256 + gris[y * l + x]]++
  }
  const papier = new Float32Array(nx * ny)
  const cumul = new Uint32Array(256)
  for (let cy = 0; cy < ny; cy++) {
    for (let cx = 0; cx < nx; cx++) {
      cumul.fill(0)
      let total = 0
      for (let vy = Math.max(0, cy - 1); vy <= Math.min(ny - 1, cy + 1); vy++) {
        for (let vx = Math.max(0, cx - 1); vx <= Math.min(nx - 1, cx + 1); vx++) {
          const debut = (vy * nx + vx) * 256
          for (let t = 0; t < 256; t++) {
            cumul[t] += histos[debut + t]
            total += histos[debut + t]
          }
        }
      }
      let ton = 0
      for (let vus = cumul[0]; vus < total * 0.9 && ton < 255; ) vus += cumul[++ton]
      papier[cy * nx + cx] = Math.max(40, ton)
    }
  }
  // Passage en douceur d'une case à l'autre.
  for (let y = 0; y < h; y++) {
    const fy = Math.min(ny - 1, Math.max(0, y / CASE - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(ny - 1, y0 + 1)
    for (let x = 0; x < l; x++) {
      const fx = Math.min(nx - 1, Math.max(0, x / CASE - 0.5))
      const x0 = Math.floor(fx)
      const x1 = Math.min(nx - 1, x0 + 1)
      const haut = papier[y0 * nx + x0] * (1 - fx + x0) + papier[y0 * nx + x1] * (fx - x0)
      const bas = papier[y1 * nx + x0] * (1 - fx + x0) + papier[y1 * nx + x1] * (fx - x0)
      const v = (gris[y * l + x] * 245) / (haut * (1 - fy + y0) + bas * (fy - y0))
      const i = 4 * (y * l + x)
      data[i] = data[i + 1] = data[i + 2] = v // borné à 255 par le tableau
    }
  }
}

async function versCanevas(photo: Blob, quarts: number): Promise<HTMLCanvasElement> {
  const adresse = URL.createObjectURL(photo)
  try {
    const img = new Image()
    img.src = adresse
    await img.decode() // l'orientation notée par l'appareil photo est appliquée
    const echelle = Math.min(1, COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight))
    const l = Math.round(img.naturalWidth * echelle)
    const h = Math.round(img.naturalHeight * echelle)
    const canevas = document.createElement('canvas')
    canevas.width = quarts % 2 ? h : l
    canevas.height = quarts % 2 ? l : h
    const c = canevas.getContext('2d')!
    c.translate(canevas.width / 2, canevas.height / 2)
    c.rotate((quarts * Math.PI) / 2)
    c.drawImage(img, -l / 2, -h / 2, l, h)
    const image = c.getImageData(0, 0, canevas.width, canevas.height)
    egaliserLumiere(image)
    c.putImageData(image, 0, 0)
    return canevas
  } finally {
    URL.revokeObjectURL(adresse)
  }
}

const toutesLignes = (page: Page): Line[] => (page.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
const hauteurDe = (l: Line) => l.rowAttributes?.rowHeight || l.bbox.y1 - l.bbox.y0

/** Compteur commun : les paragraphes de deux lectures (deux colonnes) ne se confondent pas. */
let numeroParagraphe = 0

/** Lignes de la page, ou seulement celles dont le milieu est entre deux hauteurs. */
function lignesDe(page: Page, haut = -Infinity, bas = Infinity): LigneLue[] {
  let paragraphe = numeroParagraphe
  const lignes = (page.blocks ?? []).flatMap((b) =>
    b.paragraphs.flatMap((p) => {
      paragraphe++
      return p.lines
        .filter((l) => (l.bbox.y0 + l.bbox.y1) / 2 >= haut && (l.bbox.y0 + l.bbox.y1) / 2 < bas)
        .map((l) => ({ texte: l.text.trim(), confiance: l.confidence, hauteur: hauteurDe(l), paragraphe }))
    }),
  )
  numeroParagraphe = paragraphe
  return lignes
}

/** Assez de texte lu avec assurance ? Une photo à l'envers donne du charabia, de confiance très basse. */
const lisible = (page: Page) => toutesLignes(page).reduce((n, l) => (l.confidence >= 70 ? n + l.text.length : n), 0) >= 60

/** Quarts de tour à faire pour remettre droite une page lue couchée ; 0 si elle est droite. */
function quartsManquants(page: Page): number {
  const longues = toutesLignes(page).filter((l) => l.confidence >= 70 && l.words.length >= 2)
  const versLeBas = longues.filter((l) => l.words.at(-1)!.bbox.y0 > l.words[0].bbox.y1).length
  const versLeHaut = longues.filter((l) => l.words.at(-1)!.bbox.y1 < l.words[0].bbox.y0).length
  if (Math.max(versLeBas, versLeHaut) <= longues.length / 2) return 0
  return versLeBas > versLeHaut ? 3 : 1
}

interface Colonnes {
  /** Milieu du blanc entre les deux colonnes. */
  x: number
  haut: number
  bas: number
}

/** Deux colonnes lues d'un seul tenant : un large blanc au même endroit dans au moins trois lignes. */
function trouverColonnes(page: Page): Colonnes | null {
  const lignes = toutesLignes(page)
  const blancs = lignes.flatMap((l) => {
    const h = hauteurDe(l)
    return l.words.slice(1).flatMap((m, k) => {
      const a = l.words[k].bbox.x1
      return m.bbox.x0 - a > h * 1.1 ? [{ a, b: m.bbox.x0, h, ligne: l }] : []
    })
  })
  let alignes: typeof blancs = []
  for (const ref of blancs) {
    const autres = blancs.filter((x) => Math.abs(x.b - ref.b) < ref.h * 1.2)
    if (autres.length > alignes.length) alignes = autres
  }
  const a = Math.max(...alignes.map((x) => x.a))
  const b = Math.min(...alignes.map((x) => x.b))
  if (alignes.length < 3 || b <= a) return null
  // Les colonnes montent et descendent jusqu'à une ligne qui passe par-dessus le blanc (titre, bas de page).
  const premier = Math.min(...alignes.map((x) => x.ligne.bbox.y0))
  const dernier = Math.max(...alignes.map((x) => x.ligne.bbox.y1))
  const x = Math.round((a + b) / 2)
  const barres = lignes
    .filter((l) => {
      const aGauche = l.words.filter((m) => m.bbox.x0 < x).map((m) => m.bbox.x1)
      const aDroite = l.words.filter((m) => m.bbox.x1 > x).map((m) => m.bbox.x0)
      return l.confidence >= 60 && aGauche.length > 0 && aDroite.length > 0 && Math.min(...aDroite) - Math.max(...aGauche) < hauteurDe(l) * 1.1
    })
    .map((l) => l.bbox)
  return {
    x,
    haut: Math.max(0, ...barres.filter((l) => l.y1 <= premier).map((l) => l.y1)),
    bas: Math.min(Infinity, ...barres.filter((l) => l.y0 >= dernier).map((l) => l.y0)),
  }
}

async function lireUne(lecteur: Worker, photo: Blob, signal: AbortSignal): Promise<LigneLue[]> {
  const lireSens = async (quarts: number) => {
    signal.throwIfAborted()
    const image = await versCanevas(photo, quarts)
    const { data } = await lecteur.recognize(image, { rotateAuto: true }, { text: false, blocks: true })
    return { image, page: data }
  }
  // Une photo prise à plat au-dessus du livre est souvent enregistrée couchée ou à l'envers.
  // Tesseract lit un texte couché dans un sens sur deux, jamais à l'envers : un demi-tour couvre le reste.
  let quarts = 0
  let lu = await lireSens(quarts)
  if (!lisible(lu.page)) {
    const autre = await lireSens(2)
    if (lisible(autre.page)) {
      quarts = 2
      lu = autre
    }
  }
  const manquants = quartsManquants(lu.page)
  if (manquants) lu = await lireSens((quarts + manquants) % 4)

  const { image, page } = lu
  const colonnes = lisible(page) ? trouverColonnes(page) : null
  if (!colonnes) return lignesDe(page)
  const { x, haut } = colonnes
  const bas = Math.min(colonnes.bas, image.height)
  const colonne = async (left: number, width: number) => {
    signal.throwIfAborted()
    const rectangle = { left, top: haut, width, height: bas - haut }
    const { data } = await lecteur.recognize(image, { rotateRadians: page.rotateRadians ?? 0, rectangle }, { text: false, blocks: true })
    return lignesDe(data)
  }
  return [...lignesDe(page, -Infinity, haut), ...(await colonne(0, x)), ...(await colonne(x, image.width - x)), ...lignesDe(page, bas)]
}

/** Lignes lues sur chaque photo, dans l'ordre. */
export async function lirePhotos(photos: readonly Blob[], { signal, surProgres }: OptionsLecture): Promise<LigneLue[][]> {
  let faites = 0
  // Tesseract ne répond jamais si on l'arrête ou si le fichier de langue manque (hors ligne) : on guette les deux ici.
  let interrompre: (raison: unknown) => void = () => undefined
  const arret = new Promise<never>((_, rejeter) => {
    interrompre = rejeter
  })
  const surArret = () => interrompre(signal.reason)
  signal.addEventListener('abort', surArret)
  const creation = createWorker('fra', OEM.LSTM_ONLY, {
    workerPath: programme,
    workerBlobURL: false,
    corePath: moteur,
    langPath: new URL('.', new URL(langue, location.href)).href,
    cacheMethod: 'none',
    logger: (m) => {
      if (m.status === 'recognizing text') surProgres((faites + m.progress) / photos.length)
    },
    errorHandler: (e: unknown) => interrompre(new Error(String(e))),
  })
  const lire = async () => {
    const lecteur = await creation
    await lecteur.setParameters({ tessedit_pageseg_mode: PSM.AUTO, user_defined_dpi: '300' })
    const pages: LigneLue[][] = []
    for (const photo of photos) {
      pages.push(await lireUne(lecteur, photo, signal))
      faites++
    }
    return pages
  }
  try {
    signal.throwIfAborted()
    return await Promise.race([arret, lire()])
  } finally {
    signal.removeEventListener('abort', surArret)
    creation.then((l) => l.terminate()).catch(() => undefined)
  }
}
