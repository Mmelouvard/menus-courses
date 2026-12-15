// Fusion à trois voies de deux versions des données (celle du téléphone et celle du serveur),
// à partir de la dernière version qu'ils avaient en commun (la « base »).
//
// Principe : ce qu'un seul des deux côtés a changé est gardé tel quel. Quand les deux ont changé
// la même chose :
// - objets : on fusionne clé par clé (une semaine ajoutée de chaque côté → les deux restent) ;
// - listes de valeurs simples (articles cochés, aliments exclus…) : on cumule les ajouts et les
//   retraits des deux côtés (l'un coche les carottes, l'autre les poireaux → les deux sont cochés) ;
// - listes d'objets identifiés (articles ajoutés à la main, repas, recettes perso) : fusion élément
//   par élément ;
// - valeurs simples (un réglage changé des deux côtés) : le côté prioritaire l'emporte.
// Une modification l'emporte sur une suppression.

export type Priorite = 'local' | 'distant'

const ABSENT = Symbol('absent')
type Valeur = unknown

/** Champs qui identifient un élément d'une liste d'objets, par ordre de préférence. */
const IDENTIFIANTS = ['id', 'libelle', 'recetteId'] as const

const estObjet = (v: Valeur): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Égalité profonde au sens JSON (une propriété `undefined` équivaut à une propriété absente). */
export function egal(a: Valeur, b: Valeur): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => egal(x, b[i]))
  }
  if (estObjet(a) && estObjet(b)) {
    const cles = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const k of cles) if (!egal(a[k], b[k])) return false
    return true
  }
  return false
}

const lire = (o: Valeur, k: string): Valeur => (estObjet(o) && o[k] !== undefined ? o[k] : ABSENT)

function fusionObjets(base: Valeur, local: Record<string, unknown>, distant: Record<string, unknown>, p: Priorite) {
  const resultat: Record<string, unknown> = {}
  for (const k of new Set([...Object.keys(local), ...Object.keys(distant)])) {
    const v = fusion(lire(base, k), lire(local, k), lire(distant, k), p)
    if (v !== ABSENT) resultat[k] = v
  }
  return resultat
}

const estSimple = (v: Valeur) => v === null || typeof v !== 'object'

/** Champ qui identifie de façon unique les éléments de toutes les listes, s'il y en a un. */
function identifiant(listes: unknown[][]): string | null {
  for (const champ of IDENTIFIANTS) {
    const ok = listes.every((l) => {
      const vus = new Set<unknown>()
      for (const el of l) {
        const v = estObjet(el) ? el[champ] : undefined
        if (typeof v !== 'string' || vus.has(v)) return false
        vus.add(v)
      }
      return true
    })
    if (ok) return champ
  }
  return null
}

function fusionListes(base: Valeur, local: unknown[], distant: unknown[], p: Priorite): Valeur {
  const listeBase = Array.isArray(base) ? base : []
  const [premiere, seconde] = p === 'local' ? [local, distant] : [distant, local]

  if ([...listeBase, ...local, ...distant].every(estSimple)) {
    // Ensemble de valeurs : on applique à la liste prioritaire les ajouts et retraits de l'autre.
    const avant = new Set(listeBase)
    const apres = new Set(seconde)
    const retraits = new Set(listeBase.filter((x) => !apres.has(x)))
    const garde = premiere.filter((x) => !retraits.has(x))
    const dejaLa = new Set(garde)
    return [...garde, ...seconde.filter((x) => !avant.has(x) && !dejaLa.has(x))]
  }

  const champ = identifiant([listeBase, local, distant])
  if (!champ) return premiere // liste sans identifiant : on la prend en bloc
  const parId = (l: unknown[]) => new Map(l.map((el) => [(el as Record<string, unknown>)[champ], el]))
  const [b, l, d] = [parId(listeBase), parId(local), parId(distant)]
  const ordre = new Set([...premiere, ...seconde].map((el) => (el as Record<string, unknown>)[champ]))
  const resultat: unknown[] = []
  for (const id of ordre) {
    const v = fusion(b.has(id) ? b.get(id) : ABSENT, l.has(id) ? l.get(id) : ABSENT, d.has(id) ? d.get(id) : ABSENT, p)
    if (v !== ABSENT) resultat.push(v)
  }
  return resultat
}

function fusion(base: Valeur, local: Valeur, distant: Valeur, p: Priorite): Valeur {
  if (egal(local, distant)) return local
  if (base !== ABSENT) {
    if (egal(base, local)) return distant // seul le serveur a changé (ou supprimé)
    if (egal(base, distant)) return local // seul le téléphone a changé (ou supprimé)
  }
  // Les deux côtés ont changé.
  if (local === ABSENT) return distant // modification contre suppression : on garde la modification
  if (distant === ABSENT) return local
  if (estObjet(local) && estObjet(distant)) return fusionObjets(base, local, distant, p)
  if (Array.isArray(local) && Array.isArray(distant)) return fusionListes(base, local, distant, p)
  return p === 'local' ? local : distant
}

/**
 * Fusionne la version du téléphone et celle du serveur.
 * @param base dernière version commune, ou `undefined` si les deux n'ont jamais été synchronisés
 *   (premier branchement d'un téléphone : tout est alors réuni, le côté prioritaire tranchant les différences).
 */
export function fusionner<T>(base: T | undefined, local: T, distant: T, priorite: Priorite = 'local'): T {
  return fusion(base === undefined ? ABSENT : base, local, distant, priorite) as T
}
