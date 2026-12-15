// Service worker : garde une copie de l'appli sur le téléphone pour qu'elle s'ouvre sans réseau (au magasin).
// - La page : réseau d'abord (pour avoir la dernière version), copie si pas de réseau ou réseau trop lent.
// - Les fichiers du dossier assets/ (leur nom change à chaque version) : copie d'abord.
// - Les autres fichiers (icônes, manifeste) : copie tout de suite, mise à jour en arrière-plan.
// Les échanges avec Supabase (autre adresse) ne passent pas par ici.

const CACHE = 'menus-courses-v1'
const PAGE = new URL('./', self.location).href
const ATTENTE_RESEAU_MS = 3000
const MAX_FICHIERS = 60

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['./', './manifest.webmanifest', './favicon.svg', './icone-192.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches
      .keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (ev) => {
  const req = ev.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  if (req.mode === 'navigate') ev.respondWith(page(req))
  else if (new URL(req.url).pathname.includes('/assets/')) ev.respondWith(copieDabord(req))
  else ev.respondWith(copiePuisMiseAJour(req, ev))
})

async function page(req) {
  const cache = await caches.open(CACHE)
  const reseau = fetch(req).then(async (rep) => {
    if (rep.ok) await cache.put(PAGE, rep.clone())
    return rep
  })
  const delai = new Promise((resolve) => setTimeout(resolve, ATTENTE_RESEAU_MS))
  try {
    const rep = await Promise.race([reseau, delai.then(() => null)])
    if (rep) return rep
  } catch {
    // pas de réseau : on prend la copie
  }
  const copie = await cache.match(PAGE)
  return copie ?? reseau
}

async function copieDabord(req) {
  const cache = await caches.open(CACHE)
  const copie = await cache.match(req)
  if (copie) return copie
  const rep = await fetch(req)
  if (rep.ok) {
    await cache.put(req, rep.clone())
    await limiter(cache)
  }
  return rep
}

async function copiePuisMiseAJour(req, ev) {
  const cache = await caches.open(CACHE)
  const copie = await cache.match(req)
  const reseau = fetch(req).then(async (rep) => {
    if (rep.ok) await cache.put(req, rep.clone())
    return rep
  })
  if (copie) {
    ev.waitUntil(reseau.catch(() => undefined))
    return copie
  }
  return reseau
}

/** Supprime les plus anciens fichiers (versions précédentes de l'appli) au-delà de MAX_FICHIERS. */
async function limiter(cache) {
  const cles = await cache.keys()
  const anciens = cles.filter((r) => r.url.includes('/assets/')).slice(0, Math.max(0, cles.length - MAX_FICHIERS))
  await Promise.all(anciens.map((r) => cache.delete(r)))
}
