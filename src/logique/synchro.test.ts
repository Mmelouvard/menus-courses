import { describe, expect, test } from 'vitest'
import { ajouterArticle, cocherArticle, cocherManuel, creerSemaine, modifierReglages, noter, supprimerManuel, supprimerSemaine } from './actions'
import { ETAT_INITIAL, type Etat } from './etat'
import { egal, fusionner } from './fusion'
import { ErreurReseau, Synchro, type Base, type DocumentDistant, type MemoireBase, type Serveur } from './synchro'

const S = '2026-12-14'
const S2 = '2026-12-21'
const json = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const coches = (e: Etat, debut = S) => [...(e.listes[debut]?.coches ?? [])].sort()

describe('fusion de deux versions', () => {
  const base = creerSemaine(ETAT_INITIAL, S, 4, 2)

  test('chacun coche un article différent : les deux restent cochés', () => {
    const local = cocherArticle(base, S, 'carotte')
    const distant = cocherArticle(base, S, 'poireau')
    expect(coches(fusionner(base, local, distant))).toEqual(['carotte', 'poireau'])
  })

  test('l’un décoche pendant que l’autre coche autre chose', () => {
    const b = cocherArticle(cocherArticle(base, S, 'a'), S, 'b')
    const local = cocherArticle(b, S, 'b') // décoche b
    const distant = cocherArticle(b, S, 'c')
    expect(coches(fusionner(b, local, distant))).toEqual(['a', 'c'])
  })

  test('une semaine créée de chaque côté : les deux sont gardées', () => {
    const local = creerSemaine(base, S2, 3, 2)
    const distant = noter(base, 'pot-au-feu', 5)
    const r = fusionner(base, local, distant)
    expect(Object.keys(r.semaines).sort()).toEqual([S, S2])
    expect(r.avis['pot-au-feu']?.note).toBe(5)
  })

  test('un même réglage changé des deux côtés : le côté prioritaire l’emporte', () => {
    const local = modifierReglages(base, { maxViande: 2 })
    const distant = modifierReglages(base, { maxViande: 4, couverts: 3 })
    expect(fusionner(base, local, distant).reglages).toMatchObject({ maxViande: 2, couverts: 3 })
    expect(fusionner(base, local, distant, 'distant').reglages).toMatchObject({ maxViande: 4, couverts: 3 })
  })

  test('suppression d’un côté : appliquée, sauf si l’autre a modifié entre-temps', () => {
    expect(fusionner(base, supprimerSemaine(base, S), base).semaines[S]).toBeUndefined()
    const distant = cocherArticle(base, S, 'carotte')
    expect(coches(fusionner(base, supprimerSemaine(base, S), distant))).toEqual(['carotte'])
  })

  test('articles ajoutés à la main : fusion article par article', () => {
    const b = ajouterArticle(ajouterArticle(base, S, 'Café', 'epicerie-sucree'), S, 'Lessive', 'maison')
    const [cafe, lessive] = b.listes[S].manuels
    const local = cocherManuel(ajouterArticle(b, S, 'Yaourts', 'cremerie'), S, cafe.id)
    const distant = supprimerManuel(ajouterArticle(b, S, 'Pain', 'boulangerie'), S, lessive.id)
    const manuels = fusionner(b, local, distant).listes[S].manuels
    expect(manuels.map((m) => `${m.libelle}${m.coche ? ' ✓' : ''}`).sort()).toEqual(['Café ✓', 'Pain', 'Yaourts'])
  })

  test('premier branchement d’un téléphone neuf : il reprend les données du compte', () => {
    const compte = noter(modifierReglages(cocherArticle(base, S, 'carotte'), { maxViande: 2, alimentsExclus: ['coriandre'] }), 'tajine', 4)
    expect(egal(fusionner(undefined, ETAT_INITIAL, compte, 'distant'), compte)).toBe(true)
  })

  test('une propriété vide équivaut à une propriété absente (aller-retour par le serveur)', () => {
    const noteRetiree = noter(noter(base, 'tajine', 4), 'tajine', 4)
    expect(egal(noteRetiree, json(noteRetiree))).toBe(true)
  })
})

// ——— Moteur de synchro, avec un faux serveur en mémoire ———

class FauxServeur implements Serveur {
  doc: DocumentDistant | null = null
  enPanne = false
  ecritures = 0
  /** Appelé juste avant d'écrire : permet de simuler un autre téléphone qui écrit au même moment. */
  avantEcriture: (() => Promise<void>) | null = null
  private ecouteurs = new Set<(v?: number) => void>()

  async lire() {
    if (this.enPanne) throw new ErreurReseau('pas de réseau')
    return this.doc && json(this.doc)
  }
  async ecrire(etat: Etat, versionAttendue: number | null) {
    if (this.enPanne) throw new ErreurReseau('pas de réseau')
    const avant = this.avantEcriture
    this.avantEcriture = null
    await avant?.()
    if ((this.doc?.version ?? null) !== versionAttendue) return { ok: false as const }
    const version = (versionAttendue ?? 0) + 1
    this.doc = { etat: json(etat), version }
    this.ecritures++
    queueMicrotask(() => this.ecouteurs.forEach((f) => f(version)))
    return { ok: true as const, version }
  }
  ecouter(f: (v?: number) => void) {
    this.ecouteurs.add(f)
    return () => this.ecouteurs.delete(f)
  }
}

