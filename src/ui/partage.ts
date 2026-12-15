export type ResultatPartage = 'partage' | 'annule' | 'copie' | 'fichier'

/**
 * Ouvre le menu de partage du téléphone (Notes, Samsung Notes, WhatsApp, e-mail…).
 * Sans menu de partage (navigateur d'ordinateur), copie le texte ; en dernier recours, télécharge un fichier .txt.
 * Seul `text` est transmis : le titre est déjà sur la première ligne, ce qui évite qu'il apparaisse deux fois.
 */
export async function partagerTexte(texte: string, nomFichier: string): Promise<ResultatPartage> {
  if (navigator.share) {
    try {
      await navigator.share({ text: texte })
      return 'partage'
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'annule'
      // Partage refusé par le navigateur : on passe à la copie.
    }
  }
  try {
    await navigator.clipboard.writeText(texte)
    return 'copie'
  } catch {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' }))
    a.download = `${nomFichier}.txt`
    a.click()
    URL.revokeObjectURL(a.href)
    return 'fichier'
  }
}
