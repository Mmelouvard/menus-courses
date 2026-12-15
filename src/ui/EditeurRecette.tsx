import { useMemo, useState } from 'react'
import { CORRESPONDANCES } from '../data/nutrition'
import { ORDRE_RAYONS_DEFAUT, RAYONS } from '../data/rayons'
import type { Feculent, Ingredient, Prix, Proteine, Rayon, Recette, UniteBase, UniteRecette } from '../data/types'
import { devinerRayon } from '../logique/courses'
import { lireRecetteDictee } from '../logique/dictee'
import { modifier } from '../logique/magasin'
import {
  devinerFeculent,
  devinerProteine,
  enregistrerRecette,
  idUnique,
  verifierRecettePerso,
} from '../logique/recettesPerso'
import { ChoixIngredient, Feuille, PRIX, Stepper } from './composants'
import { useApp, useDonnees } from './contexte'
import { BlocDictee } from './Dictee'

const TYPES: [Proteine, string][] = [
  ['vegetal', '🥗 Végétarien'],
  ['oeufs', '🥚 Œufs'],
  ['fromage', '🧀 Fromage'],
  ['legumineuses', '🫘 Légumineuses'],
  ['poisson', '🐟 Poisson'],
  ['fruits-de-mer', '🦐 Fruits de mer'],
  ['volaille', '🐔 Volaille'],
  ['boeuf', '🐄 Bœuf'],
  ['porc', '🐖 Porc'],
  ['veau', '🐮 Veau'],
  ['agneau', '🐑 Agneau'],
]

const FECULENTS: [Feculent, string][] = [
  ['aucun', 'Aucun'],
  ['pates', 'Pâtes, nouilles'],
  ['riz', 'Riz'],
  ['pommes-de-terre', 'Pommes de terre'],
  ['semoule', 'Semoule'],
  ['pain', 'Pain'],
  ['cereales', 'Céréales'],
  ['legumineuses', 'Légumineuses'],
]

const EMOJIS = ['🍲', '🥘', '🍛', '🍜', '🍝', '🍚', '🥗', '🍗', '🥩', '🐟', '🦐', '🥚', '🥟', '🌮', '🍕', '🥧', '🍔', '🍳', '🥦', '🧆']

const UNITES_NOUVEL: [UniteBase, string][] = [
  ['piece', 'À la pièce'],
  ['g', 'En grammes'],
  ['ml', 'En millilitres'],
]

interface LigneSaisie {
  id: string
  quantite: string
  unite: UniteRecette
  precision: string
}

interface Brouillon {
  titre: string
  emoji: string
  portions: number
  preparation: string
  cuisson: string
  prix: Prix
  proteine: Proteine
  feculent: Feculent
  ingredients: LigneSaisie[]
  etapes: string
  blender: boolean
}

interface NouvelIngredient {
  nom: string
  rayon: Rayon
  unite: UniteBase
  placard: boolean
}

function versBrouillon(r: Recette | null, couverts: number): Brouillon {
  if (!r) {
    return {
      titre: '',
      emoji: '🍲',
      portions: couverts,
      preparation: '',
      cuisson: '',
      prix: 1,
      proteine: 'vegetal',
      feculent: 'aucun',
      ingredients: [],
      etapes: '',
      blender: false,
    }
  }
  return {
    titre: r.titre,
    emoji: r.emoji,
    portions: r.portions,
    preparation: String(r.tempsPreparation),
    cuisson: String(r.tempsCuisson),
    prix: r.prix,
    proteine: r.proteine,
    feculent: r.feculent,
    ingredients: r.ingredients.map((i) => ({
      id: i.id,
      quantite: String(i.quantite).replace('.', ','),
      unite: i.unite,
      precision: i.precision ?? '',
    })),
    etapes: r.etapes.join('\n'),
    blender: !!r.tags?.includes('blender'),
  }
}

const nombre = (s: string) => Number.parseFloat(s.replace(',', '.').trim())
const minutes = (s: string) => {
  const n = Math.round(nombre(s))
  return Number.isFinite(n) && n > 0 ? n : 0
}

const unitesPossibles = (ing: Ingredient): UniteRecette[] => (ing.unite === 'piece' ? ['piece'] : [ing.unite, 'cas', 'cac', 'pincee'])

