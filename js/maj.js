// Mises à jour : la nouvelle version, une fois téléchargée en entier, remplace l'ancienne au bon moment
// (jamais pendant une séance, un panneau ouvert ou une saisie).
import { ecrituresFinies } from './store.js';
import { couche } from './ui.js';

const LANCEMENT = 15000; // juste après l'ouverture, recharger ne dérange pas ; ensuite on attend que l'appli passe en fond
let depuis = Date.now();
let demandee = false;

const libre = () => couche.hidden
  && !/^#\/(seance|edition)$/.test(location.hash)
  && !document.activeElement?.matches('input, textarea, select')
  && (document.visibilityState === 'hidden' || Date.now() - depuis < LANCEMENT);

export async function suivreMisesAJour() {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  let controlee = !!sw.controller; // faux à la toute première visite : rien à recharger
  let reg = null;
  const passer = async () => {
    if (!libre() || !(await ecrituresFinies()) || !libre()) return;
    if (window.versionChangee) { location.reload(); return; } // déjà remplacée : cette page est encore l'ancienne
    if (!demandee && reg?.waiting && sw.controller) { demandee = true; reg.waiting.postMessage('maj'); }
  };
  sw.addEventListener('controllerchange', () => {
    if (controlee) window.versionChangee = true;
    controlee = true;
    passer();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { depuis = Date.now(); reg?.update().catch(() => {}); }
    passer();
  });
  try { reg = await sw.register('sw.js', { updateViaCache: 'none' }); } catch { return; }
  const suivre = (w) => w?.addEventListener('statechange', passer);
  suivre(reg.installing);
  reg.addEventListener('updatefound', () => suivre(reg.installing));
  passer();
}
