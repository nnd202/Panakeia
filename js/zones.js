// Zones du corps : elles rassemblent des suivis de blessure sans rien fusionner. Aucun affichage ici.
// etat.sante.zones = [{ id, nom }] ; un suivi y appartient par b.zone. Défaire une zone ne touche à aucun suivi.
// Description d'une douleur (facultative) : b.details = { ou, sensations: [], reveille: [], avis }
import { aujourdhui, uid } from './calc.js';
import { blessures, enregistrer, sante } from './store.js';

export const SENSATIONS = ['Point précis', 'Diffuse', 'Barre', 'Tiraillement', 'Crampe', 'Brûlure', 'Élancement', 'Fourmillements', 'Se propage'];
export const REVEILLE = ['Assis', 'Debout', 'Marche', 'Course', 'Escaliers', 'Flexion', 'Étirement', 'Appui dessus', 'La nuit'];
export const AVIS = { contracture: 'Contracture', muscle: 'Muscle, autre', tendon: 'Tendon', articulation: 'Articulation', nerf: 'Nerf', inconnu: 'Je ne sais pas' };

export const decaler = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return aujourdhui(d); };
/** Toutes les dates de « de » à « a », comprises. */
export function dates(de, a) { const l = []; for (let d = de; d <= a; d = decaler(d, 1)) l.push(d); return l; }

/**
 * Blessure un jour donné : null hors suivi, sinon { v, note, repos }.
 * Jour noté : l'intensité la plus forte du jour. Entre deux points : la dernière notée. Entre deux épisodes : repos, 0.
 */
export function blessureLe(b, iso) {
  if (iso < b.debut || iso > (b.fin || aujourdhui())) return null;
  const duJour = b.points.filter((x) => x.date === iso);
  if (duJour.length) return { v: Math.max(...duJour.map((x) => x.intensite)), note: true, repos: false };
  const der = b.points.filter((x) => x.date < iso).at(-1);
  if (!der) return null;
  const repos = (b.periodes || []).some((p) => p.fermeture === der.id);
  return { v: repos ? 0 : der.intensite, note: false, repos };
}

export const suivis = (z) => blessures().filter((b) => b.zone === z.id).sort((a, b) => a.debut.localeCompare(b.debut));
/** Les zones qui contiennent encore au moins un suivi. */
export const zones = () => (sante().zones || []).filter((z) => blessures().some((b) => b.zone === z.id));
export const zone = (id) => zones().find((z) => z.id === id) || null;

/** Crée ou modifie une zone : exactement les suivis donnés en font partie. */
export function enregistrerZone({ id, nom, membres }) {
  const l = (sante().zones ||= []);
  let z = l.find((x) => x.id === id);
  if (z) z.nom = nom; else { z = { id: uid('zn'), nom }; l.push(z); }
  for (const b of blessures()) { if (membres.includes(b.id)) b.zone = z.id; else if (b.zone === z.id) delete b.zone; }
  nettoyer();
  enregistrer();
  return z;
}
export function defaireZone(id) { for (const b of blessures()) if (b.zone === id) delete b.zone; nettoyer(); enregistrer(); }
function nettoyer() { const s = sante(); s.zones = (s.zones || []).filter((z) => blessures().some((b) => b.zone === z.id)); }

export function decrire(b, details) {
  const d = Object.fromEntries(Object.entries(details).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
  if (Object.keys(d).length) b.details = d; else delete b.details;
  enregistrer();
}

/**
 * Épisodes et coupures d'un ou plusieurs suivis, jour par jour : un épisode = des jours de douleur qui se suivent.
 * Rend { episodes: [{ de, a, jours }], coupures: [{ de, a, jours }], jours, pic }. Vaut aussi pour les récidives d'un même suivi.
 */
export function histoire(l) {
  const r = { episodes: [], coupures: [], jours: 0, pic: 0 };
  if (!l.length) return r;
  const fin = l.some((b) => !b.fin) ? aujourdhui() : l.map((b) => b.fin).sort().at(-1);
  let ep = null, trou = null;
  for (const d of dates(l.map((b) => b.debut).sort()[0], fin)) {
    const v = Math.max(0, ...l.map((b) => blessureLe(b, d)?.v || 0));
    r.pic = Math.max(r.pic, v);
    if (v > 0) {
      r.jours += 1;
      if (trou && r.episodes.length) r.coupures.push(trou);
      trou = null;
      if (ep) { ep.a = d; ep.jours += 1; } else { ep = { de: d, a: d, jours: 1 }; r.episodes.push(ep); }
    } else { ep = null; if (trou) { trou.a = d; trou.jours += 1; } else trou = { de: d, a: d, jours: 1 }; }
  }
  return r;
}

/** Ce qui se regarde d'un bloc : chaque zone, puis les suivis seuls. [{ id, nom, zone, l }] */
export const groupes = () => [...zones().map((z) => ({ id: z.id, nom: z.nom, zone: true, l: suivis(z) })), ...blessures().filter((b) => !zone(b.zone)).map((b) => ({ id: b.id, nom: b.nom, zone: false, l: [b] }))]
  .sort((a, b) => a.l[0].debut.localeCompare(b.l[0].debut));
