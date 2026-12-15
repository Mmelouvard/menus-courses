import { RAYONS } from '../data/rayons'
import type { Rayon } from '../data/types'
import { grouperParRayon } from './courses'

export interface ArticleAExporter {
  nom: string
  /** Ce qu'il faut acheter, ex. « 2 pots de 20 cl » ; absent pour un ajout manuel. */
  quantite?: string
  rayon: Rayon
}

/**
 * Liste de courses en texte brut, à envoyer dans Notes (iPhone), Samsung Notes, Google Keep…
 * - la première ligne est le titre : les applis de notes s'en servent comme titre de la note ;
 * - un article par ligne, sans puce, pour pouvoir transformer les lignes en cases à cocher dans l'appli de notes.
 */
export function listeEnTexte(titre: string, articles: ArticleAExporter[], ordreRayons: Rayon[]): string {
  const lignes = [titre]
  for (const [rayon, duRayon] of grouperParRayon(articles, (a) => a.rayon, ordreRayons)) {
    lignes.push('', `${RAYONS[rayon].emoji} ${RAYONS[rayon].nom.toUpperCase()}`)
    for (const a of duRayon) lignes.push(a.quantite ? `${a.nom} : ${a.quantite}` : a.nom)
  }
  return lignes.join('\n')
}
