// Réseau d'abord, cache en secours. Tout nouveau fichier doit être ajouté à CORE
// (node tools/check.mjs le contrôle).
// L'adresse nnd202.github.io est partagée par plusieurs applis : on ne touche qu'aux copies « panakeia- ».
const PREFIXE = 'panakeia-';
const CACHE = `${PREFIXE}v2`;
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/calc.js',
  'js/contaminants.js',
  'js/couleurs.js',
  'js/documents.js',
  'js/export.js',
  'js/glisser.js',
  'js/graph.js',
  'js/historique.js',
  'js/icones.js',
  'js/importer.js',
  'js/navigation.js',
  'js/nutriments.js',
  'js/pdf.js',
  'js/routine.js',
  'js/stats.js',
  'js/stockage.js',
  'js/store.js',
  'js/tension.js',
  'js/ui.js',
  'js/ecrans/accueil.js',
  'js/ecrans/activites.js',
  'js/ecrans/blessures.js',
  'js/ecrans/calendrier.js',
  'js/ecrans/carnet.js',
  'js/ecrans/corps.js',
  'js/ecrans/exos.js',
  'js/ecrans/liens.js',
  'js/ecrans/muscles.js',
  'js/ecrans/nutrition.js',
  'js/ecrans/programme.js',
  'js/ecrans/programmes.js',
  'js/ecrans/reglages.js',
  'js/ecrans/routine.js',
  'js/ecrans/salle.js',
  'js/ecrans/sauvegarde.js',
  'js/ecrans/seance.js',
  'js/ecrans/split.js',
  'js/ecrans/stats.js',
  'js/ecrans/tension.js',
  'data/aliments.json',
  'data/contaminants.json',
  'icons/apple-touch-icon.png',
  'icons/figure.webp',
  'icons/icon-192.png',
  'icons/olivier.webp',
  'icons/icon-512.png',
  'icons/icon-64.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith(PREFIXE) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Une autre appli du site a pu vider nos copies : on remet ce qui manque, sans bloquer l'ouverture. */
async function completer() {
  const c = await caches.open(CACHE);
  const la = new Set((await c.keys()).map((r) => r.url));
  const manque = CORE.filter((f) => !la.has(new URL(f, self.registration.scope).href));
  if (manque.length) await c.addAll(manque);
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.waitUntil(completer().catch(() => {}));
  // Réseau d'abord, mais pas plus de 4 s : au-delà (réseau très faible), on répond avec le cache
  // et le téléchargement continue en fond pour mettre le cache à jour la fois suivante.
  const duCache = async () => {
    const c = await caches.open(CACHE);
    return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? c.match('index.html') : undefined);
  };
  const reseau = fetch(e.request).then((rep) => {
    if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then((c) => c.put(e.request, copie)); }
    return rep;
  });
  e.waitUntil(reseau.catch(() => {}));
  e.respondWith(new Promise((ok) => {
    let fini = false;
    const t = setTimeout(() => duCache().then((r) => { if (!fini && r) { fini = true; ok(r); } }), 4000);
    reseau.then((rep) => { if (!fini) { fini = true; clearTimeout(t); ok(rep); } })
      .catch(() => { clearTimeout(t); duCache().then((r) => { if (!fini) { fini = true; ok(r || Response.error()); } }); });
  }));
});