function libelleUnite(u: UniteRecette, ing: Ingredient): string {
  switch (u) {
    case 'piece':
      return ing.libellePiece ?? 'pièce(s)'
    case 'cas':
      return 'c. à soupe'
    case 'cac':
      return 'c. à café'
    case 'pincee':
      return 'pincée(s)'
    default:
      return u
  }
}

/**
 * Saisie d'une recette perso : nouvelle (initiale = null), à modifier, ou copie d'une recette de départ.
 * Elle est enregistrée dans les données du foyer, donc partagée entre les téléphones.
 */
export function EditeurRecette(props: { initiale: Recette | null; onFermer: () => void; onEnregistree: (id: string) => void }) {
  const { initiale, onFermer, onEnregistree } = props
  const { debut } = useApp()
  const { etat, recettes, ingredients, listeIngredients } = useDonnees(debut)
  const existante = !!initiale && etat.recettesPerso.some((r) => r.id === initiale.id)

  const depart = useMemo(() => versBrouillon(initiale, etat.reglages.couverts), [initiale, etat.reglages.couverts])
  const [b, setB] = useState<Brouillon>(depart)
  // Tant que la personne n'a pas choisi elle-même, type de plat et féculent suivent les ingrédients.
  const [typeChoisi, setTypeChoisi] = useState(!!initiale)
  const [feculentChoisi, setFeculentChoisi] = useState(!!initiale)
  const [nouveaux, setNouveaux] = useState<Ingredient[]>([])
  const [enCreation, setEnCreation] = useState<NouvelIngredient | null>(null)
  const [erreurs, setErreurs] = useState<string[]>([])

  const catalogue = useMemo(() => [...listeIngredients, ...nouveaux], [listeIngredients, nouveaux])
  const parId = useMemo(() => new Map([...ingredients, ...nouveaux.map((i) => [i.id, i] as const)]), [ingredients, nouveaux])

  const maj = (partiel: Partial<Brouillon>) => setB((x) => ({ ...x, ...partiel }))

  const changerIngredients = (lignes: LigneSaisie[]) => {
    const ings = lignes.map((l) => parId.get(l.id)).filter((i): i is Ingredient => !!i)
    setB((x) => ({
      ...x,
      ingredients: lignes,
      proteine: typeChoisi ? x.proteine : (devinerProteine(ings) ?? 'vegetal'),
      feculent: feculentChoisi ? x.feculent : (devinerFeculent(ings) ?? 'aucun'),
    }))
  }
  const ajouterIngredient = (ing: Ingredient) =>
    changerIngredients([...b.ingredients, { id: ing.id, quantite: '', unite: ing.unite, precision: '' }])
  const majLigne = (index: number, partiel: Partial<LigneSaisie>) =>
    setB((x) => ({ ...x, ingredients: x.ingredients.map((l, i) => (i === index ? { ...l, ...partiel } : l)) }))

  const commencerCreation = (nom: string) => {
    const rayon = devinerRayon(nom, catalogue)
    setEnCreation({ nom, rayon, unite: rayon === 'fruits-legumes' ? 'piece' : 'g', placard: false })
  }
  const creerIngredient = () => {
    if (!enCreation || !enCreation.nom.trim()) return
    const nom = enCreation.nom.trim()
    const ing: Ingredient = {
      id: idUnique(nom, catalogue.map((i) => i.id)),
      nom: nom.charAt(0).toUpperCase() + nom.slice(1),
      rayon: enCreation.rayon,
      unite: enCreation.unite,
      ...(enCreation.placard ? { placard: true } : {}),
    }
    setNouveaux((n) => [...n, ing])
    setEnCreation(null)
    // parId ne connaît pas encore l'ingrédient : on l'ajoute sans passer par la devinette.
    setB((x) => ({ ...x, ingredients: [...x.ingredients, { id: ing.id, quantite: '', unite: ing.unite, precision: '' }] }))
  }

  // Ingrédients les plus utilisés : départagent les noms courts dictés (« poulet » → blanc de poulet).
  const frequence = useMemo(() => {
    const f = new Map<string, number>()
    for (const r of recettes) for (const ir of r.ingredients) f.set(ir.id, (f.get(ir.id) ?? 0) + 1)
    return f
  }, [recettes])

  /** Remplit les champs avec ce qui a été compris de la dictée ; renvoie un résumé pour la personne. */
  const remplirDepuisDictee = (texte: string): string => {
    const lu = lireRecetteDictee(texte, { catalogue, frequence, poidsPiece: (id) => CORRESPONDANCES[id]?.g })
    const crees = lu.lignes.filter((l) => l.nouveau).map((l) => l.ingredient)
    if (crees.length) setNouveaux((n) => [...n, ...crees.filter((c) => !n.some((x) => x.id === c.id))])
    const lignes: LigneSaisie[] = lu.lignes.map((l) => ({
      id: l.ingredient.id,
      quantite: l.quantite > 0 ? String(l.quantite).replace('.', ',') : '',
      unite: l.unite,
      precision: l.precision ?? '',
    }))
    const ings = lu.lignes.map((l) => l.ingredient)
    setB((x) => ({
      ...x,
      ...(lu.titre ? { titre: lu.titre } : {}),
      ...(lu.emoji ? { emoji: lu.emoji } : {}),
      ...(lu.portions ? { portions: Math.min(12, lu.portions) } : {}),
      ...(lu.preparation !== undefined ? { preparation: String(lu.preparation) } : {}),
      ...(lu.cuisson !== undefined ? { cuisson: String(lu.cuisson) } : {}),
      ...(lignes.length
        ? {
            ingredients: lignes,
            proteine: typeChoisi ? x.proteine : (devinerProteine(ings) ?? 'vegetal'),
            feculent: feculentChoisi ? x.feculent : (devinerFeculent(ings) ?? 'aucun'),
          }
        : {}),
      ...(lu.etapes.length ? { etapes: lu.etapes.join('\n') } : {}),
    }))
    const compris = [
      lu.titre && 'le nom',
      lu.portions && `${lu.portions} personne${lu.portions > 1 ? 's' : ''}`,
      (lu.preparation !== undefined || lu.cuisson !== undefined) && 'les temps',
      lignes.length && `${lignes.length} ingrédient${lignes.length > 1 ? 's' : ''}`,
      lu.etapes.length && `${lu.etapes.length} étape${lu.etapes.length > 1 ? 's' : ''}`,
    ].filter(Boolean)
    if (!compris.length) return 'Je n’ai rien reconnu. Essayez avec « ingrédients » puis « étapes », comme dans l’exemple.'
    const nouveauxNoms = crees.length ? ` Nouveaux ingrédients : ${crees.map((c) => c.nom).join(', ')}.` : ''
    const sansQuantite = lu.lignes.filter((l) => !(l.quantite > 0)).length
    const aVoir = sansQuantite ? ` ${sansQuantite} quantité${sansQuantite > 1 ? 's' : ''} à préciser.` : ''
    return `✓ Rempli : ${compris.join(', ')}.${nouveauxNoms}${aVoir} Vérifiez puis enregistrez.`
  }

  const construire = (): Recette => ({
    ...(initiale ?? {}),
    id: initiale?.id ?? idUnique(b.titre, recettes.map((r) => r.id)),
    titre: b.titre.trim(),
    emoji: b.emoji.trim() || '🍽️',
    portions: b.portions,
    tempsPreparation: minutes(b.preparation),
    tempsCuisson: minutes(b.cuisson),
    prix: b.prix,
    proteine: b.proteine,
    feculent: b.feculent,
    ingredients: b.ingredients.map((l) => ({
      id: l.id,
      quantite: nombre(l.quantite) > 0 ? nombre(l.quantite) : 0, // 0 : quantité pas encore précisée
      unite: l.unite,
      ...(l.precision.trim() ? { precision: l.precision.trim() } : {}),
    })),
    etapes: b.etapes
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
    tags: [...(initiale?.tags ?? []).filter((t) => t !== 'blender'), ...(b.blender ? ['blender'] : [])],
  })

  const enregistrer = () => {
    const recette = construire()
    const problemes = verifierRecettePerso(recette, parId)
    setErreurs(problemes)
    if (problemes.length) return
    modifier((e) => enregistrerRecette(e, recette, nouveaux))
    onEnregistree(recette.id)
  }

  const fermer = () => {
    const touche = JSON.stringify(b) !== JSON.stringify(depart) || nouveaux.length > 0
    if (!touche || confirm(existante ? 'Abandonner les modifications ?' : 'Abandonner cette recette ?')) onFermer()
  }

  const titreEcran = existante ? 'Modifier la recette' : initiale ? 'Ma version de la recette' : 'Nouvelle recette'

  return (
    <Feuille titre={titreEcran} onFermer={fermer}>
      <div className="haut opaque">
        <button className="btn-rond" aria-label="Fermer sans enregistrer" onClick={fermer}>
          ✕
        </button>
        <h1 className="titre-feuille">{titreEcran}</h1>
        <span style={{ width: 40 }} />
      </div>
      <div className="contenu editeur">
        <BlocDictee ouvertAuDepart={!initiale} onRemplir={remplirDepuisDictee} />
        <div className="bloc formulaire">
          <label className="etiquette">
            Nom du plat
            <input className="champ" value={b.titre} placeholder="Ex. : Poulet au curry de mamie" onChange={(e) => maj({ titre: e.target.value })} />
          </label>
          <div className="etiquette" role="group" aria-label="Image du plat">
            Image
            <div className="puces-wrap emojis">
              {EMOJIS.map((em) => (
                <button key={em} className={`puce ${b.emoji === em ? 'active' : ''}`} aria-pressed={b.emoji === em} onClick={() => maj({ emoji: em })}>
                  {em}
                </button>
              ))}
            </div>
          </div>
          <div className="ligne-reglage">
            <span className="libelle">Pour combien de personnes ?</span>
            <Stepper valeur={b.portions} min={1} max={12} onChange={(v) => maj({ portions: v })} libelle="personnes" />
          </div>
          <div className="deux-colonnes">
            <label className="etiquette">
              Préparation (min)
              <input className="champ" type="number" inputMode="numeric" min={0} step={5} value={b.preparation} onChange={(e) => maj({ preparation: e.target.value })} />
            </label>
            <label className="etiquette">
              Cuisson (min)
              <input className="champ" type="number" inputMode="numeric" min={0} step={5} value={b.cuisson} onChange={(e) => maj({ cuisson: e.target.value })} />
            </label>
          </div>
          <div className="etiquette" role="group" aria-label="Prix">
            Prix
            <div className="puces-wrap">
              {([1, 2, 3] as Prix[]).map((p) => (
                <button key={p} className={`puce ${b.prix === p ? 'active' : ''}`} aria-pressed={b.prix === p} onClick={() => maj({ prix: p })}>
                  {PRIX[p]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bloc">
          <h2>Ingrédients</h2>
          <p className="texte-doux" style={{ marginTop: 0 }}>
            Quantités pour {b.portions} personne{b.portions > 1 ? 's' : ''} : l'appli les ajuste ensuite au nombre de couverts.
          </p>
          <ul className="lignes-ingredients">
            {b.ingredients.map((l, index) => {
              const ing = parId.get(l.id)
              if (!ing) return null
              return (
                <li key={l.id} className="ligne-ingredient">
                  <div className="nom">
                    <strong>{ing.nom}</strong>
                    <button
                      className="btn discret"
                      aria-label={`Retirer ${ing.nom}`}
                      onClick={() => changerIngredients(b.ingredients.filter((_, i) => i !== index))}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="reglages">
                    <input
                      className="champ petit"
                      inputMode="decimal"
                      aria-label={`Quantité de ${ing.nom}`}
                      placeholder="Qté"
                      value={l.quantite}
                      onChange={(e) => majLigne(index, { quantite: e.target.value })}
                    />
                    <select
                      className="champ petit"
                      aria-label={`Unité pour ${ing.nom}`}
                      value={l.unite}
                      disabled={ing.unite === 'piece'}
                      onChange={(e) => majLigne(index, { unite: e.target.value as UniteRecette })}
                    >
                      {unitesPossibles(ing).map((u) => (
                        <option key={u} value={u}>
                          {libelleUnite(u, ing)}
                        </option>
                      ))}
                    </select>
                    <input
                      className="champ petit"
                      aria-label={`Précision pour ${ing.nom}`}
                      placeholder="émincé, facultatif…"
                      value={l.precision}
                      onChange={(e) => majLigne(index, { precision: e.target.value })}
                    />
                  </div>
                </li>
              )
            })}
          </ul>

          {enCreation ? (
            <div className="nouvel-ingredient formulaire">
              <label className="etiquette">
                Nouvel ingrédient
                <input className="champ" value={enCreation.nom} onChange={(e) => setEnCreation({ ...enCreation, nom: e.target.value })} />
              </label>
              <label className="etiquette">
                Rayon du magasin
                <select className="champ" value={enCreation.rayon} onChange={(e) => setEnCreation({ ...enCreation, rayon: e.target.value as Rayon })}>
                  {ORDRE_RAYONS_DEFAUT.map((r) => (
                    <option key={r} value={r}>
                      {RAYONS[r].emoji} {RAYONS[r].nom}
                    </option>
                  ))}
                </select>
              </label>
              <label className="etiquette">
                Compté
                <select className="champ" value={enCreation.unite} onChange={(e) => setEnCreation({ ...enCreation, unite: e.target.value as UniteBase })}>
                  {UNITES_NOUVEL.map(([u, libelle]) => (
                    <option key={u} value={u}>
                      {libelle}
                    </option>
                  ))}
                </select>
              </label>
              <label className="case">
                <input type="checkbox" checked={enCreation.placard} onChange={(e) => setEnCreation({ ...enCreation, placard: e.target.checked })} />
                Toujours au placard (épice, sauce…) : pas dans la liste de courses
              </label>
              <div className="rangee-boutons" style={{ margin: 0 }}>
                <button className="btn secondaire" onClick={() => setEnCreation(null)}>
                  Annuler
                </button>
                <button className="btn" disabled={!enCreation.nom.trim()} onClick={creerIngredient}>
                  Ajouter
                </button>
              </div>
            </div>
          ) : (
            <ChoixIngredient
              ingredients={catalogue}
              exclure={b.ingredients.map((l) => l.id)}
              placeholder="＋ Ajouter un ingrédient…"
              onChoisir={ajouterIngredient}
              onCreer={commencerCreation}
            />
          )}
        </div>

        <div className="bloc formulaire">
          <div className="etiquette" role="group" aria-label="Type de plat">
            Type de plat
            <span className="texte-doux" style={{ fontWeight: 400 }}>
              Sert à limiter la viande dans la semaine et aux filtres. {typeChoisi ? '' : 'Deviné d’après les ingrédients.'}
            </span>
            <div className="puces-wrap">
              {TYPES.map(([p, libelle]) => (
                <button
                  key={p}
                  className={`puce ${b.proteine === p ? 'active' : ''}`}
                  aria-pressed={b.proteine === p}
                  onClick={() => {
                    setTypeChoisi(true)
                    maj({ proteine: p })
                  }}
                >
                  {libelle}
                </button>
              ))}
            </div>
          </div>
          <label className="case">
            <input type="checkbox" checked={b.blender} onChange={(e) => maj({ blender: e.target.checked })} />
            🥣 Se prépare au blender (pour le filtre « Au blender »)
          </label>
          <div className="etiquette" role="group" aria-label="Accompagnement">
            Accompagnement
            <div className="puces-wrap">
              {FECULENTS.map(([f, libelle]) => (
                <button
                  key={f}
                  className={`puce ${b.feculent === f ? 'active' : ''}`}
                  aria-pressed={b.feculent === f}
                  onClick={() => {
                    setFeculentChoisi(true)
                    maj({ feculent: f })
                  }}
                >
                  {libelle}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bloc formulaire">
          <label className="etiquette">
            Préparation
            <span className="texte-doux" style={{ fontWeight: 400 }}>
              Une étape par ligne.
            </span>
            <textarea
              className="champ"
              rows={8}
              value={b.etapes}
              placeholder={'Émincer les oignons.\nLes faire revenir 5 min dans l’huile.\n…'}
              onChange={(e) => maj({ etapes: e.target.value })}
            />
          </label>
        </div>

        {erreurs.length > 0 && (
          <div className="alerte" role="alert">
            <ul>
              {erreurs.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="texte-doux" style={{ textAlign: 'center' }}>
          Seul le nom est obligatoire : le reste peut se compléter plus tard.
        </p>
        <div className="barre-basse">
          <button className="btn large" onClick={enregistrer}>
            {existante ? 'Enregistrer les modifications' : 'Enregistrer la recette'}
          </button>
        </div>
      </div>
    </Feuille>
  )
}
