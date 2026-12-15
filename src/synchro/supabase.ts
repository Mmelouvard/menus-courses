import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Etat } from '../logique/etat'
import { ErreurReseau, type Serveur } from '../logique/synchro'

// Accès à Supabase. Ce module n'est chargé que si la synchro est configurée (fichier .env),
// pour ne pas alourdir l'appli sinon.

/** Table créée par supabase/schema.sql : une ligne par compte, avec toutes les données du foyer. */
const TABLE = 'foyers'

export function creerClient(url: string, cle: string): SupabaseClient {
  return createClient(url, cle)
}

const estReseau = (message: string) =>
  (typeof navigator !== 'undefined' && !navigator.onLine) || /fetch|network|load failed|timed? ?out/i.test(message)

/** Traduit une erreur de Supabase en message compréhensible. */
export function traduireErreur(e: { message: string; code?: string }): Error {
  if (estReseau(e.message)) return new ErreurReseau('Pas de réseau ou serveur injoignable.')
  if (e.code === 'PGRST205' || e.code === '42P01')
    return new Error('La table « foyers » n’existe pas dans Supabase : lancez le script supabase/schema.sql.')
  if (e.code === '42501') return new Error('Supabase refuse l’accès à la table « foyers » : relancez le script supabase/schema.sql.')
  if (/invalid login credentials/i.test(e.message)) return new Error('Email ou mot de passe incorrect.')
  if (/email not confirmed/i.test(e.message))
    return new Error('Compte pas encore confirmé : dans Supabase, recréez-le en cochant « Auto Confirm User ».')
  return new Error(e.message)
}

export function serveurSupabase(client: SupabaseClient, proprietaire: string): Serveur {
  return {
    async lire() {
      const { data, error } = await client.from(TABLE).select('donnees, version').eq('proprietaire', proprietaire).maybeSingle()
      if (error) throw traduireErreur(error)
      return data ? { etat: data.donnees as Etat, version: data.version as number } : null
    },

    async ecrire(etat, versionAttendue) {
      if (versionAttendue === null) {
        const { data, error } = await client.from(TABLE).insert({ proprietaire, donnees: etat, version: 1 }).select('version').single()
        if (error?.code === '23505') return { ok: false } // l'autre téléphone l'a créée juste avant
        if (error) throw traduireErreur(error)
        return { ok: true, version: data.version as number }
      }
      // N'écrit que si personne n'a écrit depuis la version lue (sinon aucune ligne modifiée).
      const { data, error } = await client
        .from(TABLE)
        .update({ donnees: etat, version: versionAttendue + 1, modifie_le: new Date().toISOString() })
        .eq('proprietaire', proprietaire)
        .eq('version', versionAttendue)
        .select('version')
      if (error) throw traduireErreur(error)
      return data.length > 0 ? { ok: true, version: data[0].version as number } : { ok: false }
    },

    ecouter(rappel) {
      const canal = client
        .channel(`foyer-${proprietaire}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `proprietaire=eq.${proprietaire}` }, (msg) =>
          rappel((msg.new as { version?: number } | undefined)?.version),
        )
        // À chaque (re)connexion du temps réel, on relit le serveur pour rattraper ce qui a pu être manqué.
        .subscribe((statut) => {
          if (statut === 'SUBSCRIBED') rappel()
        })
      return () => {
        void client.removeChannel(canal)
      }
    },
  }
}
