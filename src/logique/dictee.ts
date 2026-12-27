import type { Ingredient, UniteBase, UniteRecette } from '../data/types'
import { devinerRayon } from './courses'
import { idUnique } from './recettesPerso'

// Lecture d'une recette dictée (ou collée depuis un site) : nom, personnes, temps, ingrédients, étapes.
// Tout se fait sur le téléphone, par règles simples : la personne vérifie ensuite dans l'éditeur.

export interface LigneDictee {
  ingredient: Ingredient
  /** Ingrédient absent de la liste, créé d'après ce qui a été dit. */
  nouveau: boolean
  /** 0 : quantité pas comprise ou pas dite. */
  quantite: number
  unite: UniteRecette
  precision?: string
}

export interface RecetteDictee {
  titre?: string
  emoji?: string
  portions?: number
  preparation?: number
  cuisson?: number
  lignes: LigneDictee[]
  etapes: string[]
}

export interface ContexteDictee {
  /** Ingrédients connus (référentiel, ingrédients perso, ceux créés dans l'éditeur). */
  catalogue: readonly Ingredient[]
  /** Nombre de recettes qui utilisent chaque ingrédient : départage « poulet » → blanc de poulet. */
  frequence?: ReadonlyMap<string, number>
  /** Poids moyen d'une pièce en grammes (pour « 3 pommes de terre » ou « 500 g de tomates »). */
  poidsPiece?: (id: string) => number | undefined
}

// ——— Découpage en jetons ———

interface Jeton {
  /** Texte d'origine. */
  t: string
  /** Minuscules, sans accents, œ → oe. */
  n: string
  debut: number
  type: 'mot' | 'nombre' | 'ponct'
}

export const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/’/g, "'")

