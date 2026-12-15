import { estInstallee, estIphone, installer, useInstallationPossible } from './installation'

/** Comment mettre l'appli sur l'écran d'accueil (masqué une fois l'appli installée). */
export function BlocInstallation() {
  const possible = useInstallationPossible()
  if (estInstallee()) return null
  return (
    <div className="bloc">
      <h2>Installer l'appli sur ce téléphone</h2>
      {possible ? (
        <>
          <p className="texte-doux">Une icône sur l'écran d'accueil, et l'appli s'ouvre même sans réseau.</p>
          <button className="btn large" onClick={() => void installer()}>
            📲 Installer
          </button>
        </>
      ) : estIphone() ? (
        <p className="texte-doux" style={{ marginBottom: 0 }}>
          Dans <strong>Safari</strong>, touchez le bouton Partager (carré avec une flèche vers le haut), puis{' '}
          <strong>« Sur l'écran d'accueil »</strong>.
        </p>
      ) : (
        <p className="texte-doux" style={{ marginBottom: 0 }}>
          Dans <strong>Chrome</strong> : menu ⋮ puis <strong>« Ajouter à l'écran d'accueil »</strong> ou{' '}
          <strong>« Installer l'application »</strong>. Dans <strong>Samsung Internet</strong> : menu ☰ puis{' '}
          <strong>« Ajouter la page à »</strong> → <strong>« Écran d'accueil »</strong>.
        </p>
      )}
    </div>
  )
}
