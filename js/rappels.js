// Rappels dans l'appli : un titre, un écran, un moment, des jours, une répétition. Rien ne s'affiche hors de l'appli, ni son ni vibration.
// Calculs seulement : l'affichage est dans ecrans/rappels.js. Lire ne change rien ; seuls « C'est bon » et « Plus tard » écrivent.
//
// etat.rappels = { liste: [r] }
// r = { id, titre, ecran, moment: { type, v }, splits: [ids] (vide = tous), jours: [0…6] (lundi = 0), repete, toutes, max, snooze, pause,
//       vu: { cle, n, dernier, plusTard, fini } }
import * as S from './store.js';
import { aujourdhui, bilan, uid } from './calc.js';

export const ECRANS = { accueil: 'Accueil', programme: 'Programme', seance: 'Séance (split lancé)', salle: 'Salle', carnet: 'Carnet', nutrition: 'Nutrition' };
/** Moments, seulement pour l'écran Séance. */
export const MOMENTS = { debut: "D'emblée", pct: 'À x % de la séance', apres: 'x min après le début', avantFin: 'x min avant la fin estimée' };
export const REPETES = {
  une: 'Une seule fois', jour: 'Une fois par jour', semaine: 'Une fois par semaine', seance: 'Une fois par séance', minutes: 'Toutes les x minutes',
};
/** Répétitions proposées selon l'écran. */
export const repetesPour = (ecran) => (ecran === 'seance' ? ['seance', 'minutes', 'jour', 'une'] : ['jour', 'minutes', 'semaine', 'une']);

export const liste = () => S.get().rappels?.liste || [];
export const rappel = (id) => liste().find((r) => r.id === id);
export const actifs = () => liste().filter((r) => !r.pause && !r.vu?.fini);

export function enregistrer(r) {
  const e = S.get();
  e.rappels ||= { liste: [] };
  if (!r.id) { r.id = uid('r'); e.rappels.liste.push(r); }
  S.enregistrer();
  return r;
}
export function supprimer(id) { S.get().rappels.liste = liste().filter((r) => r.id !== id); S.enregistrer(); }
export function basculerPause(r) { r.pause = !r.pause; S.enregistrer(); }
/** Un rappel « une seule fois » déjà vu repart de zéro. */
export function reactiver(r) { delete r.vu; r.pause = false; S.enregistrer(); }

/** L'écran affiché, d'après l'adresse. La séance ne compte que lancée (chrono parti), pas seulement ouverte. */
export function ecranDe(h, seance = S.seanceEnCours()) {
  if (h === '#/' || h === '') return 'accueil';
  if (/^#\/p\//.test(h)) return 'programme';
  if (h === '#/seance') return seance?.debut ? 'seance' : null;
  if (/^#\/salles?(\/|$)/.test(h) || h === '#/reperes') return 'salle';
  if (h === '#/carnet') return 'carnet';
  if (/^#\/nutrition$/.test(h)) return 'nutrition';
  return null;
}

/** Durée estimée d'une séance de ce split, en secondes : ses 5 dernières séances chronométrées, sinon la moyenne du programme, sinon une heure. */
export function dureeEstimee(programmeId, splitId) {
  const l = S.seancesDe(programmeId).filter((x) => x.fin && !S.horsTiming(x));
  const d = (v) => v.map((x) => bilan(x).dureeSec).filter((x) => x > 0);
  const du = d(l.filter((x) => x.splitId === splitId).slice(-5));
  if (du.length) return { sec: du.reduce((a, b) => a + b, 0) / du.length, source: 'split' };
  const p = S.programme(programmeId), m = p && S.bilanProgramme(p).dureeMoyenne;
  if (m) return { sec: m, source: 'programme' };
  return { sec: 3600, source: 'defaut' };
}

const lundiDe = (iso) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const jourSemaine = (iso) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;

/** Clé de la période en cours : à chaque nouvelle période, le compte repart de zéro. */
function cle(r, seance, auj) {
  if (r.repete === 'une') return 'toujours';
  if (r.repete === 'semaine') return lundiDe(auj);
  if (r.ecran === 'seance' && (r.repete === 'seance' || r.repete === 'minutes')) return seance.id;
  return auj;
}

/** Secondes de séance (pauses ôtées) à partir desquelles le rappel peut paraître. */
function seuil(r, seance) {
  const v = Math.max(0, +r.moment?.v || 0);
  switch (r.moment?.type) {
    case 'pct': return (dureeEstimee(seance.programmeId, seance.splitId).sec * Math.min(100, v)) / 100;
    case 'apres': return v * 60;
    case 'avantFin': return Math.max(0, dureeEstimee(seance.programmeId, seance.splitId).sec - v * 60);
    default: return 0;
  }
}

/** Le rappel doit-il paraître maintenant sur cet écran ? */
export function du(r, ecran, maintenant = Date.now(), seance = S.seanceEnCours()) {
  if (r.pause || r.vu?.fini || r.ecran !== ecran) return false;
  const auj = aujourdhui();
  if (r.jours?.length && !r.jours.includes(jourSemaine(auj))) return false;
  if (ecran === 'seance') {
    if (!seance?.debut || (r.splits?.length && !r.splits.includes(seance.splitId))) return false;
    if (bilan(seance).dureeSec < seuil(r, seance)) return false;
  }
  const k = cle(r, seance, auj), vu = r.vu?.cle === k ? r.vu : null;
  if (vu?.plusTard && maintenant < vu.plusTard) return false;
  if (r.repete !== 'minutes') return !vu?.n;
  if ((vu?.n || 0) >= Math.max(1, +r.max || 1)) return false;
  return !vu?.dernier || maintenant >= vu.dernier + Math.max(1, +r.toutes || 1) * 60000;
}

/** Le premier rappel à montrer sur cet écran, ou rien. */
export const aMontrer = (ecran, maintenant = Date.now()) => (ecran ? actifs().find((r) => du(r, ecran, maintenant)) : null);

function periode(r) {
  const k = cle(r, S.seanceEnCours(), aujourdhui());
  if (r.vu?.cle !== k) r.vu = { cle: k, n: 0 };
  return r.vu;
}
/** « C'est bon » : fait pour cette fois ; il reviendra si c'est prévu. */
export function fait(r, maintenant = Date.now()) {
  const v = periode(r);
  v.n += 1; v.dernier = maintenant; delete v.plusTard;
  if (r.repete === 'une') v.fini = true;
  S.enregistrer();
}
/** « Plus tard » : revient après le snooze, sur le même écran. */
export function plusTard(r, maintenant = Date.now()) {
  periode(r).plusTard = maintenant + Math.max(1, +r.snooze || 10) * 60000;
  S.enregistrer();
}

const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
/** « Séance · à 5 % · une fois par séance · L M V » */
export function resume(r) {
  const m = r.ecran === 'seance' ? { debut: "d'emblée", pct: `à ${r.moment.v} %`, apres: `${r.moment.v} min après le début`, avantFin: `${r.moment.v} min avant la fin` }[r.moment?.type || 'debut'] : null;
  const rep = r.repete === 'minutes' ? `toutes les ${r.toutes} min, ${r.max} fois au plus` : REPETES[r.repete].toLowerCase();
  const j = !r.jours?.length || r.jours.length === 7 ? 'tous les jours' : r.jours.slice().sort().map((i) => JOURS[i]).join(' ');
  return [ECRANS[r.ecran].replace(' (split lancé)', ''), m, rep, j].filter(Boolean).join(' · ');
}