function telephone(serveur: Serveur, initial: Etat = ETAT_INITIAL) {
  let etat = initial
  let base: Base | null = null
  const abonnes = new Set<() => void>()
  const depot = {
    lire: () => etat,
    remplacer: (e: Etat) => {
      etat = e
      abonnes.forEach((f) => f())
    },
    abonner: (f: () => void) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
  }
  const memoire: MemoireBase = { charger: () => base, enregistrer: (b) => (base = b) }
  const synchro = new Synchro(serveur, depot, memoire, 0)
  return { synchro, lire: () => etat, modifier: (f: (e: Etat) => Etat) => depot.remplacer(f(etat)) }
}

const attendre = () => new Promise((r) => setTimeout(r, 30))

describe('synchro entre deux téléphones', () => {
  test('le premier crée le document, le second reprend ses données', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur, cocherArticle(creerSemaine(ETAT_INITIAL, S, 4, 2), S, 'carotte'))
    await a.synchro.synchroniser()
    expect(serveur.doc?.version).toBe(1)

    const b = telephone(serveur)
    await b.synchro.synchroniser()
    expect(coches(b.lire())).toEqual(['carotte'])
    expect(b.synchro.statut.type).toBe('a-jour')
  })

  test('cochés en même temps au magasin : les deux coches arrivent partout', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur, creerSemaine(ETAT_INITIAL, S, 4, 2))
    const b = telephone(serveur)
    await a.synchro.synchroniser()
    await b.synchro.synchroniser()

    a.modifier((e) => cocherArticle(e, S, 'carotte'))
    b.modifier((e) => cocherArticle(e, S, 'poireau'))
    await a.synchro.synchroniser()
    await b.synchro.synchroniser()
    await a.synchro.synchroniser()

    expect(coches(serveur.doc!.etat)).toEqual(['carotte', 'poireau'])
    expect(coches(a.lire())).toEqual(['carotte', 'poireau'])
    expect(coches(b.lire())).toEqual(['carotte', 'poireau'])
  })

  test('écriture refusée car l’autre a écrit juste avant : on refusionne et on réessaie', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur, creerSemaine(ETAT_INITIAL, S, 4, 2))
    const b = telephone(serveur)
    await a.synchro.synchroniser()
    await b.synchro.synchroniser()

    b.modifier((e) => cocherArticle(e, S, 'poireau'))
    a.modifier((e) => cocherArticle(e, S, 'carotte'))
    serveur.avantEcriture = () => b.synchro.synchroniser() // b écrit pendant que a s'apprête à écrire
    await a.synchro.synchroniser()

    expect(coches(serveur.doc!.etat)).toEqual(['carotte', 'poireau'])
    expect(a.synchro.statut.type).toBe('a-jour')
  })

  test('en direct : ce que l’un coche apparaît chez l’autre sans rien toucher', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur, creerSemaine(ETAT_INITIAL, S, 4, 2))
    const b = telephone(serveur)
    await a.synchro.demarrer()
    await b.synchro.demarrer()

    a.modifier((e) => cocherArticle(e, S, 'carotte'))
    await attendre()
    expect(coches(b.lire())).toEqual(['carotte'])

    b.modifier((e) => cocherArticle(e, S, 'carotte')) // décoché chez b
    await attendre()
    expect(coches(a.lire())).toEqual([])
    a.synchro.arreter()
    b.synchro.arreter()
  })

  test('sans réseau : les coches restent en attente, puis partent au retour du réseau', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur, creerSemaine(ETAT_INITIAL, S, 4, 2))
    await a.synchro.synchroniser()

    serveur.enPanne = true
    a.modifier((e) => cocherArticle(e, S, 'carotte'))
    await a.synchro.synchroniser()
    expect(a.synchro.statut).toEqual({ type: 'hors-ligne', enAttente: true })
    expect(coches(a.lire())).toEqual(['carotte'])

    serveur.enPanne = false
    await a.synchro.synchroniser()
    expect(a.synchro.statut.type).toBe('a-jour')
    expect(a.synchro.enAttente()).toBe(false)
    expect(coches(serveur.doc!.etat)).toEqual(['carotte'])
  })

  test('une coche faite pendant l’échange avec le serveur n’est pas perdue', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur, creerSemaine(ETAT_INITIAL, S, 4, 2))
    await a.synchro.synchroniser()

    a.modifier((e) => cocherArticle(e, S, 'carotte'))
    serveur.avantEcriture = async () => a.modifier((e) => cocherArticle(e, S, 'poireau'))
    await a.synchro.synchroniser()

    expect(coches(a.lire())).toEqual(['carotte', 'poireau'])
    expect(coches(serveur.doc!.etat)).toEqual(['carotte', 'poireau'])
  })

  test('rien à envoyer : pas d’écriture inutile', async () => {
    const serveur = new FauxServeur()
    const a = telephone(serveur)
    await a.synchro.synchroniser()
    await a.synchro.synchroniser()
    await a.synchro.synchroniser()
    expect(serveur.ecritures).toBe(1)
  })
})
