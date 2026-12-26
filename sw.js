// Une version = une copie complète de l'appli, servie telle quelle : jamais un mélange d'anciens et de nouveaux fichiers.
// La version suivante se télécharge en entier à côté, puis prend la place d'un coup (voir js/maj.js). Tout nouveau fichier doit être ajouté à CORE
// (node tools/check.mjs le contrôle).
// L'adresse nnd202.github.io est partagée par plusieurs applis : on ne touche qu'aux copies « panakeia- ».
const PREFIXE = 'panakeia-';
const CACHE = `${PREFIXE}v19`;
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
  'js/echelle.js',
  'js/ensemble.js',
  'js/maladies.js',
  'js/navigation.js',
  'js/nutriments.js',
  'js/pdf.js',
  'js/quotidien.js',
  'js/reperes.js',
  'js/rappels.js',
  'js/vaccins.js',
  'js/routine.js',
  'js/stats.js',
  'js/stockage.js',
  'js/store.js',
  'js/tension.js',
  'js/ui.js',
  'js/maj.js',
  'js/zones.js',
  'js/ecrans/accueil.js',
  'js/ecrans/activites.js',
  'js/ecrans/blessures.js',
  'js/ecrans/calendrier.js',
  'js/ecrans/carnet.js',
  'js/ecrans/corps.js',
  'js/ecrans/exos.js',
  'js/ecrans/liens.js',
  'js/ecrans/ensemble.js',
  'js/ecrans/maladies.js',
  'js/ecrans/muscles.js',
  'js/ecrans/nutrition.js',
  'js/ecrans/programme.js',
  'js/ecrans/programmes.js',
  'js/ecrans/quotidien.js',
  'js/ecrans/reglages.js',
  'js/ecrans/reperes.js',
  'js/ecrans/rappels.js',
  'js/ecrans/vaccins.js',
  'js/ecrans/routine.js',
  'js/ecrans/salle.js',
  'js/ecrans/sauvegarde.js',
  'js/ecrans/seance.js',
  'js/ecrans/split.js',
  'js/ecrans/stats.js',
  'js/ecrans/tension.js',
  'js/ecrans/zones.js',
  'data/aliments.json',
  'data/contaminants.json',
  'icons/apple-touch-icon.png',
  'icons/figure.webp',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-64.png',
  'icons/icon-maskable-512.png',
];

// Les versions 1 et 2 pouvaient mélanger leurs fichiers et rester blanches : on les remplace sans attendre.
const FRAGILES = /^panakeia-v[12]$/;
const fragile = async () => (await caches.keys()).some((k) => FRAGILES.test(k));

/** Télécharge toute l'appli, sans passer par le cache du navigateur (GitHub Pages y garde les fichiers 10 minutes). */
const telecharger = async () => (await caches.open(CACHE)).addAll(CORE.map((f) => new Request(f, { cache: 'reload' })));

self.addEventListener('install', (e) => {
  e.waitUntil(telecharger().then(fragile).then((f) => (f ? self.skipWaiting() : undefined)));
});

// L'appli dit quand elle peut être remplacée sans déranger.
self.addEventListener('message', (e) => { if (e.data === 'maj') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const f = await fragile();
    const cles = await caches.keys();
    await Promise.all(cles.filter((k) => k.startsWith(PREFIXE) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    // Sans attendre la fin : la page rechargée a elle-même besoin que l'activation soit terminée.
    if (f) self.clients.matchAll({ type: 'window' }).then((l) => l.forEach((c) => c.navigate(c.url).catch(() => {})));
  })());
});

/** Une autre appli du site a pu vider notre copie : on la refait en entier, sans bloquer l'ouverture. */
async function completer() {
  const la = new Set((await (await caches.open(CACHE)).keys()).map((r) => r.url));
  if (CORE.some((f) => !la.has(new URL(f, self.registration.scope).href))) await telecharger();
}

async function repondre(req) {
  const c = await caches.open(CACHE);
  const r = req.mode === 'navigate' ? await c.match('index.html') : await c.match(req, { ignoreSearch: true });
  return r || fetch(req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' }));
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.waitUntil(completer().catch(() => {}));
  e.respondWith(repondre(e.request));
});
