import { MARQUES_PRECISION, normaliser, VERBES } from './dictee'

// Remise en ordre d'une recette lue sur une photo : nom, personnes et temps, « Ingrédients », « Préparation ».
// Sur une page de livre, les colonnes, les retours à la ligne et l'ordre des blocs ne suivent pas la recette :
// on produit ici le même texte qu'une recette collée depuis un site, que lit ensuite dictee.ts.

/** Une ligne lue sur la photo, dans l'ordre de lecture de la page. */
export interface LigneLue {
  texte: string
  /** De 0 à 100. */
  confiance: number
  /** Hauteur des caractères en pixels : le nom du plat est écrit plus gros que le reste. */
  hauteur: number
  /** Change à chaque nouveau paragraphe de la page. */
  paragraphe: number
}

const CONFIANCE_MIN = 45
const DUREE = String.raw`(?:\d+\s*h(?:eures?)?(?:\s*\d{1,2}(?:\s*(?:minutes?|min|mn))?)?|\d+(?:[.,]\d+)?\s*(?:minutes?|mins?|mn))\b\.?`
const RE_DUREE = new RegExp(DUREE, 'gi')
const LIBELLE_TEMPS = String.raw`(?:temps |duree )?(?:de |d')?(?:preparation|cuisson|repos|attente|marinade|refrigeration|congelation|total)`
const RE_TEMPS = new RegExp(String.raw`${LIBELLE_TEMPS}\s*:?\s*${DUREE}|${DUREE}\s*(?:de |d')(?:preparation|cuisson|repos|attente|marinade)`, 'gi')
const RE_PERSONNES = /(?:pour\s+)?\d{1,2}(?:\s*(?:a|-|ou)\s*\d{1,2})?\s*(?:personnes?|parts?|portions?|couverts?|convives?|gourmands?)\b/gi

const RE_TITRE_INGREDIENTS = /^(?:les |liste des )?ingredients?\b|^il (?:vous )?faut\b/
const RE_TITRE_ETAPES =
  /^(?:la |les )?(?:preparation|etapes?|instructions?|realisation|recette|methode|deroulement|progression|confection|marche a suivre)(?: de la recette)?$/

