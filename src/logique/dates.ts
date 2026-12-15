// Dates au format 'AAAA-MM-JJ', calculées en UTC pour éviter les surprises du changement d'heure.

const JOUR_MS = 86_400_000

function versDate(iso: string): Date {
  const [a, m, j] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, j))
}

function versIso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** Lundi de la semaine qui contient la date donnée (par défaut : aujourd'hui). */
export function lundiDe(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const jour = (d.getUTCDay() + 6) % 7 // 0 = lundi
  return versIso(new Date(d.getTime() - jour * JOUR_MS))
}

export function ajouterJours(iso: string, n: number): string {
  return versIso(new Date(versDate(iso).getTime() + n * JOUR_MS))
}

/** Nombre de semaines entre deux lundis (b - a). */
export function ecartSemaines(a: string, b: string): number {
  return Math.round((versDate(b).getTime() - versDate(a).getTime()) / (7 * JOUR_MS))
}

/** Mois (1-12) représentatif de la semaine : celui du jeudi. */
export function moisDeLaSemaine(lundi: string): number {
  return versDate(ajouterJours(lundi, 3)).getUTCMonth() + 1
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

export function formaterJourMois(iso: string): string {
  const d = versDate(iso)
  return `${d.getUTCDate()} ${MOIS_COURTS[d.getUTCMonth()]}`
}

export function libelleSemaine(lundi: string, aujourdhui: string = lundiDe()): string {
  const ecart = ecartSemaines(aujourdhui, lundi)
  if (ecart === 0) return 'Cette semaine'
  if (ecart === 1) return 'Semaine prochaine'
  if (ecart === -1) return 'Semaine dernière'
  return `Semaine du ${formaterJourMois(lundi)}`
}
