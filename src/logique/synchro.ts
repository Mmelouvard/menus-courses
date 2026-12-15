import type { Etat } from './etat'
import { egal, fusionner } from './fusion'

// Moteur de synchronisation entre les téléphones, indépendant de Supabase (testable avec un faux serveur).
//
// Le serveur garde un seul document par compte : toutes les données de l'appli et un numéro de version.
// Chaque téléphone retient la dernière version qu'il a en commun avec le serveur (la « base »).
// À chaque synchro : on lit le serveur ; s'il a bougé depuis la base, on fusionne ; puis on écrit en
// exigeant que la version n'ait pas changé entre-temps. Si un autre téléphone a écrit juste avant,
// l'écriture est refusée et on recommence : aucune modification n'est perdue.

export interface DocumentDistant {
  etat: Etat
  version: number
}

export type ResultatEcriture = { ok: true; version: number } | { ok: false }

export interface Serveur {
  lire(): Promise<DocumentDistant | null>
  /** Écrit seulement si la version du serveur est encore `versionAttendue` (`null` : document pas encore créé). */
  ecrire(etat: Etat, versionAttendue: number | null): Promise<ResultatEcriture>
  /** Prévient quand le document change sur le serveur (version connue ou non). Renvoie de quoi se désabonner. */
  ecouter(rappel: (version?: number) => void): () => void
}

/** Données du téléphone (le magasin de l'appli). */
export interface Depot {
  lire(): Etat
  remplacer(etat: Etat): void
  abonner(rappel: () => void): () => void
}

export interface Base {
  etat: Etat
  version: number
}

/** Où le téléphone retient sa base entre deux lancements de l'appli. */
export interface MemoireBase {
  charger(): Base | null
  enregistrer(base: Base): void
}

/** Erreur due au réseau (pas de connexion, serveur injoignable) : on réessaiera plus tard. */
export class ErreurReseau extends Error {}

export type Statut =
  | { type: 'synchro' }
  | { type: 'a-jour'; le: number }
  | { type: 'hors-ligne'; enAttente: boolean }
  | { type: 'erreur'; message: string; enAttente: boolean }

const ESSAIS_MAX = 5

export class Synchro {
  private enCours: Promise<void> | null = null
  private relancer = false
  private minuteur: ReturnType<typeof setTimeout> | null = null
  private desabonnements: (() => void)[] = []
  private ecouteurs = new Set<() => void>()
  statut: Statut = { type: 'synchro' }
  private serveur: Serveur
  private depot: Depot
  private memoire: MemoireBase
  /** Délai d'attente après une modification, pour envoyer plusieurs coches d'un coup. */
  private delai: number

  constructor(serveur: Serveur, depot: Depot, memoire: MemoireBase, delai = 600) {
    this.serveur = serveur
    this.depot = depot
    this.memoire = memoire
    this.delai = delai
  }

  demarrer(): Promise<void> {
    this.desabonnements.push(
      this.depot.abonner(() => this.planifier()),
      this.serveur.ecouter((version) => {
        if (version === undefined || version !== this.memoire.charger()?.version) void this.synchroniser()
      }),
    )
    return this.synchroniser()
  }

  arreter(): void {
    this.desabonnements.forEach((f) => f())
    this.desabonnements = []
    if (this.minuteur) clearTimeout(this.minuteur)
    this.minuteur = null
  }

  /** Vrai si le téléphone a des modifications pas encore envoyées. */
  enAttente(): boolean {
    const base = this.memoire.charger()
    return !base || !egal(this.depot.lire(), base.etat)
  }

  surStatut(f: () => void): () => void {
    this.ecouteurs.add(f)
    return () => this.ecouteurs.delete(f)
  }

  /** Envoie tout de suite les modifications en attente (quand l'appli passe en arrière-plan, par exemple). */
  envoyerMaintenant(): Promise<void> | undefined {
    if (this.minuteur) {
      clearTimeout(this.minuteur)
      this.minuteur = null
    }
    return this.enAttente() ? this.synchroniser() : undefined
  }

  /** Lance une synchro, ou en relance une à la fin de celle en cours. */
  synchroniser(): Promise<void> {
    if (this.enCours) {
      this.relancer = true
      return this.enCours
    }
    this.enCours = (async () => {
      do {
        this.relancer = false
        await this.passe()
      } while (this.relancer)
    })().finally(() => {
      this.enCours = null
    })
    return this.enCours
  }

  private planifier() {
    if (this.minuteur) clearTimeout(this.minuteur)
    this.minuteur = setTimeout(() => {
      this.minuteur = null
      if (this.enAttente()) void this.synchroniser()
    }, this.delai)
  }

  private changerStatut(s: Statut) {
    this.statut = s
    this.ecouteurs.forEach((f) => f())
  }

  private async passe(): Promise<void> {
    this.changerStatut({ type: 'synchro' })
    try {
      for (let essai = 0; essai < ESSAIS_MAX; essai++) {
        if (await this.tentative()) {
          this.changerStatut({ type: 'a-jour', le: Date.now() })
          return
        }
      }
      throw new Error('Le serveur change trop vite, nouvel essai au prochain passage.')
    } catch (e) {
      const enAttente = this.enAttente()
      this.changerStatut(
        e instanceof ErreurReseau
          ? { type: 'hors-ligne', enAttente }
          : { type: 'erreur', message: e instanceof Error ? e.message : String(e), enAttente },
      )
    }
  }

  /** Une lecture + écriture. Renvoie faux si un autre téléphone a écrit entre-temps (il faut recommencer). */
  private async tentative(): Promise<boolean> {
    const base = this.memoire.charger()
    const local = this.depot.lire()
    const distant = await this.serveur.lire()

    let cible: Etat
    if (!distant) cible = local // premier téléphone branché : il crée le document
    else if (base && base.version === distant.version) {
      if (egal(local, base.etat)) return true // rien n'a bougé nulle part
      cible = local
    } else {
      // Le serveur a bougé (ou ce téléphone se branche pour la première fois : le serveur fait foi).
      cible = fusionner(base?.etat, local, distant.etat, base ? 'local' : 'distant')
    }

    let nouvelleBase: Base
    if (distant && egal(cible, distant.etat)) nouvelleBase = distant
    else {
      const r = await this.serveur.ecrire(cible, distant ? distant.version : null)
      if (!r.ok) return false
      nouvelleBase = { etat: cible, version: r.version }
    }
    this.memoire.enregistrer(nouvelleBase)

    // Applique le résultat sur le téléphone, sans perdre ce qui a été touché pendant l'échange.
    const actuel = this.depot.lire()
    if (actuel === local) {
      if (!egal(cible, local)) this.depot.remplacer(cible)
    } else {
      this.depot.remplacer(fusionner(local, actuel, cible, 'local'))
      this.relancer = true
    }
    return true
  }
}
