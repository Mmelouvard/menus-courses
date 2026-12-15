import { useState, type FormEvent } from 'react'
import { connecter, deconnecter, synchroniserMaintenant, useSynchro, type EtatSynchro } from '../synchro/controleur'

function libelleStatut(s: EtatSynchro): string {
  switch (s.statut?.type) {
    case undefined:
    case 'synchro':
      return '🔄 Synchronisation…'
    case 'a-jour':
      return `✅ À jour (${new Date(s.statut.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })})`
    case 'hors-ligne':
      return s.enAttente
        ? '📴 Hors ligne : vos modifications sont gardées sur le téléphone et partiront au retour du réseau.'
        : '📴 Hors ligne : la liste reste utilisable, elle se remettra à jour au retour du réseau.'
    case 'erreur':
      return `⚠️ ${s.statut.message}`
  }
}

/** Connexion au compte commun du foyer et état de la synchro (écran Réglages). */
export function BlocSynchro() {
  const s = useSynchro()
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  const soumettre = async (ev: FormEvent) => {
    ev.preventDefault()
    setEnvoi(true)
    setErreur(await connecter(email, motDePasse))
    setEnvoi(false)
    setMotDePasse('')
  }

  return (
    <div className="bloc">
      <h2>Synchronisation entre téléphones</h2>
      {!s.configuree ? (
        <p className="texte-doux" style={{ marginBottom: 0 }}>
          Pas encore branchée : les données restent sur cet appareil. La mise en place est décrite dans le guide de mise en
          ligne.
        </p>
      ) : !s.pret ? (
        <p className="texte-doux" style={{ marginBottom: 0 }}>
          Vérification du compte…
        </p>
      ) : s.email === null ? (
        <>
          <p className="texte-doux">
            Connectez-vous avec le compte commun du foyer, le même sur chaque téléphone : menus, liste de courses, notes et
            réglages seront partagés en temps réel. Les données de ce téléphone sont gardées et réunies avec celles du compte.
          </p>
          <form className="formulaire" onSubmit={soumettre}>
            <input
              className="champ"
              type="email"
              autoComplete="username"
              placeholder="Email du compte commun"
              aria-label="Email du compte commun"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              className="champ"
              type="password"
              autoComplete="current-password"
              placeholder="Mot de passe"
              aria-label="Mot de passe"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
            />
            <button className="btn large" disabled={envoi || !email.trim() || !motDePasse}>
              {envoi ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
          {erreur && (
            <div className="alerte" role="alert">
              {erreur}
            </div>
          )}
        </>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>
            Compte : <strong>{s.email}</strong>
          </p>
          <p className="texte-doux" role="status">
            {libelleStatut(s)}
          </p>
          <div className="rangee-boutons">
            <button className="btn secondaire" onClick={synchroniserMaintenant}>
              Synchroniser maintenant
            </button>
            <button
              className="btn secondaire"
              onClick={async () => {
                if (confirm('Déconnecter ce téléphone ? Ses données restent dessus, mais ne seront plus partagées.'))
                  setErreur(await deconnecter())
              }}
            >
              Se déconnecter
            </button>
          </div>
          {erreur && (
            <div className="alerte" role="alert">
              {erreur}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** Petit rappel en haut de la liste de courses quand des coches attendent le réseau. */
export function AvisHorsLigne() {
  const s = useSynchro()
  if (s.statut?.type !== 'hors-ligne' || !s.enAttente) return null
  return (
    <p className="texte-doux" role="status" style={{ margin: '6px 0 0', textAlign: 'center' }}>
      📴 Hors ligne : les coches seront partagées au retour du réseau.
    </p>
  )
}
