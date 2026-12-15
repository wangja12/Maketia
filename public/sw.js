// Maketia hors ligne. Garde une copie des pages d'accès déjà ouvertes (merci, mes-achats, formation)
// et des fichiers déjà téléchargés : sans réseau, l'acheteur retrouve ce qu'il a déjà ouvert.
// Rien d'autre n'est gardé (pas d'espace créateur, pas de paiement, pas de pages de vente).
const VERSION = "mk-v1";
const PAGES = `${VERSION}-pages`;
const FILES = `${VERSION}-fichiers`;
const STATIC = `${VERSION}-statique`;
const MAX_FILE = 60 * 1024 * 1024;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add(new Request("/hors-ligne", { cache: "reload" }))).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const isAccessPage = (p) => p.startsWith("/merci/") || p === "/mes-achats" || p.startsWith("/formation/");

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Fichiers statiques de Next : on garde la copie, ils ne changent pas.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pwa/")) {
    e.respondWith(caches.open(STATIC).then(async (c) => (await c.match(req)) || fetch(req).then((r) => (r.ok && c.put(req, r.clone()), r))));
    return;
  }

  // Fichier acheté : réseau d'abord ; la copie gardée sert si le réseau manque (même lien que sur la page gardée).
  if (url.pathname.startsWith("/api/download/")) {
    e.respondWith(
      fetch(req)
        .then(async (r) => {
          const size = Number(r.headers.get("content-length") || 0);
          if (r.ok && r.status === 200 && (!size || size <= MAX_FILE)) {
            const c = await caches.open(FILES);
            await c.put(req, r.clone()).catch(() => {});
          }
          return r;
        })
        .catch(async () => (await caches.match(req)) || new Response("Ce fichier n'a pas encore été téléchargé sur ce téléphone.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })),
    );
    return;
  }

  // Pages d'accès : réseau d'abord, copie si hors ligne.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(async (r) => {
          if (r.ok && isAccessPage(url.pathname)) {
            const c = await caches.open(PAGES);
            await c.put(req, r.clone()).catch(() => {});
          }
          return r;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match("/hors-ligne")) || Response.error()),
    );
  }
});