/** Début de quantité : chiffre, fraction ou nombre en lettres. */
const RE_QUANTITE = /^(?:\d|[½¼¾]|(?:une?|deux|trois|quatre|cinq|six|huit|dix|quelques|demi)\s)/i
const RE_NUMERO = /^\d{1,2}\s*[.)/–-]?\s*(?=[A-ZÀ-ÝŒ])/
/** Débuts d'étape absents de VERBES : « vous » (préparez), « tu » (verse), autres infinitifs, compléments. */
const RE_AUTRE_DEBUT_ETAPE = new RegExp(
  '^(?:[a-z]{3,}ez|' +
    'fais|mets|coupe|ajoute|verse|laisse|melange|prechauffe|epluche|emince|' +
    'preparer|nettoyer|repartir|parsemer|alterner|monter|mixer|realiser|former|placer|poser|retirer|sortir|remplir|farcir|piquer|remuer|tamiser|petrir|delayer|casser|separer|assaisonner|saler|dorer|blanchir|napper|raper|presser|allumer|' +
    "dans (?:un|une|le|la|votre)|pendant ce temps|une fois|apres \\d|a l'aide|au moment de)\\b",
)
/** Fin de ligne ou début de ligne qui montrent que l'ingrédient continue. */
const RE_A_SUIVRE = /(?:[,(]|\s(?:de|d['’]|du|des|à|au|aux|en|et|ou|la|le|les))$/i
const RE_SUITE = /^(?:(?:de|du|des|et|finement|liquide|semi-\p{L}+|épais\p{L}*|concass\p{L}*|cisel\p{L}*)(?!\p{L})|d['’]|\()/u
/** Séparateurs d'une liste en continu ; les puces sont souvent lues « - », « + » ou « * ». */
const RE_SEPARATEUR = /\s+[•·●▪*+°«»–—-]\s+|\s*[•·●▪]\s*/g

const estTout = (s: string) => /\p{L}{3}/u.test(s) && s === s.toUpperCase()
const phrase = (s: string) => (estTout(s) ? s.charAt(0) + s.slice(1).toLowerCase() : s)
const sansPonct = (s: string) => normaliser(s).replace(/[^a-z0-9']+/g, ' ').trim()

/** Erreurs habituelles de lecture : puces, « g » lu 9, « cl » lu cI, « ½ » lu %. */
function corriger(texte: string): { texte: string; puce: boolean } {
  let t = texte.replace(/\s+/g, ' ').replace(/[\s#|_~]+$/, '').trim()
  const puce = /^(?:[•·●▪■□◦*°»›><~+¢©®«|–—-]+\s*|[eo]\s+(?=\d))/.exec(t)
  if (puce) t = t.slice(puce[0].length)
  t = t
    .replace(/^(?:%a?|[VY][az2»])(?=\s)/, '½')
    // « ½ citron » lu « 4 citron » : le mot au singulier trahit l'erreur.
    .replace(/^4(?=\s(?:citron|oignon|orange|poivron|concombre|chou|avocat|melon|mangue|aubergine|courgette|baguette|botte|bouquet|cube|gousse|sachet|verre|litre|pot|pomme)(?:\s|$))/i, '½')
    .replace(/(\d)\s?[cC][I1|]\b/g, '$1 cl')
    .replace(/(\d)\s?m[I1|]\b/g, '$1 ml')
    .replace(/(\d)\s?[I|](?=\s(?:de\s|d['’]))/g, '$1 l')
    // Une quantité en grammes n'est jamais suivie de « de » sans unité : « 200 9 de farine », « 2009 de farine ».
    .replace(/(^|\s)(\d{1,4}?)\s?9(?=\s(?:de\s|d['’]))/g, '$1$2 g')
    .replace(/(\d)\s*pers\b\.?/gi, '$1 personnes')
    .replace(/\bprép\.?(?=\s*:?\s*\d)/gi, 'Préparation')
    // « 1 c. à s. » lu « 1C.às. »
    .replace(/([\d½¼¾])\s?c\.?\s?[àa]\.?\s?(s|c)\b\.?/gi, (_, q: string, c: string) => `${q} c. à ${c.toLowerCase() === 's' ? 'soupe' : 'café'}`)
    .replace(/\bth\.\s*(?=\d)/gi, 'th ')
  return { texte: t.trim(), puce: !!puce }
}

interface Ligne extends LigneLue {
  puce: boolean
  /** Sans accents ni ponctuation, en minuscules. */
  n: string
}

/** Temps et nombre de personnes seuls sur leur ligne, où qu'ils soient dans la page. */
function lirePratique(l: Ligne): string[] | null {
  const n = normaliser(l.texte)
  const trouves = [...n.matchAll(RE_TEMPS), ...n.matchAll(RE_PERSONNES)].map((m) => {
    const t = m[0].trim().replace('preparation', 'préparation').replace('refrigeration', 'réfrigération').replace('congelation', 'congélation')
    return t.charAt(0).toUpperCase() + t.slice(1)
  })
  if (!trouves.length) return null
  const reste = n
    .replace(RE_TEMPS, ' ')
    .replace(RE_PERSONNES, ' ')
    .replace(RE_TITRE_INGREDIENTS, ' ')
    .replace(/\b(?:pour|temps|difficulte|cout|facile|moyen|difficile|economique|bon marche|raisonnable)\b/g, ' ')
  return (reste.match(/[a-z]/g)?.length ?? 0) < 4 ? trouves : null
}

const NOMS_TEMPS: Record<string, string> = { preparation: 'Préparation', cuisson: 'Cuisson', repos: 'Repos', attente: 'Attente', marinade: 'Marinade', total: 'Total' }

/** « Préparation » « Cuisson » d'un côté, « 20 min » « 45 min » de l'autre (lignes suivantes) : on les associe. */
function associerTemps(lignes: Ligne[]): Ligne[] {
  const res: Ligne[] = []
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i]
    const libelles = l.n.replace(/\b(?:temps|de)\b/g, ' ').trim().split(/\s+/)
    const durees = lignes[i + 1]?.texte.match(RE_DUREE)
    const seules = durees && !/\p{L}/u.test(lignes[i + 1].texte.replace(RE_DUREE, ''))
    if (seules && libelles.length === durees.length && libelles.every((m) => NOMS_TEMPS[m])) {
      const texte = libelles.map((m, k) => `${NOMS_TEMPS[m]} ${durees[k]}`).join(', ')
      res.push({ ...l, texte, n: sansPonct(texte) })
      i++
    } else res.push(l)
  }
  return res
}

/** « Pour la pâte », « Pour la sauce : » dans la liste d'ingrédients. */
const estSousTitre = (l: Ligne) => /^pour (?:la |le |les |l'|un |une )/.test(l.n) && l.n.length < 40 && !/\d/.test(l.n)
const premierMot = (l: Ligne) => l.n.replace(/^\d+\s+/, '').split(' ')[0]
const ressembleEtape = (l: Ligne) =>
  VERBES.test(premierMot(l)) || RE_AUTRE_DEBUT_ETAPE.test(l.n.replace(/^\d+\s+/, '')) || /^\d{1,2}\s*[.)]\s*\p{Lu}/u.test(l.texte)
/** « 1 pâte brisée • 4 poireaux • 3 œufs » : plusieurs ingrédients sur la ligne. */
const aLaSuite = (l: Ligne) => (l.texte.match(RE_SEPARATEUR)?.length ?? 0) >= 2
const ressembleIngredient = (l: Ligne) => RE_QUANTITE.test(l.texte) && (l.texte.length <= 70 || aLaSuite(l)) && !/[.!?]$/.test(l.texte) && !ressembleEtape(l) && !lirePratique(l)

/** Nom du plat : les lignes nettement plus grosses que le texte courant. */
function trouverTitre(lignes: Ligne[]): Ligne[] {
  const possibles = lignes.filter((l) => !RE_TITRE_INGREDIENTS.test(l.n) && !RE_TITRE_ETAPES.test(l.n) && !lirePratique(l) && !/^\d/.test(l.texte) && /[a-z]{3}/.test(l.n))
  if (possibles.length < 2) return []
  // Médiane au caractère : quelques lignes courtes et grosses ne la déplacent pas.
  const tailles = lignes.flatMap((l) => Array.from({ length: l.texte.length }, () => l.hauteur)).sort((a, b) => a - b)
  const courante = tailles[Math.floor(tailles.length / 2)]
  const max = Math.max(...possibles.map((l) => l.hauteur))
  if (max < courante * 1.35) return []
  const debut = possibles.findIndex((l) => l.hauteur === max)
  const semblable = (l: Ligne | undefined) => !!l && l.hauteur > max * 0.75
  let a = debut
  let b = debut
  while (semblable(possibles[a - 1])) a--
  while (semblable(possibles[b + 1])) b++
  const titre = possibles.slice(a, b + 1)
  return titre.map((l) => l.texte).join(' ').length <= 90 ? titre : [possibles[debut]]
}

/** Un ingrédient par ligne : on recolle les lignes coupées, on sépare les listes en continu (« … • … »). */
function mettreIngredients(lignes: Ligne[]): string[] {
  if (lignes.some(aLaSuite)) {
    return lignes
      .map((l) => (l.puce ? '• ' : '') + l.texte)
      .join(' ')
      .split(RE_SEPARATEUR)
      .filter(Boolean)
  }
  const suite = (l: Ligne) => /^\p{Ll}/u.test(l.texte) && (RE_SUITE.test(l.texte) || MARQUES_PRECISION.test(l.n.split(' ')[0]))
  const res: string[] = []
  for (const l of lignes) {
    const avant = res.at(-1)
    if (avant && !l.puce && !RE_QUANTITE.test(l.texte) && (suite(l) || RE_A_SUIVRE.test(avant))) res[res.length - 1] = `${avant} ${l.texte}`
    else res.push(l.texte)
  }
  return res
}

/** Étapes en paragraphes : on recolle les lignes et les mots coupés en fin de ligne. */
function mettreEtapes(lignes: Ligne[]): string[] {
  const res: string[] = []
  let paragraphe = -1
  for (const l of lignes) {
    const avant = res.at(-1)
    const nouvelle = !avant || l.puce || RE_NUMERO.test(l.texte) || (l.paragraphe !== paragraphe && (/[.!?:]$/.test(avant) || /^\p{Lu}/u.test(l.texte)))
    paragraphe = l.paragraphe
    if (nouvelle) res.push(l.texte)
    else if (/\p{Ll}-$/u.test(avant) && /^\p{Ll}/u.test(l.texte)) {
      // « incorpo-|rez » se recolle, « émincez-|les » garde son trait d'union.
      res[res.length - 1] = (/ez-$/.test(avant) && /^(?:l[ae]s?|leur|y|en)\b/.test(l.texte) ? avant : avant.slice(0, -1)) + l.texte
    }
    else res[res.length - 1] = `${avant} ${l.texte}`
  }
  // Point d'abréviation (« 10 min. environ ») : pas une fin d'étape. « c. à soupe » est compris tel quel.
  return res.map((p) => p.replace(/\s*(?<!\bc)\.(?=\s+[a-zà-ÿ(])/g, ''))
}

/** Texte prêt à relire puis à passer à lireRecetteDictee. Vide si rien de lisible. */
export function texteDeLaPage(lues: readonly LigneLue[]): string {
  const lignes = associerTemps(
    lues
      .filter((l) => l.confiance >= CONFIANCE_MIN)
      .map((l) => {
        const c = corriger(l.texte)
        return { ...l, ...c, n: sansPonct(c.texte) }
      })
      // Numéros de page, traits et taches.
      .filter((l) => (l.n.match(/[a-z]/g)?.length ?? 0) >= 2),
  )
  const titre = trouverTitre(lignes)
  const corps = lignes.filter((l) => !titre.includes(l))
  const debutListe = corps.findIndex((l) => RE_TITRE_INGREDIENTS.test(l.n))
  const avecTitreIngredients = debutListe >= 0
  const avecTitreEtapes = corps.some((l) => RE_TITRE_ETAPES.test(l.n))
  /** Sans titre « Ingrédients » : la liste commence à deux lignes de suite qui ont l'air d'ingrédients. */
  const commenceListe = (i: number) => ressembleIngredient(corps[i]) && (aLaSuite(corps[i]) || (!!corps[i + 1] && ressembleIngredient(corps[i + 1])))
  const liste = avecTitreIngredients ? debutListe : corps.findIndex((_, i) => commenceListe(i))
  /** Étapes écrites avant la liste (ingrédients dans un encadré à droite), ou page sans ingrédients. */
  const etapesAvant = !avecTitreEtapes && (liste < 0 || !corps.some((l, i) => i > liste && ressembleEtape(l)))

  const tete: string[] = []
  const ingredients: Ligne[] = []
  const etapes: Ligne[] = []
  let partie: 'tete' | 'ingredients' | 'etapes' = 'tete'
  corps.forEach((l, i) => {
    const pratique = lirePratique(l)
    if (pratique) tete.push(...pratique)
    if (RE_TITRE_INGREDIENTS.test(l.n) && l.n.length < 60) partie = 'ingredients'
    else if (RE_TITRE_ETAPES.test(l.n)) partie = 'etapes'
    else if (!pratique) {
      if (!avecTitreIngredients && i === liste) partie = 'ingredients'
      else if (partie === 'ingredients' && ressembleEtape(l)) partie = 'etapes'
      else if (partie === 'tete' && etapesAvant && ressembleEtape(l)) partie = 'etapes'
      if (partie !== 'etapes' && estSousTitre(l)) return
      if (partie === 'tete') tete.push(l.texte)
      else (partie === 'ingredients' ? ingredients : etapes).push(l)
    }
  })

  return assembler({
    tete: [...(titre.length ? [phrase(titre.map((l) => l.texte).join(' '))] : []), ...tete],
    ingredients: mettreIngredients(ingredients),
    etapes: mettreEtapes(etapes),
  })
}

interface Parties {
  tete: string[]
  ingredients: string[]
  etapes: string[]
}

const assembler = (p: Parties) =>
  [p.tete.join('\n'), p.ingredients.length ? `Ingrédients\n${p.ingredients.join('\n')}` : '', p.etapes.length ? `Préparation\n${p.etapes.join('\n')}` : '']
    .filter(Boolean)
    .join('\n\n')

function separer(texte: string): Parties {
  const p: Parties = { tete: [], ingredients: [], etapes: [] }
  let partie: keyof Parties = 'tete'
  for (const ligne of texte.split('\n').map((l) => l.trim())) {
    if (!ligne) continue
    if (sansPonct(ligne) === 'ingredients') partie = 'ingredients'
    else if (sansPonct(ligne) === 'preparation') partie = 'etapes'
    else p[partie].push(ligne)
  }
  return p
}

/** Ajoute une page à la suite (recette sur deux pages) : ingrédients avec ingrédients, étapes avec étapes. */
export function ajouterPage(avant: string, page: string): string {
  if (!avant.trim()) return page
  if (!page) return avant
  const a = separer(avant)
  const b = separer(page)
  return assembler({ tete: [...a.tete, ...b.tete], ingredients: [...a.ingredients, ...b.ingredients], etapes: [...a.etapes, ...b.etapes] })
}
