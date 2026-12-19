// Tout réunir, jour par jour : séances, nuits, journées, blessures, maladies. Aucun affichage ici, aucune écriture.
import { aujourdhui } from './calc.js';
import * as M from './maladies.js';
import * as Q from './quotidien.js';
import * as S from './store.js';

const decaler = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return aujourdhui(d); };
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

/** Les jours d'une période : [{ date, futur, type, nuit, journee, seances, libres, blessures, maladies, poussees }]. */
export function jours(de, a) {
  const auj = aujourdhui();
  const { seances, libres } = S.activiteEntre(de, a);
  const par = (l) => { const m = new Map(); for (const x of l) { if (!m.has(x.date)) m.set(x.date, []); m.get(x.date).push(x); } return m; };
  const ps = par(seances), pl = par(libres);
  const mal = M.maladies().map((m) => ({ m, periodes: M.periodes(m) }));
  return dates(de, a).map((date) => {
    const futur = date > auj;
    return {
      date, futur, type: Q.typeJour(date), nuit: Q.lire('nuit', date), journee: Q.lire('journee', date),
      seances: ps.get(date) || [], libres: pl.get(date) || [],
      blessures: futur ? [] : S.blessures().map((b) => ({ b, ...blessureLe(b, date) })).filter((x) => x.v != null),
      maladies: futur ? [] : mal.map(({ m, periodes }) => ({ m, etat: periodes.find((p) => p.de <= date && date <= p.a)?.etat })).filter((x) => x.etat),
      poussees: futur ? [] : M.longcours().flatMap((c) => c.poussees.filter((p) => p.debut <= date && date <= (p.fin || auj)).map((p) => ({ c, p }))),
    };
  });
}

/** Forme du jour : celle de la journée, à défaut celle du réveil. Même règle pour l'humeur. */
export const duJour = (j, cle) => j.journee?.[cle] ?? j.nuit?.[cle] ?? null;
export const douleur = (j) => { const l = j.blessures.filter((x) => x.v > 0); return l.length ? Math.max(...l.map((x) => x.v)) : null; };
export const etatMaladie = (j) => (j.maladies.some((x) => x.etat === 'malade') ? 'malade' : j.maladies.length ? 'convalescence' : null);

/** Première date où quelque chose est noté. */
export function premiereDate() {
  const l = [...S.get().seances.map((s) => s.date), ...(S.get().activites || []).map((x) => x.date), ...Object.keys(Q.quotidien().jours),
    ...S.blessures().map((b) => b.debut), ...M.maladies().map(M.debutDe), ...M.longcours().flatMap((c) => c.poussees.map((p) => p.debut))].filter(Boolean).sort();
  return l[0] || aujourdhui();
}

/** Bilan d'une liste de jours, pour l'année. */
export function bilan(l) {
  const n = (f) => l.filter(f).length;
  return {
    seances: l.reduce((t, j) => t + j.seances.length, 0), libres: l.reduce((t, j) => t + j.libres.length, 0),
    douleur: n((j) => douleur(j) != null), malade: n((j) => etatMaladie(j) === 'malade'), convalescence: n((j) => etatMaladie(j) === 'convalescence'),
    blessures: S.blessures().map((b) => {
      const v = l.map((j) => j.blessures.find((x) => x.b === b)).filter(Boolean);
      return { b, jours: v.filter((x) => x.v > 0).length, pic: v.length ? Math.max(...v.map((x) => x.v)) : 0, recidives: (b.periodes || []).filter((p) => p.reprise).length, vu: v.length > 0 };
    }).filter((x) => x.vu),
    maladies: M.maladies().map((m) => ({ m, malade: n((j) => j.maladies.some((x) => x.m === m && x.etat === 'malade')), convalescence: n((j) => j.maladies.some((x) => x.m === m && x.etat === 'convalescence')) })).filter((x) => x.malade || x.convalescence),
  };
}
