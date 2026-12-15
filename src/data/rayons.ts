import type { Rayon } from './types'

export const RAYONS: Record<Rayon, { nom: string; emoji: string }> = {
  'fruits-legumes': { nom: 'Fruits et légumes', emoji: '🥕' },
  boulangerie: { nom: 'Boulangerie', emoji: '🥖' },
  boucherie: { nom: 'Boucherie, volaille', emoji: '🥩' },
  poissonnerie: { nom: 'Poissonnerie', emoji: '🐟' },
  cremerie: { nom: 'Crèmerie, frais', emoji: '🧀' },
  'charcuterie-traiteur': { nom: 'Charcuterie, traiteur', emoji: '🥓' },
  'epicerie-salee': { nom: 'Épicerie salée', emoji: '🍝' },
  'epicerie-sucree': { nom: 'Épicerie sucrée', emoji: '🍯' },
  conserves: { nom: 'Conserves', emoji: '🥫' },
  surgeles: { nom: 'Surgelés', emoji: '🧊' },
  boissons: { nom: 'Boissons', emoji: '🍷' },
  maison: { nom: 'Maison, hygiène', emoji: '🧴' },
  autre: { nom: 'Autre', emoji: '🛒' },
}

/** Ordre par défaut, celui d'un supermarché classique. */
export const ORDRE_RAYONS_DEFAUT: Rayon[] = [
  'fruits-legumes',
  'boulangerie',
  'boucherie',
  'poissonnerie',
  'charcuterie-traiteur',
  'cremerie',
  'epicerie-salee',
  'conserves',
  'epicerie-sucree',
  'surgeles',
  'boissons',
  'maison',
  'autre',
]
