import { useSyncExternalStore } from 'react'

// Installation de l'appli sur l'écran d'accueil.
// Android (Chrome, Samsung Internet) propose l'installation par un évènement qu'on garde pour un bouton « Installer ».
// iPhone : pas d'évènement, il faut passer par Safari → Partager → « Sur l'écran d'accueil ».

interface EvenementInstallation extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let proposition: EvenementInstallation | null = null
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach((f) => f())

/** À appeler au lancement, avant que le navigateur ne propose l'installation. */
export function ecouterInstallation(): void {
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault()
    proposition = ev as EvenementInstallation
    prevenir()
  })
  window.addEventListener('appinstalled', () => {
    proposition = null
    prevenir()
  })
}

export const estInstallee = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export const estIphone = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent)

export function useInstallationPossible(): boolean {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    () => proposition !== null,
  )
}

export async function installer(): Promise<void> {
  if (!proposition) return
  await proposition.prompt()
  await proposition.userChoice
  proposition = null
  prevenir()
}