const RE_JETON = /\d+(?:[.,]\d+)?(?:\/\d+)?|[½¼¾]|[a-zà-ÿœæç]+['’]|[a-zà-ÿœæç0-9]+(?:-[a-zà-ÿœæç0-9]+)*|\n|[.,;:!?•·]|[-–—](?=\s)/gi

function decouper(texte: string): Jeton[] {
  const jetons: Jeton[] = []
  for (const m of texte.matchAll(RE_JETON)) {
    const t = m[0]
    const type = /^[\d½¼¾]/.test(t) ? 'nombre' : /^[a-zà-ÿœæç0-9]/i.test(t) ? 'mot' : 'ponct'
    jetons.push({ t, n: normaliser(t), debut: m.index ?? 0, type })
  }
  return jetons
}

/** Ponctuation dite à voix haute, abréviations de cuillères avec des points, parenthèses. */
function preparerTexte(texte: string): string {
  return texte
    .replace(/[ \t]*\b(?:point )?(?:à la ligne|nouvelle ligne)\b[ \t]*/gi, '\n')
    .replace(/\s+virgule\b/gi, ',')
    .replace(/\bc\.\s*à\s*s(?:oupe)?\b\.?/gi, 'càs')
    .replace(/\bc\.\s*à\s*c(?:afé|\b)\.?/gi, 'càc') // pas de \b après « é » : il n'y est pas reconnu
    .replace(/\bcuil\.\s*/gi, 'cuillère ')
    .replace(/[()]/g, ' ')
}

const SEPARATEURS = new Set(['\n', '.', ',', ';', ':', '!', '?', '•', '·', '-', '–', '—'])
const FIN_PHRASE = new Set(['\n', '.', '!', '?', ';'])
const estSep = (j: Jeton | undefined) => !!j && j.type === 'ponct' && SEPARATEURS.has(j.n)

/** Texte d'origine de jetons consécutifs (« d'ail » sans espace). */
function texteDe(jetons: Jeton[]): string {
  let s = ''
  for (const j of jetons) {
    if (j.type === 'ponct') continue
    s += (s && !/['’]$/.test(s) ? ' ' : '') + j.t
  }
  return s
}

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// ——— Nombres, durées, unités ———

const NOMBRES_EN_LETTRES: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
  quinze: 15, vingt: 20, 'vingt-cinq': 25, trente: 30, 'trente-cinq': 35, quarante: 40, 'quarante-cinq': 45,
  cinquante: 50, soixante: 60, cent: 100, demi: 0.5, demie: 0.5,
}
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 }

function valeur(j: Jeton | undefined): number | null {
  if (!j) return null
  if (j.type === 'nombre') {
    if (FRACTIONS[j.t] !== undefined) return FRACTIONS[j.t]
    const [a, b] = j.t.split('/')
    const v = Number.parseFloat(a.replace(',', '.'))
    return b ? v / Number.parseFloat(b) : v
  }
  return NOMBRES_EN_LETTRES[j.n] ?? null
}

/** Un nombre qui peut commencer une quantité (pas « demi » seul). */
const estNombre = (j: Jeton | undefined) => !!j && (j.type === 'nombre' || (NOMBRES_EN_LETTRES[j.n] !== undefined && j.n !== 'demi' && j.n !== 'demie'))

interface Lu {
  v: number
  /** Index du jeton qui suit. */
  i: number
}

/** « 2 », « un demi », « 1 et demi », « 2 à 3 » (on garde 2), « trois quarts », « la moitié d'un ». */
function lireQuantite(js: Jeton[], i: number): Lu | null {
  const n = (k: number) => js[k]?.n
  if ((n(i) === 'un' || n(i) === 'une') && (n(i + 1) === 'demi' || n(i + 1) === 'demie')) return { v: 0.5, i: i + 2 }
  if (n(i) === 'la' && n(i + 1) === 'moitie') {
    let k = i + 2
    if (n(k) === "d'" || n(k) === 'de') k++
    if (n(k) === 'un' || n(k) === 'une') k++
    return { v: 0.5, i: k }
  }
  let v = valeur(js[i])
  if (v === null) return null
  let k = i + 1
  if ((n(k) === 'quart' || n(k) === 'quarts') && v <= 3) return { v: v / 4, i: k + 1 }
  if (n(k) === 'et' && (n(k + 1) === 'demi' || n(k + 1) === 'demie')) {
    v += 0.5
    k += 2
  } else if ((n(k) === 'a' || n(k) === 'ou') && valeur(js[k + 1]) !== null) {
    k += 2
  }
  return { v, i: k }
}

const MINUTES = new Set(['minutes', 'minute', 'min', 'mins', 'mn'])
const HEURES = new Set(['heures', 'heure', 'h'])

/** Durée en minutes : « 15 minutes », « 1 heure et demie », « 1h30 », « une demi-heure », « un quart d'heure ». */
function lireDuree(js: Jeton[], i: number): Lu | null {
  const n = (k: number) => js[k]?.n
  if (n(i) === 'demi-heure') return { v: 30, i: i + 1 }
  if ((n(i) === 'une' || n(i) === 'un') && n(i + 1) === 'demi-heure') return { v: 30, i: i + 2 }
  if (n(i) === 'une' && n(i + 1) === 'demi' && n(i + 2) === 'heure') return { v: 30, i: i + 3 }
  if (n(i) === 'un' && n(i + 1) === 'quart' && n(i + 2) === "d'" && n(i + 3) === 'heure') return { v: 15, i: i + 4 }
  if (n(i) === 'trois' && n(i + 1) === 'quarts' && n(i + 2) === "d'" && n(i + 3) === 'heure') return { v: 45, i: i + 4 }
  const q = lireQuantite(js, i)
  if (!q) return null
  const u = n(q.i) ?? ''
  if (MINUTES.has(u)) return { v: Math.round(q.v), i: q.i + 1 }
  const hMinutes = /^h(\d{1,2})$/.exec(u)
  if (hMinutes) return { v: Math.round(q.v * 60 + Number(hMinutes[1])), i: q.i + 1 }
  if (!HEURES.has(u)) return null
  let v = q.v * 60
  let k = q.i + 1
  const suite = valeur(js[k])
  if (n(k) === 'et' && (n(k + 1) === 'demie' || n(k + 1) === 'demi')) {
    v += 30
    k += 2
  } else if (n(k) === 'et' && n(k + 1) === 'quart') {
    v += 15
    k += 2
  } else if (js[k]?.type === 'nombre' && suite !== null && suite < 60) {
    v += suite
    k += 1
    if (MINUTES.has(n(k) ?? '')) k++
  }
  return { v: Math.round(v), i: k }
}

type GenreUnite = 'masse' | 'volume' | 'cas' | 'cac' | 'pincee' | 'emballage' | 'morceau' | 'vague'

interface UniteLue {
  genre: GenreUnite
  /** Pour masse et volume : grammes ou millilitres par unité dite. */
  facteur: number
  /** Le mot dit, au singulier (« boîte », « gousse »…). */
  mot: string
  i: number
}

const UNITES_SIMPLES: Record<string, [GenreUnite, number, string]> = {
  g: ['masse', 1, 'g'], gr: ['masse', 1, 'g'], gramme: ['masse', 1, 'g'], grammes: ['masse', 1, 'g'],
  kg: ['masse', 1000, 'kg'], kilo: ['masse', 1000, 'kg'], kilos: ['masse', 1000, 'kg'], kilogramme: ['masse', 1000, 'kg'], kilogrammes: ['masse', 1000, 'kg'],
  livre: ['masse', 500, 'livre'], livres: ['masse', 500, 'livre'],
  ml: ['volume', 1, 'ml'], millilitre: ['volume', 1, 'ml'], millilitres: ['volume', 1, 'ml'],
  cl: ['volume', 10, 'cl'], centilitre: ['volume', 10, 'cl'], centilitres: ['volume', 10, 'cl'],
  dl: ['volume', 100, 'dl'], decilitre: ['volume', 100, 'dl'], decilitres: ['volume', 100, 'dl'],
  l: ['volume', 1000, 'l'], litre: ['volume', 1000, 'l'], litres: ['volume', 1000, 'l'],
  verre: ['volume', 150, 'verre'], verres: ['volume', 150, 'verre'],
  cas: ['cas', 1, 'c. à soupe'], cs: ['cas', 1, 'c. à soupe'], cac: ['cac', 1, 'c. à café'], cc: ['cac', 1, 'c. à café'],
  pincee: ['pincee', 1, 'pincée'], pincees: ['pincee', 1, 'pincée'], pointe: ['pincee', 1, 'pincée'],
}
const EMBALLAGES = ['boite', 'conserve', 'sachet', 'paquet', 'pot', 'brique', 'bocal', 'barquette', 'bouteille', 'plaquette', 'bloc', 'boule', 'rouleau', 'pack', 'flacon', 'tube', 'brick']
const MORCEAUX = ['gousse', 'tranche', 'cube', 'feuille', 'botte', 'bouquet', 'branche', 'brin', 'tige', 'tete', 'morceau', 'pave', 'piece']
const VAGUES = ['noisette', 'poignee', 'filet', 'trait', 'larme', 'soupcon']
const TAILLES = new Set(['petit', 'petite', 'petits', 'petites', 'gros', 'grosse', 'grosses', 'grand', 'grande', 'bon', 'bonne', 'bonnes', 'beau', 'belle'])

const singulier = (m: string) => (m.length > 3 && /[sx]$/.test(m) && !m.endsWith('ss') ? m.slice(0, -1) : m)
const sansFinPluriel = (mot: string) => (mot.length > 3 ? mot.replace(/[sx]$/i, '') : mot)

function lireUnite(js: Jeton[], i: number): UniteLue | null {
  const m = js[i]?.n
  if (!m) return null
  if (TAILLES.has(m)) return lireUnite(js, i + 1) // « 1 petite boîte » ; « 2 gros oignons » : pas d'unité
  // « cuillère(s) à soupe / à café », « cuillerée », « c à s », « càs »
  if (m === 'c' || /^cuill?e?re?e?s?$/.test(m)) {
    let k = i + 1
    if (js[k]?.n === 'a') k++
    const s = js[k]?.n
    if (s === 'soupe' || s === 's') return { genre: 'cas', facteur: 1, mot: 'c. à soupe', i: k + 1 }
    if (s === 'cafe' || s === 'the' || s === 'c') return { genre: 'cac', facteur: 1, mot: 'c. à café', i: k + 1 }
    return m === 'c' ? null : { genre: 'cas', facteur: 1, mot: 'c. à soupe', i: i + 1 }
  }
  const simple = UNITES_SIMPLES[m]
  if (simple) return { genre: simple[0], facteur: simple[1], mot: simple[2], i: i + 1 }
  const s = m === 'bocaux' ? 'bocal' : singulier(m)
  const mot = m === 'bocaux' ? 'bocal' : sansFinPluriel(js[i].t).toLowerCase()
  if (EMBALLAGES.includes(s)) return { genre: 'emballage', facteur: 1, mot, i: i + 1 }
  if (MORCEAUX.includes(s)) return { genre: 'morceau', facteur: 1, mot, i: i + 1 }
  if (VAGUES.includes(s)) return { genre: 'vague', facteur: 1, mot, i: i + 1 }
  return null
}

// ——— Ingrédients : retrouver le bon dans la liste ———

const MOTS_VIDES = new Set(['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'et', 'un', 'une', 'type', 'ou', 'pour', 'boite', 'bocal', 'qu'])

const motsCles = (s: string) =>
  normaliser(s)
    .replace(/'/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter((m) => m && !MOTS_VIDES.has(m))
    .map(singulier)

const memes = (a: string[], b: string[]) => a.length === b.length && a.every((m) => b.includes(m))
const inclus = (petit: string[], grand: string[]) => petit.length > 0 && petit.every((m) => grand.includes(m))

/** Noms courants qui ne se devinent pas par les mots (clé : mots-clés séparés par des espaces). */
const SYNONYMES: Record<string, string> = {
  'fromage rape': 'emmental-rape', 'gruyere rape': 'emmental-rape', gruyere: 'emmental-rape', emmental: 'emmental-rape',
  pate: 'pates-courtes', macaroni: 'pates-courtes', coquillette: 'pates-courtes', 'pate courte': 'pates-courtes',
  poulet: 'poulet-filet', 'filet poulet': 'poulet-filet', 'escalope poulet': 'poulet-filet', 'aiguillette poulet': 'poulet-filet',
  creme: 'creme-fraiche', 'creme fraiche': 'creme-fraiche', 'creme epaisse': 'creme-fraiche', 'viande hachee': 'boeuf-hache',
  'sauce tomate': 'coulis-tomate', mozza: 'mozzarella', jambon: 'jambon-blanc', saumon: 'saumon-pave',
  'huile tournesol': 'huile', 'huile colza': 'huile', 'fromage chevre': 'chevre-buche', chevre: 'chevre-buche',
  noi: 'noix', 'cerneau noi': 'noix', bouillon: 'bouillon-cube', 'cube bouillon': 'bouillon-cube', 'tablette bouillon': 'bouillon-cube', patate: 'pomme-de-terre',
}

/** Mots qui, après un nom, en font une précision (« lardons fumés », « poivron rouge », « poulet coupé en dés »). */
export const MARQUES_PRECISION =
  /^(en|bien|tres|pour|coupe|coupee|coupes|coupees|emince|eminces|emincee|emincees|hache|haches|hachee|hachees|rape|rapes|rapee|rapees|frais|fraiche|fraiches|surgele|surgeles|surgelee|surgelees|fume|fumes|fumee|fumees|mur|murs|mure|mures|cuit|cuits|cuite|cuites|facultatif|facultative|ecrase|ecrases|ecrasee|ecrasees|epluche|epluches|pele|peles|moyen|moyens|moyenne|moyennes|gros|grosse|grosses|petit|petits|petite|petites|entier|entiers|entiere|entieres|doux|demi-sel|sale|nature|bio|sec|secs|seche|seches|plat|fermier|fermiere|vierge|extra|jaune|jaunes|rouge|rouges|vert|verts|verte|vertes|blanc|blancs|blanche|blanches|noir|noirs|noire|noires|ou|a|tiede|mou|molle|ramolli|fondu|fondue)$/

interface Candidat {
  mots: string[]
  ing: Ingredient
}

function candidats(catalogue: readonly Ingredient[]): Candidat[] {
  const liste: Candidat[] = []
  for (const ing of catalogue) {
    const [base, parenthese] = ing.nom.split(' (')
    liste.push({ mots: motsCles(base), ing })
    if (ing.nomPluriel) liste.push({ mots: motsCles(ing.nomPluriel.split(' (')[0]), ing })
    // « Poisson blanc (cabillaud, lieu, merlu) » : cabillaud, lieu et merlu désignent aussi cet ingrédient.
    if (parenthese) {
      for (const alias of parenthese.replace(/[)…]/g, '').split(',')) {
        const mots = motsCles(alias)
        if (mots.length) liste.push({ mots, ing })
      }
    }
  }
  return liste
}

interface Trouve {
  ing: Ingredient
  /** Mots dits autour du nom (« fumés », « coupé en dés », « jaunes »). */
  precision?: string
}

function trouverIngredient(nom: Jeton[], cands: Candidat[], parId: ReadonlyMap<string, Ingredient>, frequence: ReadonlyMap<string, number>): Trouve | null {
  const freq = (i: Ingredient) => frequence.get(i.id) ?? 0
  const meilleur = (liste: Ingredient[]): Ingredient | undefined =>
    [...new Set(liste)].sort((a, b) => freq(b) - freq(a) || a.nom.length - b.nom.length)[0]
  const precisionApres = (k: number) => texteDe(nom.slice(k)).replace(/^(de |d'|d’|du |des )/i, '') || undefined
  const finOuPrecision = (k: number) => k === nom.length || MARQUES_PRECISION.test(nom[k].n)
  // 1. Le nom exact (ou un nom courant), suivi éventuellement d'une précision.
  for (let k = nom.length; k >= 1; k--) {
    if (!finOuPrecision(k)) continue
    const mots = motsCles(texteDe(nom.slice(0, k)))
    if (!mots.length) continue
    const syn = parId.get(SYNONYMES[mots.join(' ')] ?? '')
    const choisi = syn ?? meilleur(cands.filter((c) => memes(c.mots, mots)).map((c) => c.ing))
    if (choisi) return { ing: choisi, precision: precisionApres(k) }
  }
  // 2. Un nom plus complet qui contient tous les mots dits (« curry » → « Curry en poudre »).
  for (let k = nom.length; k >= 1; k--) {
    if (!finOuPrecision(k)) continue
    const mots = motsCles(texteDe(nom.slice(0, k)))
    if (!mots.some((m) => m.length >= 3)) continue
    const choisi = meilleur(cands.filter((c) => inclus(mots, c.mots)).map((c) => c.ing))
    if (choisi) return { ing: choisi, precision: precisionApres(k) }
  }
  // 3. Un nom connu en complément (« jaunes d'œufs » → œuf, « jus de citron » → citron, « huile de tournesol »).
  //    Pas quand il est en tête : « lait d'amande » n'est pas du lait.
  const dits = motsCles(texteDe(nom))
  let retenu: Candidat | null = null
  for (const c of cands) {
    if (!inclus(c.mots, dits) || (c.mots.includes(dits[0]) && c.mots.length < 2)) continue
    if (!retenu || c.mots.length > retenu.mots.length || (c.mots.length === retenu.mots.length && freq(c.ing) > freq(retenu.ing))) retenu = c
  }
  if (!retenu) return null
  const motsIng = new Set(motsCles(retenu.ing.nom))
  const restants = nom.filter((j) => !MOTS_VIDES.has(motsCles(j.t)[0] ?? 'de') && !motsCles(j.t).every((m) => motsIng.has(m)))
  return { ing: retenu.ing, precision: texteDe(restants) || undefined }
}

// ——— Quantité dans l'unité de l'ingrédient ———

const POIDS_COURANTS: Record<string, number> = { 'pomme-de-terre': 150, 'patate-douce': 300, champignon: 20, 'tomate-cerise': 15, tomate: 120, carotte: 100, oignon: 100 }

interface Mesure {
  quantite: number
  unite: UniteRecette
  /** Ce qui a été dit, quand on n'a pas pu le convertir (« 1 tête »). */
  dit?: string
}

const arrondi = (v: number, unite: UniteRecette) =>
  unite === 'g' || unite === 'ml' ? Math.max(1, Math.round(v)) : Math.max(0.25, Math.round(v * 4) / 4)
const formatNombre = (v: number) => String(v).replace('.', ',')

function mesurer(ing: Ingredient, q: number | null, u: UniteLue | null, contenu: number | null, poids: number | undefined): Mesure {
  const base: UniteRecette = ing.unite
  const nonConverti = (): Mesure => {
    const dit = [q !== null ? formatNombre(q) : '', u?.mot ?? ''].filter(Boolean).join(' ')
    return { quantite: 0, unite: base, ...(dit ? { dit } : {}) }
  }
  if (!u) {
    if (q === null) return ing.id === 'sel' || ing.id === 'poivre' ? { quantite: 1, unite: 'pincee' } : { quantite: 0, unite: base }
    if (base === 'piece') return { quantite: arrondi(q, 'piece'), unite: 'piece' }
    return poids ? { quantite: arrondi(q * poids, base), unite: base } : nonConverti()
  }
  const n = q ?? 1
  switch (u.genre) {
    case 'masse':
    case 'volume': {
      const v = n * u.facteur
      if (base !== 'piece') return { quantite: arrondi(v, base), unite: base }
      return poids ? { quantite: arrondi(v / poids, 'piece'), unite: 'piece' } : nonConverti()
    }
    case 'cas':
    case 'cac':
    case 'pincee':
      return base === 'piece' ? nonConverti() : { quantite: arrondi(n, u.genre), unite: u.genre }
    case 'emballage': {
      if (base === 'piece') return { quantite: arrondi(n, 'piece'), unite: 'piece' }
      const taille = contenu ?? ing.conditionnement?.quantite
      return taille ? { quantite: arrondi(n * taille, base), unite: base } : nonConverti()
    }
    case 'morceau': {
      const mot = singulier(normaliser(u.mot))
      const piece = ing.libellePiece ? singulier(normaliser(ing.libellePiece)) : null
      if (base === 'piece' && (!piece || piece === mot || (piece === 'botte' && mot === 'bouquet'))) return { quantite: arrondi(n, 'piece'), unite: 'piece' }
      const cond = ing.conditionnement
      if (base !== 'piece' && cond && singulier(normaliser(cond.libelle.split(' ')[0])) === mot) return { quantite: arrondi(n * cond.quantite, base), unite: base }
      return nonConverti()
    }
    case 'vague': {
      const mot = normaliser(u.mot)
      if (mot === 'noisette' && base === 'g') return { quantite: 5 * n, unite: 'g', dit: `${formatNombre(n)} noisette` }
      if (mot === 'filet' && base !== 'piece') return { quantite: 1, unite: 'cas', dit: 'un filet' }
      return nonConverti()
    }
  }
}

function nouvelIngredient(nom: Jeton[], q: number | null, u: UniteLue | null, contenu: number | null, ctx: ContexteDictee, ids: string[]): Ingredient {
  let texte = texteDe(nom)
  if (q !== null && q > 1 && !u && nom.length === 1) texte = sansFinPluriel(texte)
  texte = majuscule(texte)
  const rayon = devinerRayon(texte, ctx.catalogue)
  let unite: UniteBase
  let libellePiece: string | undefined
  if (u?.genre === 'volume') unite = 'ml'
  else if (u?.genre === 'masse' || u?.genre === 'cas' || u?.genre === 'cac' || u?.genre === 'pincee' || (u?.genre === 'emballage' && contenu !== null)) unite = 'g'
  else if (u?.genre === 'emballage' || u?.genre === 'morceau') {
    unite = 'piece'
    if (!['piece', 'morceau'].includes(normaliser(u.mot))) libellePiece = u.mot
  } else if (q !== null) unite = 'piece'
  else unite = rayon === 'fruits-legumes' ? 'piece' : 'g'
  return { id: idUnique(texte, ids), nom: texte, rayon, unite, ...(libellePiece ? { libellePiece } : {}) }
}

// ——— Découpage des parties ———

const PERSONNES = new Set(['personnes', 'personne', 'parts', 'part', 'portions', 'portion', 'couverts', 'convives', 'gourmands'])
const DEBUT_ETAPES = new Set(['etapes', 'etape', 'instructions', 'instruction', 'realisation', 'deroulement', 'methode'])
/** Verbes qui ouvrent une étape (infinitif ou « vous ») : pas les formes en -é, confondues avec « haché », « émincé »… */
export const VERBES =
  /^(faire|faites|mettre|mettez|ajouter|ajoutez|couper|coupez|eplucher|epluchez|emincer|emincez|verser|versez|melanger|melangez|cuire|prechauffer|prechauffez|laver|lavez|hacher|hachez|servir|servez|porter|portez|laisser|laissez|plonger|plongez|egoutter|egouttez|battre|battez|etaler|etalez|disposer|disposez|enfourner|enfournez|chauffer|chauffez|incorporer|incorporez|fouetter|fouettez|deposer|deposez|garnir|garnissez|commencer|commencez|on|saisir|saisissez|saupoudrer|saupoudrez|arroser|arrosez|beurrer|beurrez|reserver|reservez|rincer|rincez|peler|pelez|tailler|taillez|reduire|reduisez)$/
const DEBUT_ARTICLE = new Set(['du', 'des', 'quelques'])

/** Peut-on commencer un nouvel ingrédient ici (liste dictée sans ponctuation) ? */
function debutIngredient(js: Jeton[], i: number): boolean {
  const j = js[i]
  const avant = js[i - 1]?.n
  if (!j) return false
  if (avant === 'de' || avant === "d'" || avant === 'a' || avant === 'ou' || avant === 'environ' || avant === 'la' || avant === 'et') return false
  if (estNombre(j)) return valeur(js[i - 1]) === null
  if (j.n === 'un' && js[i + 1]?.n === 'peu') return true
  if (DEBUT_ARTICLE.has(j.n)) return true
  // « le jus d'un citron », « la moitié d'un oignon »
  if ((j.n === 'le' || j.n === 'les') && ['jus', 'zeste', 'zestes'].includes(js[i + 1]?.n ?? '')) return true
  if (j.n === 'la' && js[i + 1]?.n === 'moitie') return true
  return j.n === 'de' && (js[i + 1]?.n === 'la' || js[i + 1]?.n === "l'")
}

/** Ingrédients d'une liste : on coupe aux virgules, retours à la ligne, « et », et devant chaque nouvelle quantité. */
function couperIngredients(js: Jeton[]): Jeton[][] {
  const morceaux: Jeton[][] = []
  let courant: Jeton[] = []
  const pousser = () => {
    if (courant.length) morceaux.push(courant)
    courant = []
  }
  js.forEach((j, i) => {
    if (estSep(j)) return pousser()
    if ((j.n === 'et' || j.n === 'avec' || j.n === 'plus') && courant.length) return pousser()
    if (courant.length && debutIngredient(js, i)) pousser()
    courant.push(j)
  })
  pousser()
  return morceaux
}

function couperEtapes(texte: string): string[] {
  const t = texte.trim()
  const parties = /[.!?;\n]/.test(t)
    ? t.split(/(?:[.!?;]+(?=\s|$)|\n|\s(?=(?:é|e)tape\s*\d))+/i)
    : t.split(/\s+(?:ensuite|et puis|puis|et enfin|enfin|et pour finir|pour finir|une fois que c'est fait|après ça|apres ca)\s+/i)
  return parties
    .map((p) =>
      p
        .trim()
        .replace(/^(?:(?:\d+\s*[.)/-]?|(?:é|e)tape\s*\d*\s*:?|(?:tout )?d['’]abord,?|pour commencer,?|ensuite,?|puis,?|enfin,?|pour finir,?|alors,?)\s*)+/i, '')
        .replace(/[\s,:]+$/, ''),
    )
    .filter((p) => (p.match(/[a-zà-ÿ]/gi)?.length ?? 0) >= 3)
    .map((p) => majuscule(p) + (/[.!?]$/.test(p) ? '' : '.'))
}

const EMOJIS_TITRE: [RegExp, string][] = [
  [/soupe|veloute|potage|bouillon|\bpho\b|minestrone/, '🍲'],
  [/salade|taboule|bowl/, '🥗'],
  [/pizza|pinsa/, '🍕'],
  [/tarte|quiche|tourte/, '🥧'],
  [/burger/, '🍔'],
  [/curry|dahl|\bdal\b|tikka|tajine|couscous/, '🍛'],
  [/gratin|lasagne|hachis|parmentier|cassoulet|ragout|mijote|blanquette|bourguignon/, '🥘'],
  [/pates|spaghetti|tagliatelle|penne|carbonara|bolognaise|macaroni|raviol/, '🍝'],
  [/nouille|ramen|udon|wok/, '🍜'],
  [/\briz\b|risotto|paella/, '🍚'],
  [/omelette|oeuf|frittata/, '🍳'],
  [/taco|fajita|burrito|quesadilla|wrap/, '🌮'],
  [/\bnems?\b|gyoza|dumpling/, '🥟'],
  [/falafel/, '🧆'],
  [/poulet|dinde|canard|volaille/, '🍗'],
  [/boeuf|steak|porc|agneau|veau|saucisse|\broti\b/, '🥩'],
  [/poisson|saumon|cabillaud|thon|truite|colin|\blieu\b/, '🐟'],
  [/crevette|moule|calamar|fruits de mer/, '🦐'],
  [/legume|brocoli|courgette|ratatouille/, '🥦'],
]

const RE_DEBUT_TITRE = /^(?:(?:alors|bon|donc|voilà|voila|voici|ok|euh|c'est|c’est|ma|notre)\s+)*(?:(?:la|une)\s+)?(?:recette\s+(?:de la |de l['’]|du |des |de |d['’])?)?/i

// ——— Lecture complète ———

export function lireRecetteDictee(texteDicte: string, ctx: ContexteDictee): RecetteDictee {
  const texte = preparerTexte(texteDicte)
  const js = decouper(texte)
  const res: RecetteDictee = { lignes: [], etapes: [] }
  if (!js.length) return res
  const n = (k: number) => js[k]?.n ?? ''
  const pris = new Set<number>()
  const prendre = (a: number, b: number) => {
    for (let k = Math.max(0, a); k < b; k++) pris.add(k)
  }
  const sauterEnTete = (k: number) => {
    while (js[k] && (n(k) === ':' || n(k) === '-' || n(k) === '\n' || n(k) === '.')) k++
    return k
  }
  const apresMotTemps = (k: number) => {
    let a = k + 1
    while (n(a) === ':' || n(a) === 'de' || n(a) === 'environ' || n(a) === 'en' || n(a) === '-') a++
    return a
  }

  // 1. En-têtes « ingrédients » (ou « il faut ») et « étapes » (ou « préparation » sans durée derrière).
  let iIng = -1
  let debutIng = -1
  for (let k = 0; k < js.length; k++) {
    if (n(k) === 'ingredients' || n(k) === 'ingredient') {
      iIng = k
      debutIng = sauterEnTete(k + 1)
      break
    }
    if (n(k) === 'il' && (n(k + 1) === 'faut' || (n(k + 1) === 'vous' && n(k + 2) === 'faut'))) {
      iIng = k
      debutIng = sauterEnTete(k + (n(k + 1) === 'faut' ? 2 : 3))
      break
    }
  }
  let iEtapes = -1
  let debutEtapes = -1
  for (let k = Math.max(0, iIng + 1); k < js.length; k++) {
    const estTemps = lireDuree(js, apresMotTemps(k)) !== null || n(k - 1) === 'de'
    if (DEBUT_ETAPES.has(n(k)) || (n(k) === 'preparation' && !estTemps) || (n(k) === 'comment' && n(k + 1) === 'faire')) {
      iEtapes = k
      debutEtapes = sauterEnTete(n(k) === 'comment' ? k + 2 : n(k) === 'etape' && js[k + 1]?.type === 'nombre' ? k : k + 1)
      break
    }
    // Recette collée : « 1. Émincer… » en début de ligne, après la liste d'ingrédients.
    if (iIng >= 0 && js[k].type === 'nombre' && (k === 0 || n(k - 1) === '\n') && (n(k + 1) === '.' || js[k + 1]?.t === ')')) {
      iEtapes = k
      debutEtapes = k
      break
    }
  }
  // Sans en-tête : les étapes commencent au premier verbe d'action qui suit une quantité.
  if (iEtapes < 0) {
    const premiereQuantite = js.findIndex((j, k) => k > iIng && estNombre(j))
    if (premiereQuantite >= 0) {
      for (let k = premiereQuantite + 1; k < js.length; k++) {
        if (VERBES.test(n(k)) && n(k - 1) !== 'a' && n(k - 1) !== 'pour') {
          iEtapes = k
          debutEtapes = k
          break
        }
      }
    }
  }
  const finMeta = iEtapes >= 0 ? iEtapes : js.length

  // 2. Personnes et temps (avant les étapes).
  for (let k = 0; k < finMeta; k++) {
    if (pris.has(k)) continue
    if (PERSONNES.has(n(k)) && valeur(js[k - 1]) !== null && res.portions === undefined) {
      const v = valeur(js[k - 1])!
      if (v >= 1 && v <= 20) {
        res.portions = Math.round(v)
        prendre(n(k - 2) === 'pour' ? k - 2 : k - 1, k + 1)
      }
      continue
    }
    if (n(k) === 'preparation' || n(k) === 'cuisson') {
      const d = lireDuree(js, apresMotTemps(k))
      if (!d) continue
      if (n(k) === 'preparation') res.preparation ??= d.v
      else res.cuisson ??= d.v
      prendre(n(k - 1) === 'de' && n(k - 2) === 'temps' ? k - 2 : k, d.i)
      continue
    }
    const d = estNombre(js[k]) || n(k) === 'demi-heure' ? lireDuree(js, k) : null
    if (!d) continue
    const apres = n(d.i) === 'de' ? n(d.i + 1) : ''
    if (apres === 'preparation' || apres === 'cuisson') {
      if (apres === 'preparation') res.preparation ??= d.v
      else res.cuisson ??= d.v
      prendre(k, d.i + 2)
    } else if ((n(k - 1) === 'en' || n(k - 1) === 'total') && (iIng < 0 || k < iIng)) {
      if (res.preparation === undefined && res.cuisson === undefined) res.preparation = d.v
      prendre(n(k - 2) === 'pret' || n(k - 2) === 'temps' ? k - 2 : k - 1, d.i)
    }
  }

  // 3. Nom du plat : jusqu'à la première fin de phrase, mention de temps ou de personnes, ou quantité.
  let finTitre = iIng >= 0 ? iIng : finMeta
  for (let k = 0; k < finTitre; k++) {
    if (pris.has(k) || (js[k].type === 'ponct' && FIN_PHRASE.has(n(k)))) {
      finTitre = k
      break
    }
  }
  if (iIng < 0) {
    for (let k = 1; k < finMeta; k++) {
      if (pris.has(k) || js[k].type === 'ponct') continue
      const article = k >= finTitre && (DEBUT_ARTICLE.has(n(k)) || (n(k) === 'un' && n(k + 1) === 'peu'))
      if ((estNombre(js[k]) || article) && debutIngredient(js, k)) {
        debutIng = k
        break
      }
    }
    if (debutIng >= 0 && debutIng < finTitre) finTitre = debutIng
  }
  const titre = texteDe(js.slice(0, finTitre).filter((_, k) => !pris.has(k)))
    .replace(RE_DEBUT_TITRE, '')
    .replace(/\s+(pour|avec|et)$/i, '')
    .trim()
  if (titre) {
    res.titre = majuscule(titre)
    const t = normaliser(titre)
    res.emoji = EMOJIS_TITRE.find(([re]) => re.test(t))?.[1]
  }

  // 4. Ingrédients.
  if (debutIng >= 0 && debutIng < finMeta) {
    const zone = js.slice(debutIng, finMeta).filter((_, k) => !pris.has(debutIng + k))
    const cands = candidats(ctx.catalogue)
    const parId = new Map(ctx.catalogue.map((i) => [i.id, i]))
    const frequence = ctx.frequence ?? new Map<string, number>()
    const crees: Ingredient[] = []
    for (const morceau of couperIngredients(zone)) {
      const ligne = lireIngredient(morceau, { cands, parId, frequence, ctx, crees })
      if (!ligne) continue
      const deja = res.lignes.find((l) => l.ingredient.id === ligne.ingredient.id)
      if (deja) {
        if (deja.unite === ligne.unite) deja.quantite = Math.round((deja.quantite + ligne.quantite) * 100) / 100
        continue
      }
      res.lignes.push(ligne)
    }
  }

  // 5. Étapes.
  if (iEtapes >= 0 && js[debutEtapes]) res.etapes = couperEtapes(texte.slice(js[debutEtapes].debut))
  return res
}

interface Outils {
  cands: Candidat[]
  parId: ReadonlyMap<string, Ingredient>
  frequence: ReadonlyMap<string, number>
  ctx: ContexteDictee
  crees: Ingredient[]
}

function lireIngredient(source: Jeton[], o: Outils): LigneDictee | null {
  const morceau = [...source]
  let i = 0
  const n = (k: number) => morceau[k]?.n ?? ''
  const sauterArticles = () => {
    while (['de', "d'", 'du', 'des', 'la', 'le', 'les', "l'"].includes(n(i))) i++
  }
  while (n(i) === 'et' || n(i) === 'avec' || n(i) === 'puis' || n(i) === 'plus') i++
  let q: number | null = null
  let vague: string | undefined
  const debutVague = i
  if (n(i) === 'un' && n(i + 1) === 'peu') {
    vague = 'un peu'
    i += 2
  } else if (n(i) === 'quelques') {
    vague = 'quelques'
    i++
  } else {
    const lu = lireQuantite(morceau, i)
    if (lu) {
      q = lu.v
      i = lu.i
    }
  }
  // « un demi-citron »
  if (n(i).startsWith('demi-') && n(i).length > 5) {
    q = (q ?? 1) * 0.5
    const t = morceau[i].t.slice(5)
    morceau[i] = { ...morceau[i], t, n: normaliser(t) }
  }
  let u: UniteLue | null = null
  let contenu: number | null = null
  if (q !== null || vague === 'quelques') {
    u = lireUnite(morceau, i)
    if (u) i = u.i
    if (vague === 'quelques' && u) vague = texteDe(morceau.slice(debutVague, i))
  }
  // « 1 boîte de 400 g de tomates »
  if (u?.genre === 'emballage' && (n(i) === 'de' || n(i) === "d'")) {
    const taille = lireQuantite(morceau, i + 1)
    const unite = taille ? lireUnite(morceau, taille.i) : null
    if (taille && unite && (unite.genre === 'masse' || unite.genre === 'volume')) {
      contenu = taille.v * unite.facteur
      i = unite.i
    }
  }
  sauterArticles()
  // « le jus d'un citron », « le zeste de 2 citrons »
  let precisionAvant: string | undefined
  if ((n(i) === 'jus' || n(i) === 'zeste' || n(i) === 'zestes') && (n(i + 1) === 'de' || n(i + 1) === "d'")) {
    precisionAvant = n(i) === 'jus' ? 'le jus' : 'le zeste'
    const lu = lireQuantite(morceau, i + 2)
    if (lu) {
      q = lu.v
      i = lu.i
    } else i += 2
    sauterArticles()
  }
  const nom = morceau.slice(i)
  const motsNom = motsCles(texteDe(nom))
  if (!motsNom.length || (motsNom[0] === 'eau' && motsNom.length <= 2)) return null // l'eau ne s'achète pas

  let trouve = trouverIngredient(nom, o.cands, o.parId, o.frequence)
  if (!trouve) {
    const deja = o.crees.find((c) => memes(motsCles(c.nom), motsNom) || memes(motsCles(c.nom), motsNom.map(singulier)))
    if (deja) trouve = { ing: deja }
  }
  let ing: Ingredient
  if (trouve) ing = trouve.ing
  else {
    ing = nouvelIngredient(nom, q, u, contenu, o.ctx, [...o.ctx.catalogue.map((x) => x.id), ...o.crees.map((x) => x.id)])
    o.crees.push(ing)
  }
  const m = mesurer(ing, q, u, contenu, o.ctx.poidsPiece?.(ing.id) ?? POIDS_COURANTS[ing.id])
  // « quelques feuilles » contient déjà l'unité dite.
  const precisions = [precisionAvant, vague && u ? undefined : m.dit, vague, trouve?.precision].filter((p): p is string => !!p)
  return {
    ingredient: ing,
    nouveau: o.crees.includes(ing),
    quantite: m.quantite,
    unite: m.unite,
    ...(precisions.length ? { precision: precisions.join(', ') } : {}),
  }
}
