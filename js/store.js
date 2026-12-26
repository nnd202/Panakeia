// État de l'appli : lu une fois au lancement, gardé en mémoire, écrit sur l'appareil à chaque changement.
import { COULEURS_SPLITS } from './couleurs.js';
import { nouvelleSeance, aujourdhui, uid, bilan, definirPoids } from './calc.js';
import { FORMAT, ecarts, resumer } from './importer.js';
import { ouvrirStockage } from './stockage.js';

const CLE = 'etat';
const CLE_COPIE = 'copie'; // ce qu'il y avait avant le dernier import
let support = null;
let etat = vierge();
let aCopie = false;

/** Panakeia arrive vide : aucun programme de démonstration. */
export function vierge() {
  return { version: 1, programmes: [], seances: [], activites: [], encours: null, reglages: { antiVeille: false, couleur: 'C1' } };
}

/** Lit les données de l'appareil. Lève une erreur si elles existent mais sont illisibles : on n'écrit alors rien par-dessus. */
export async function demarrer(choisi) {
  support = choisi || await ouvrirStockage();
  const brut = await support.lire(CLE);
  aCopie = (await support.lire(CLE_COPIE)) != null;
  if (brut != null) etat = JSON.parse(brut);
  canal?.addEventListener('message', async (ev) => {
    if (ev.data !== 'ecrit' || enCours || attendue != null) return;
    const avant = saisies;
    const lu = await support.lire(CLE);
    if (saisies !== avant || lu == null) return; // une saisie pendant la relecture : elle prime
    etat = JSON.parse(lu);
    auChangement();
  });
}
export const texteBrut = () => support?.lire(CLE);

// Deux fenêtres ouvertes sur l'appli : celle qui n'a pas écrit relit, pour ne pas remettre d'anciennes données.
const canal = typeof BroadcastChannel === 'undefined' || typeof document === 'undefined' ? null : new BroadcastChannel('panakeia');
let auChangement = () => {};
export const surAutreFenetre = (f) => { auChangement = f; };

// Les écritures partent une par une ; si plusieurs changements arrivent pendant une écriture, seul le dernier état compte.
let saisies = 0; // nombre d'enregistrements demandés ici
let attendue = null;
let enCours = null;
let refusee = false;
let alerte = () => {};
export const surEcriture = (f) => { alerte = f; };

let suspendu = false; // pendant un import : rien ne s'écrit avant d'avoir tout vérifié

export function enregistrer() {
  if (suspendu) return;
  saisies += 1;
  attendue = JSON.stringify(etat);
  enCours ||= vider();
}
async function vider() {
  while (attendue != null) {
    const t = attendue;
    attendue = null;
    try {
      await support.ecrire(CLE, t);
      canal?.postMessage('ecrit');
      if (refusee) { refusee = false; alerte(true); }
    } catch (e) { refusee = true; console.error(e); alerte(false); }
  }
  enCours = null;
}
/** Attend que tout soit écrit. Renvoie false si la dernière écriture a été refusée. */
export async function ecrituresFinies() { while (enCours) await enCours; return !refusee; }

/** Anciennes formes de données, rangées une fois pour toutes (sans effet si c'est déjà fait). */
export function migrer() {
  // Une modification occupait autrefois la place de la séance en cours.
  if (etat.encours && etat.seances?.find((x) => x.id === etat.encours)?.edition) { etat.edition = etat.encours; etat.encours = null; }
  migrerReleves();
  migrerAffluence();
  migrerBlessures();
  // Version 8 : un repère n'est plus qu'un emoji ; les titres sont effacés des données.
  const titres = (etat.reperes?.types || []).filter((t) => 'titre' in t);
  if (titres.length) { titres.forEach((t) => delete t.titre); enregistrer(); }
  convertirNotes();
  if (etat.seances.length) salles();
}

/** Version 12 : note, forme et humeur passent de 0…10 à −5…+5, sans perte (5 devient 0). Une seule fois, marquée dans les données. */
function convertirNotes() {
  const q = etat.quotidien;
  if (!q || q.echelle === 2) return;
  for (const j of Object.values(q.jours || {})) for (const x of [j.nuit, j.journee]) for (const k of ['note', 'forme', 'humeur']) if (typeof x?.[k] === 'number') x[k] -= 5;
  q.echelle = 2;
  enregistrer();
}

/** Rien n'a encore été saisi ni importé. */
export const estVide = () => !etat.commence && !etat.programmes.length && !etat.seances.length;
export function commencerVide() { etat.commence = true; enregistrer(); }

export const get = () => etat;
export const programme = (id) => etat.programmes.find((p) => p.id === id);
export const programmeEnCours = () => etat.programmes.find((p) => p.statut === 'en-cours') || null;
export const seance = (id) => etat.seances.find((s) => s.id === id);
export const seanceEnCours = () => (etat.encours ? seance(etat.encours) : null);

export function seancesDe(programmeId) {
  return etat.seances
    .filter((s) => s.programmeId === programmeId && s.fin && s.id !== etat.encours)
    .sort((a, b) => (a.date + a.debut).localeCompare(b.date + b.debut));
}

export function derniereDuSplit(programmeId, splitId) {
  const l = seancesDe(programmeId).filter((s) => s.splitId === splitId);
  return l[l.length - 1] || null;
}

/** Séance terminée du même split juste avant s (pour comparer le tonnage). */
export function precedente(s) {
  const cle = (x) => x.date + (x.debut || '');
  const l = seancesDe(s.programmeId).filter((x) => x.splitId === s.splitId && x.id !== s.id && cle(x) < cle(s));
  return l[l.length - 1] || null;
}

/**
 * Séance hors timing : sa durée et celles de ses exercices n'entrent ni dans les moyennes
 * ni dans les estimations. Charges et tonnage comptent toujours.
 * Par défaut : hors timing si saisie après coup, sinon comptée.
 */
export const horsTiming = (s) => s.horsTiming ?? !!s.passee;

export function definirTiming(s, compte) {
  s.horsTiming = !compte;
  enregistrer();
}

/** Saisie sans minutage (séance du jour ou d'un autre jour) : pas de chrono, hors timing. */
export function saisieSansMinutage(s, date) {
  s.date = date;
  s.passee = true;
  s.horsTiming = true;
  s.debut = iso(date);
  s.fin = null;
  const p = programme(s.programmeId);
  if (p && (!p.debut || date < p.debut)) p.debut = date;
  enregistrer();
}

// --- Santé : tension et suivis de blessures ---------------------------------------------
// tension : [{ id, date, heure, sys, dia, pouls, irregulier, bras, contexte: [], note, serie }]
// blessures : [{ id, nom, debut, fin, note, points: [{ id, date, heure?, intensite, note, type? }], periodes }]
// Un suivi peut se fermer et se rouvrir (récidive de la même blessure) : periodes = [{ fermeture: id du point 0,
// reprise: id du point de reprise | null, sure: la date de reprise est connue }]. type : 'fermeture' | 'reprise'.
//   plusieurs points par jour possibles ; heure « HH:MM » (absente sur les points d'avant le 6 décembre 2026)

export function sante() {
  if (!etat.sante) etat.sante = { tension: [], blessures: [] };
  etat.sante.tension ||= []; etat.sante.blessures ||= [];
  return etat.sante;
}
const cleTension = (m) => m.date + m.heure;
export function tensions() { return sante().tension.slice().sort((a, b) => cleTension(a).localeCompare(cleTension(b))); }
export function enregistrerTension(m) {
  const l = sante().tension;
  const i = l.findIndex((x) => x.id === m.id);
  if (i >= 0) l[i] = m; else l.push(m);
  enregistrer();
}
export function supprimerTension(id) { const sa = sante(); sa.tension = sa.tension.filter((x) => x.id !== id); enregistrer(); }

/** Moment de la mesure : matin avant midi, soir à partir de 17 h, sinon journée. */
export const momentTension = (m) => (m.heure < '12:00' ? 'matin' : m.heure >= '17:00' ? 'soir' : 'journee');

/** Moyenne d'une liste de mesures (null si vide). */
export function moyenneTension(l) {
  if (!l.length) return null;
  const moy = (k) => { const v = l.map((x) => x[k]).filter((x) => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  return { sys: moy('sys'), dia: moy('dia'), pouls: moy('pouls'), n: l.length };
}

// --- Relevés 3/3/3 (règle des 3, HAS) -----------------------------------------------------
// Un relevé = 3 matins (avant petit-déjeuner et médicaments) + 3 soirs (avant le coucher), 3 mesures par bloc,
// sur des jours consécutifs : 18 mesures. Il peut commencer un soir (soirs J1–J3, matins J2–J4).
// Bloc manqué : on peut prolonger une fois d'un jour pour le remplacer (au plus un matin et un soir),
// sinon le relevé est terminé « incomplet » avec la moyenne des mesures faites.
// releves : [{ id, debut, parSoir, blocs: [{ date, moment, remplace? }], prolonge, statut: en-cours | complet | incomplet, fin }]
// Mesure de relevé : m.releve = id, m.bloc = 'AAAA-MM-JJ|matin' (date du bloc ; m.date reste la vraie date).
// Mesure isolée : sans m.releve ; m.symptomes = [] ; m.ancienne = true pour celles d'avant les relevés.

export const releves = () => (sante().releves ||= []);
export const releve = (id) => releves().find((r) => r.id === id);
export const releveEnCours = () => releves().find((r) => r.statut === 'en-cours') || null;
export const cleBloc = (b) => `${b.date}|${b.moment}`;
const plusJours = (iso, j) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + j); return aujourdhui(d); };
const ordreBloc = (a, b) => cleBloc(a).localeCompare(cleBloc(b)); // « matin » < « soir »

export function blocsInitiaux(debut, parSoir) {
  const l = [];
  for (let i = 0; i < 3; i++) {
    l.push({ date: plusJours(debut, i), moment: 'soir' });
    l.push({ date: plusJours(debut, parSoir ? i + 1 : i), moment: 'matin' });
  }
  return l.sort(ordreBloc);
}

export function commencerReleve(debut, parSoir) {
  const r = { id: uid('rv'), debut, parSoir: !!parSoir, blocs: blocsInitiaux(debut, parSoir), prolonge: false, statut: 'en-cours', fin: null };
  releves().push(r);
  enregistrer();
  return r;
}

export const mesuresReleve = (r) => tensions().filter((m) => m.releve === r.id);
export const mesuresBloc = (r, b) => mesuresReleve(r).filter((m) => m.bloc === cleBloc(b));
/** Mesures qui comptent : sans celles d'un bloc manqué puis remplacé. */
export function mesuresComptees(r) {
  const rempl = new Set(r.blocs.filter((b) => b.remplace).map(cleBloc));
  return mesuresReleve(r).filter((m) => !rempl.has(m.bloc));
}
export const mesuresIsolees = () => tensions().filter((m) => !m.releve);

/** Jour auquel se rattache un bloc maintenant : un soir mesuré avant 5 h compte pour la veille. */
export function jourDuBloc(moment, maintenant = new Date()) {
  const d = new Date(maintenant);
  if (moment === 'soir' && d.getHours() < 5) d.setDate(d.getDate() - 1);
  return aujourdhui(d);
}

/** État d'un bloc : fait, en-cours (entamé, encore ouvert), a-faire (ouvert), a-venir, manque. */
export function etatBloc(r, b, maintenant = new Date()) {
  const n = mesuresBloc(r, b).length;
  if (n >= 3) return { n, statut: 'fait' };
  if (b.remplace) return { n, statut: 'manque' };
  // Créneaux : le matin de 4 h à 14 h, le soir de 14 h à 5 h le lendemain (rattaché à la veille).
  const h = new Date(maintenant).getHours();
  const jour = jourDuBloc(b.moment, maintenant);
  if (b.date < jour) return { n, statut: 'manque' };
  if (b.date > jour) return { n, statut: 'a-venir' };
  if (b.moment === 'matin' && h >= 14) return { n, statut: 'manque' };
  if (b.moment === 'matin' && h < 4) return { n, statut: 'a-venir' };
  if (b.moment === 'soir' && h >= 5 && h < 14) return { n, statut: 'a-venir' };
  return { n, statut: n ? 'en-cours' : 'a-faire' };
}

/** Blocs qu'on peut mesurer maintenant (ouverts et pas finis). */
export const blocsOuverts = (r, maintenant = new Date()) => r.blocs.filter((b) => ['a-faire', 'en-cours'].includes(etatBloc(r, b, maintenant).statut));
export const blocsManques = (r, maintenant = new Date()) => r.blocs.filter((b) => !b.remplace && etatBloc(r, b, maintenant).statut === 'manque');

/** Prolonger d'un jour : possible une fois, si au plus un matin et un soir manqués. */
export function peutProlonger(r, maintenant = new Date()) {
  const m = blocsManques(r, maintenant);
  return !r.prolonge && m.length > 0 && m.filter((b) => b.moment === 'matin').length <= 1 && m.filter((b) => b.moment === 'soir').length <= 1;
}
export function prolongerReleve(r, maintenant = new Date()) {
  if (!peutProlonger(r, maintenant)) return false;
  for (const b of blocsManques(r, maintenant)) {
    b.remplace = true;
    // Le bloc de remplacement vient le lendemain du dernier bloc du même moment (un jour de plus au total).
    const dernier = r.blocs.filter((x) => x.moment === b.moment).reduce((a, x) => (x.date > a ? x.date : a), '');
    r.blocs.push({ date: plusJours(dernier, 1), moment: b.moment });
  }
  r.blocs.sort(ordreBloc);
  r.prolonge = true;
  enregistrer();
  return true;
}

/** Met le statut à jour : complet dès que tous les blocs à faire sont faits. */
export function majReleve(r) {
  if (r.statut !== 'en-cours') return r;
  if (r.blocs.filter((b) => !b.remplace).every((b) => mesuresBloc(r, b).length >= 3)) {
    r.statut = 'complet';
    r.fin = r.blocs.filter((b) => !b.remplace).reduce((a, b) => (b.date > a ? b.date : a), r.debut);
    enregistrer();
  }
  return r;
}
export function terminerReleve(r) {
  r.statut = 'incomplet';
  const ms = mesuresReleve(r);
  r.fin = ms.length ? ms.map((m) => m.bloc.split('|')[0]).sort().pop() : r.debut;
  enregistrer();
}
/** Supprime un relevé et ses mesures. */
export function supprimerReleve(id) {
  const sa = sante();
  sa.tension = sa.tension.filter((m) => m.releve !== id);
  sa.releves = releves().filter((r) => r.id !== id);
  enregistrer();
}

/** Mesures saisies avant les relevés : les séries qui forment 3 jours complets deviennent des relevés, le reste des mesures isolées. */
export function migrerReleves() {
  const sa = sante();
  if (sa.relevesMigres) return 0;
  const libres = sa.tension.filter((m) => !m.releve);
  const blocDe = (m) => {
    if (m.heure < '05:00') return { date: plusJours(m.date, -1), moment: 'soir' };
    if (m.heure < '12:00') return { date: m.date, moment: 'matin' };
    if (m.heure >= '17:00') return { date: m.date, moment: 'soir' };
    return null;
  };
  const parBloc = new Map();
  for (const m of libres.slice().sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure))) {
    const b = blocDe(m);
    if (!b) continue;
    const k = cleBloc(b);
    parBloc.set(k, [...(parBloc.get(k) || []), m]);
  }
  const plein = (b) => (parBloc.get(cleBloc(b)) || []).length >= 3;
  const dates = [...new Set([...parBloc.keys()].map((k) => k.split('|')[0]))].sort();
  const pris = new Set();
  let n = 0;
  for (const d of dates) {
    for (const parSoir of [false, true]) {
      const blocs = blocsInitiaux(d, parSoir);
      if (blocs.some((b) => pris.has(cleBloc(b)) || !plein(b))) continue;
      const r = { id: uid('rv'), debut: d, parSoir, blocs, prolonge: false, statut: 'complet', fin: blocs[blocs.length - 1].date, migre: true };
      for (const b of blocs) {
        pris.add(cleBloc(b));
        for (const m of parBloc.get(cleBloc(b)).slice(0, 3)) { m.releve = r.id; m.bloc = cleBloc(b); }
      }
      releves().push(r);
      n++;
      break;
    }
  }
  for (const m of sa.tension) if (!m.releve) m.ancienne = true;
  sa.relevesMigres = true;
  enregistrer();
  return n;
}

/** Bilan des 3 derniers jours mesurés (règle des 3) : global, matin, soir. */
export function bilanTension(nbJours = 3) {
  const l = tensions();
  const jours = [...new Set(l.map((m) => m.date))].slice(-nbJours);
  const dans = l.filter((m) => jours.includes(m.date));
  return {
    jours,
    global: moyenneTension(dans),
    matin: moyenneTension(dans.filter((m) => momentTension(m) === 'matin')),
    soir: moyenneTension(dans.filter((m) => momentTension(m) === 'soir')),
  };
}

export const blessures = () => sante().blessures;
export const blessure = (id) => blessures().find((b) => b.id === id);
export const blessuresActives = () => blessures().filter((b) => !b.fin);
export function ajouterBlessure(b) { blessures().push(b); enregistrer(); }
export function supprimerBlessure(id) { const sa = sante(); sa.blessures = sa.blessures.filter((b) => b.id !== id); enregistrer(); }
const cleTemps = (x) => `${x.date} ${x.heure || '12:00'}`;
const trierPoints = (b) => b.points.sort((x, y) => cleTemps(x).localeCompare(cleTemps(y)));
const hmPlus = (hm, min) => { const [h, m] = hm.split(':').map(Number); const t = Math.min(23 * 60 + 59, h * 60 + m + min); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

/** Migration (une fois) : un suivi terminé reçoit son point 0 de fermeture. */
export function migrerBlessures() {
  let fait = false;
  for (const b of blessures()) {
    if (b.periodes) continue;
    b.periodes = [];
    fait = true;
    if (!b.fin) continue;
    const der = b.points[b.points.length - 1];
    const heure = der && der.date === b.fin && der.heure ? hmPlus(der.heure, 1) : der && der.date === b.fin ? '23:00' : '12:00';
    const p = { id: uid('pt'), date: b.fin, heure, intensite: 0, note: '', type: 'fermeture' };
    b.points.push(p); trierPoints(b);
    b.periodes.push({ fermeture: p.id, reprise: null, sure: false });
  }
  if (fait) enregistrer();
}
/** « Je n'ai plus mal » : point 0 maintenant, période au repos ouverte. */
export function fermerBlessure(b, { date, heure }) {
  const p = { id: uid('pt'), date, heure, intensite: 0, note: '', type: 'fermeture' };
  b.points.push(p); trierPoints(b);
  (b.periodes ||= []).push({ fermeture: p.id, reprise: null, sure: false });
  b.fin = date;
  enregistrer();
}
/** Rouvrir : point de reprise (intensité au retour de la douleur), daté si connu. */
export function rouvrirBlessure(b, { date, heure, intensite, sure }) {
  const p = { id: uid('pt'), date, heure, intensite, note: '', type: 'reprise' };
  b.points.push(p); trierPoints(b);
  const per = (b.periodes ||= []).filter((x) => !x.reprise).pop();
  if (per) { per.reprise = p.id; per.sure = sure; }
  delete b.fin;
  enregistrer();
}
/** Période au repos passée (suivi rouvert avant que l'appli garde les fermetures). */
export function ajouterRepos(b, { fin, reprise, intensite, sure }) {
  const f = { id: uid('pt'), ...fin, intensite: 0, note: '', type: 'fermeture' };
  const r = { id: uid('pt'), ...reprise, intensite, note: '', type: 'reprise' };
  b.points.push(f, r); trierPoints(b);
  (b.periodes ||= []).push({ fermeture: f.id, reprise: r.id, sure });
  if (f.date < b.debut) b.debut = f.date;
  enregistrer();
}
/** Retirer un point : une fermeture emporte sa période, une reprise la laisse ouverte. */
export function retirerPointBlessure(b, id) {
  b.points = b.points.filter((x) => x.id !== id);
  b.periodes = (b.periodes || []).filter((x) => x.fermeture !== id);
  for (const x of b.periodes) if (x.reprise === id) { x.reprise = null; x.sure = false; }
  b.debut = b.points[0].date;
  enregistrer();
}
/**
 * Morceaux de la courbe : plein (douleur suivie), repos (0 entre fermeture et reprise connue, puis montée
 * verticale), incertain (reprise sans date sûre : pointillés). Rend [{ style, pts: [{ date, heure, y }] }].
 */
export function morceauxBlessure(b, finVue) {
  const pts = b.points;
  const per = new Map((b.periodes || []).map((x) => [x.fermeture, x]));
  const morceaux = [];
  let cour = { style: 'plein', pts: [] };
  const pousser = () => { if (cour.pts.length) morceaux.push(cour); };
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i];
    cour.pts.push(x);
    const p = per.get(x.id);
    if (!p) continue;
    pousser();
    const r = p.reprise ? pts.find((y) => y.id === p.reprise) : null;
    if (!r) { morceaux.push({ style: 'repos', pts: [x, { date: finVue, heure: '23:59', intensite: 0 }] }); cour = { style: 'plein', pts: [] }; i = pts.length; break; }
    const j = pts.indexOf(r);
    if (p.sure) morceaux.push({ style: 'repos', pts: [x, { date: r.date, heure: r.heure, intensite: 0, avant: true }] }, { style: 'plein', pts: [{ date: r.date, heure: r.heure, intensite: 0, avant: true }, r] });
    else morceaux.push({ style: 'incertain', pts: [x, r] });
    cour = { style: 'plein', pts: [r] };
    i = j;
  }
  pousser();
  return morceaux.filter((m) => m.pts.length > 1 || m.style === 'plein');
}
/** Ajoute ou remplace un point (même id). */
export function pointBlessure(b, point) {
  b.points = b.points.filter((x) => x.id !== point.id);
  b.points.push(point);
  b.points.sort((x, y) => `${x.date} ${x.heure || '12:00'}`.localeCompare(`${y.date} ${y.heure || '12:00'}`));
  if (point.date < b.debut) b.debut = point.date;
  enregistrer();
}

/** Toutes les séances terminées et activités libres entre deux dates, tous programmes confondus. */
export function activiteEntre(de, a) {
  const seances = etat.programmes.flatMap((p) => seancesDe(p.id).map((s) => ({ ...s, programmeNom: p.nom })))
    .filter((s) => s.date >= de && s.date <= a);
  const libres = activitesListe().filter((x) => x.date >= de && x.date <= a);
  return { seances, libres };
}

// --- Muscles : liste centrale ---------------------------------------------------------------
// Les exercices ne gardent que des identifiants : renommer un muscle le change partout.

const MUSCLES_DEFAUT = ['Pectoraux', 'Dorsaux', 'Haut du dos', 'Trapèzes', 'Deltoïdes avant', 'Deltoïdes latéraux', 'Deltoïdes arrière',
  'Biceps', 'Triceps', 'Avant-bras', 'Abdominaux', 'Obliques', 'Lombaires', 'Fessiers', 'Quadriceps', 'Ischio-jambiers',
  'Adducteurs', 'Abducteurs', 'Mollets', 'Tibial', 'Coiffe des rotateurs'];

export function muscles() {
  // Identifiants fixes et pas d'écriture : afficher un écran ne doit jamais écrire par-dessus une autre fenêtre.
  if (!etat.muscles) etat.muscles = MUSCLES_DEFAUT.map((nom, i) => ({ id: `m-base-${i}`, nom }));
  return etat.muscles;
}
export const muscle = (id) => muscles().find((m) => m.id === id);
export function ajouterMuscle(nom) {
  const l = muscles();
  const ex = l.find((m) => m.nom.toLowerCase() === nom.toLowerCase());
  if (ex) return ex;
  const m = { id: uid('m'), nom };
  l.push(m); enregistrer();
  return m;
}

/** Tous les exercices de l'état : modèles des splits, séances (en cours comprise), base d'exos. */
export function tousLesExos() {
  const l = [];
  for (const p of etat.programmes) for (const sp of p.splits) for (const b of sp.blocs) l.push(...b.exos);
  for (const s of etat.seances) for (const b of s.blocs) l.push(...b.exos);
  for (const i of idees().liste) l.push(...i.exos);
  return l;
}

export function supprimerMuscle(id) {
  etat.muscles = muscles().filter((m) => m.id !== id);
  for (const e of tousLesExos()) if (e.muscles) {
    e.muscles.p = (e.muscles.p || []).filter((x) => x !== id);
    e.muscles.s = (e.muscles.s || []).filter((x) => x !== id);
    if (!e.muscles.p.length && !e.muscles.s.length) delete e.muscles;
  }
  enregistrer();
}

/** Exercices de modèle (splits, base d'exos) portant le même nom, sauf celui-ci. */
export function homonymes(exo) {
  const cle = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const l = [];
  for (const p of etat.programmes) for (const sp of p.splits) for (const b of sp.blocs) l.push(...b.exos);
  for (const i of idees().liste) l.push(...i.exos);
  return l.filter((e) => e !== exo && e.id !== exo.id && cle(e.nom) === cle(exo.nom));
}

// --- Base d'idées d'exercices ---------------------------------------------------------

export function idees() {
  if (!etat.idees) etat.idees = { categories: [], liste: [] };
  etat.idees.notes ||= [];
  return etat.idees;
}
export const noteExo = (id) => idees().notes.find((n) => n.id === id);
export function enregistrerNote(n) {
  const l = idees().notes;
  const i = l.findIndex((x) => x.id === n.id);
  if (i >= 0) l[i] = n; else l.unshift(n);
  enregistrer();
}
export function supprimerNote(id) { const b = idees(); b.notes = b.notes.filter((n) => n.id !== id); enregistrer(); }
export const idee = (id) => idees().liste.find((i) => i.id === id);
export function ajouterIdee(i) { idees().liste.push(i); enregistrer(); }
export function supprimerIdee(id) { const b = idees(); b.liste = b.liste.filter((i) => i.id !== id); enregistrer(); }
/** Catégorie existante (même nom, sans tenir compte des majuscules) ou nouvelle. */
export function categorieIdee(nom) {
  const b = idees();
  const c = b.categories.find((x) => x.nom.toLowerCase() === nom.toLowerCase());
  if (c) return c;
  const n = { id: uid('c'), nom };
  b.categories.push(n);
  enregistrer();
  return n;
}
export function supprimerCategorie(id) {
  const b = idees();
  b.categories = b.categories.filter((c) => c.id !== id);
  b.liste.forEach((i) => { if (i.categorie === id) i.categorie = null; });
  enregistrer();
}

// Ouvre une séance sans lancer le temps : on peut l'ajuster avant de commencer.
export function ouvrir(programmeId, splitId) {
  const p = programme(programmeId);
  const split = p.splits.find((s) => s.id === splitId);
  const s = nouvelleSeance(p, split, derniereDuSplit(programmeId, splitId));
  s.debut = null;
  etat.seances.push(s);
  etat.encours = s.id;
  enregistrer();
  return s;
}

export function lancer(s) {
  if (s.debut) return;
  s.debut = new Date().toISOString();
  s.date = aujourdhui();
  const p = programme(s.programmeId);
  if (p && !p.debut) p.debut = s.date;
  enregistrer();
}

export function ordonnerSplits(programmeId, ids) {
  const p = programme(programmeId);
  p.splits.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  enregistrer();
}

/** La séance se ferme : les repères encore ouverts se ferment avec elle (finAuto). */
function fermerReperes(s) {
  const d = new Date(), hm = d.toTimeString().slice(0, 5);
  for (const n of etat.reperes?.notes || []) {
    if (n.seance !== s.id || !n.heure || n.fin) continue;
    const fin = n.date === aujourdhui(d) ? hm : '23:59'; // séance finie après minuit
    if (fin > n.heure) { n.fin = fin; n.finAuto = true; }
  }
}

export function terminer(s, { ressenti, note }) {
  if (s.edition) {
    // Modification d'une séance déjà terminée : les dates restent.
    delete s.edition;
    s.ressenti = ressenti; s.note = note || ''; s.chrono = null;
    etat.edition = null; delete etat.copieEdition;
    enregistrer();
    return;
  }
  if (!s.debut) lancer(s);
  // Séance saisie à une autre date : on garde les heures saisies.
  const pause = s.pauses?.[s.pauses.length - 1];
  if (pause && pause.a == null) pause.a = Date.now();
  if (!s.passee) s.fin = new Date().toISOString();
  else if (!s.fin) s.fin = s.debut;
  s.ressenti = ressenti;
  s.note = note || '';
  // La date prévue de ce split est consommée : la séance est faite.
  const p = programme(s.programmeId);
  const sp = p?.splits.find((x) => x.id === s.splitId);
  if (sp?.prevu) { sp.prevu = null; if (p.plan?.splits) delete p.plan.splits[sp.id]; }
  s.chrono = null;
  fermerReperes(s);
  etat.encours = null;
  enregistrer();
}

export function abandonner(s) {
  fermerReperes(s);
  etat.seances = etat.seances.filter((x) => x.id !== s.id);
  etat.encours = null;
  enregistrer();
}

export function supprimerSeance(id) {
  etat.seances = etat.seances.filter((x) => x.id !== id);
  if (etat.encours === id) etat.encours = null;
  enregistrer();
}

export function contenuSauvegarde() {
  return JSON.stringify({ appli: 'Panakeia', format: FORMAT, exporte: new Date().toISOString(), donnees: etat }, null, 2);
}

// --- Configuration --------------------------------------------------------------------

export function creerProgramme(nom) {
  const p = { id: uid('p'), nom, statut: etat.programmes.some((x) => x.statut === 'en-cours') ? 'preparation' : 'preparation', debut: null, fin: null, splits: [] };
  etat.programmes.push(p);
  enregistrer();
  return p;
}

export function supprimerProgramme(id) {
  etat.programmes = etat.programmes.filter((p) => p.id !== id);
  etat.seances = etat.seances.filter((x) => x.programmeId !== id);
  if (etat.encours && !seance(etat.encours)) etat.encours = null;
  enregistrer();
}

export function couleurLibre(p) {
  const prises = new Set(p.splits.map((s) => s.couleur));
  return COULEURS_SPLITS.find((c) => !prises.has(c)) || COULEURS_SPLITS[p.splits.length % COULEURS_SPLITS.length];
}

export function creerSplit(p, nom, couleur) {
  const sp = { id: uid('s'), nom, couleur: couleur || couleurLibre(p), blocs: [] };
  p.splits.push(sp);
  enregistrer();
  return sp;
}

export function supprimerSplit(p, splitId) {
  p.splits = p.splits.filter((s) => s.id !== splitId);
  enregistrer();
}

/** Bilan d'un programme : séances, jours, rythme, tonnage moyen, progression par split, repos, ressenti. */
export function bilanProgramme(p, jusqua = p.fin || aujourdhui()) {
  const l = seancesDe(p.id);
  const jours = p.debut ? Math.round((new Date(`${jusqua}T12:00:00`) - new Date(`${p.debut}T12:00:00`)) / 864e5) + 1 : 0;
  const bilans = l.map((x) => bilan(x));
  const tonnage = bilans.reduce((a, b) => a + b.tonnage, 0);
  const repos = bilans.filter((b) => b.nbRepos);
  const ressentis = l.filter((x) => x.ressenti).map((x) => x.ressenti);
  const parSplit = p.splits.map((sp) => {
    const ls = l.filter((x) => x.splitId === sp.id);
    if (!ls.length) return { split: sp, nb: 0 };
    const debut = bilan(ls[0]).tonnage, fin = bilan(ls[ls.length - 1]).tonnage;
    return { split: sp, nb: ls.length, debut, fin, evolution: debut ? (fin - debut) / debut : null };
  });
  return {
    seances: l.length, jours, tonnage, activites: activitesDe(p).length,
    parSemaine: jours ? ((l.length + activitesDe(p).length) / jours) * 7 : 0,
    moyenne: l.length ? tonnage / l.length : 0,
    dureeMoyenne: (() => { const t = l.map((x, i) => (horsTiming(x) ? null : bilans[i].dureeSec)).filter((x) => x != null); return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0; })(),
    reposMoyen: repos.length ? repos.reduce((a, b) => a + b.reposMoyen, 0) / repos.length : 0,
    reposPrevu: repos.length ? repos.reduce((a, b) => a + b.reposPrevuMoyen, 0) / repos.length : 0,
    ressenti: ressentis.length ? ressentis.reduce((a, b) => a + b, 0) / ressentis.length : null,
    parSplit,
  };
}

export const PROPRES = ['quotidien', 'maladies', 'longcours', 'reperes', 'rappels', 'profil', 'vaccins']; // ce qui n'existe que dans Panakeia
/**
 * Remplace tout par une sauvegarde lue (voir importer.js), puis vérifie : rien ne doit manquer par rapport au fichier,
 * et ce qui est relu sur l'appareil doit être identique. Au moindre écart, les données d'avant reviennent.
 * Renvoie le résumé de ce qui a été importé ; lève une erreur sinon.
 */
export async function importer({ origine, exporte, etat: recu }) {
  await ecrituresFinies();
  const avant = etat, aGarder = !estVide();
  const brutAvant = await support.lire(CLE);
  const copieAvant = await support.lire(CLE_COPIE);
  const fichier = JSON.parse(JSON.stringify(recu));
  // Le dernier export concerne cet appareil et cette appli, pas le fichier.
  const dernierExport = avant.reglages?.dernierExport;
  suspendu = true;
  try {
    etat = { version: 1, encours: null, reglages: { antiVeille: false }, activites: [], ...JSON.parse(JSON.stringify(recu)) };
    etat.reglages = { ...etat.reglages };
    if (dernierExport) etat.reglages.dernierExport = dernierExport; else delete etat.reglages.dernierExport;
    // Ce que Sport ne connaît pas (nuits, journées, types de jour, maladies, long cours) reste tel que noté ici.
    const ici = Object.fromEntries(origine === 'Sport' ? PROPRES.filter((k) => avant[k]).map((k) => [k, JSON.parse(JSON.stringify(avant[k]))]) : []);
    Object.assign(etat, ici);
    if (etat.encours && !seance(etat.encours)) etat.encours = null;
    if (etat.edition && !seance(etat.edition)) delete etat.edition;
    etat.importe = { de: origine, exporte, le: new Date().toISOString() };
    const manque = ecarts(fichier, etat, ['reglages.dernierExport', 'encours', 'edition', 'importe']);
    if (manque.length) throw new Error(`Différence avec le fichier : ${manque[0]}`);
    migrer();
    // Les rangements peuvent ajouter (point de fin d'une blessure), jamais retirer.
    const attendu = resumer({ ...fichier, ...ici }), obtenu = resumer(etat);
    const perdu = attendu.find((x, i) => (x.cle === 'points' ? obtenu[i].valeur < x.valeur : obtenu[i].valeur !== x.valeur));
    if (perdu) throw new Error(`Le compte n'y est pas : ${perdu.nom}`);
    if (aGarder && brutAvant != null) await support.ecrire(CLE_COPIE, brutAvant);
    const texte = JSON.stringify(etat);
    await support.ecrire(CLE, texte);
    if ((await support.lire(CLE)) !== texte) throw new Error('La relecture sur cet appareil est différente');
    if (aGarder) aCopie = true;
    canal?.postMessage('ecrit');
    return obtenu;
  } catch (e) {
    etat = avant;
    try {
      if (brutAvant != null) await support.ecrire(CLE, brutAvant); else await support.effacer(CLE);
      if (copieAvant != null) await support.ecrire(CLE_COPIE, copieAvant); else await support.effacer(CLE_COPIE);
    } catch { /* stockage plein : l'ancien contenu n'a pas été touché */ }
    throw e;
  } finally { suspendu = false; }
}

export const copieDisponible = () => aCopie;
/** Remet les données d'avant le dernier import. */
export async function annulerImport() {
  const t = await support.lire(CLE_COPIE);
  if (t == null) return false;
  etat = JSON.parse(t);
  migrer(); // la copie peut dater d'une version plus ancienne
  enregistrer();
  if (!(await ecrituresFinies())) return false;
  await support.effacer(CLE_COPIE);
  aCopie = false;
  return true;
}

/** Bascule : clôture le programme en cours (s'il y en a un) et démarre p à la date donnée. */
export function basculer(p, date) {
  const ancien = programmeEnCours();
  if (ancien && ancien !== p) { ancien.statut = 'termine'; ancien.fin = date; }
  p.statut = 'en-cours';
  p.debut = date;
  p.fin = null;
  enregistrer();
  return ancien;
}

export function rouvrir(p) {
  const actuel = programmeEnCours();
  if (actuel && actuel !== p) { actuel.statut = 'preparation'; }
  p.statut = 'en-cours';
  p.fin = null;
  enregistrer();
}

// --- Dates, activités libres, chronologie ----------------------------------------------

const iso = (date, heure) => (heure ? new Date(`${date}T${heure}:00`) : new Date(`${date}T12:00:00`)).toISOString();
export const heure = (isoTexte) => {
  if (!isoTexte) return '';
  const d = new Date(isoTexte);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Place une séance à une date (et des heures) choisies. */
export function dater(s, date, heureDebut, heureFin) {
  const terminee = !!s.fin;
  s.date = date;
  if (!terminee && date === aujourdhui() && !heureDebut) { s.passee = false; enregistrer(); return; }
  const dureeAvant = terminee && s.debut ? new Date(s.fin) - new Date(s.debut) : 0;
  s.passee = true;
  s.debut = iso(date, heureDebut);
  // Une séance antérieure au début du programme recule ce début.
  const p = programme(s.programmeId);
  if (p && (!p.debut || date < p.debut)) p.debut = date;
  if (heureFin) s.fin = new Date(Math.max(new Date(iso(date, heureFin)), new Date(s.debut))).toISOString();
  else if (terminee) s.fin = new Date(new Date(s.debut).getTime() + dureeAvant).toISOString();
  else s.fin = null;
  enregistrer();
}

const activitesListe = () => (etat.activites ||= []);
export const activite = (id) => activitesListe().find((a) => a.id === id);

/** Enregistre une activité ; une activité libre prévue ce jour-là au calendrier est alors faite : on la retire.
 * Rend le nom de ce qui a été retiré, ou rien. */
export function enregistrerActivite(a) {
  const l = activitesListe();
  const avant = a.id ? a.dateLiberee : null;
  if (!a.id) { a.id = uid('a'); l.push(a); }
  let libere = null;
  if (a.date !== avant) {
    for (const p of etat.programmes.filter((x) => x.statut === 'en-cours')) {
      const pl = plan(p), k = pl.libres.findIndex((x) => x.date === a.date);
      if (k >= 0) { libere = pl.libres[k].nom; pl.libres.splice(k, 1); a.dateLiberee = a.date; break; }
    }
  }
  enregistrer();
  return libere;
}

/** Allure en secondes par km : tapée, ou calculée avec la distance et les heures. */
export const allureCalculee = (a) => {
  if (!a.distance || !a.heureDebut || !a.heureFin) return null;
  const m = (h) => { const [x, y] = h.split(':').map(Number); return x * 60 + y; };
  let d = m(a.heureFin) - m(a.heureDebut); if (d <= 0) d += 1440; // passée minuit
  return Math.round((d * 60) / a.distance);
};
export const allure = (a) => a.allure || allureCalculee(a);
export const texteAllure = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** « 12:30 », « 12h30 », « 12,5 » ou « 12 » → secondes. */
export function lireAllure(t) {
  t = String(t || '').trim(); if (!t) return null;
  const m = t.match(/^(\d{1,2})(?:[:h](\d{1,2})|[,.](\d+))?$/); if (!m) return null;
  const s = +m[1] * 60 + (m[2] ? +m[2] : m[3] ? Math.round(parseFloat(`0.${m[3]}`) * 60) : 0);
  return s > 0 ? s : null;
}

export function supprimerActivite(id) {
  etat.activites = activitesListe().filter((a) => a.id !== id);
  enregistrer();
}

/** Activités libres faites pendant un programme (entre son début et sa fin). */
export function activitesDe(p) {
  if (!p.debut) return [];
  return activitesListe()
    .filter((a) => a.date >= p.debut && (!p.fin || a.date <= p.fin))
    .sort((x, y) => (x.date + (x.heureDebut || '12:00')).localeCompare(y.date + (y.heureDebut || '12:00')));
}

/** Chronologie d'un programme : séances terminées et activités libres, de la plus ancienne à la plus récente. */
export function chronologie(p) {
  const cle = (x) => x.type === 'seance' ? x.item.date + heure(x.item.debut) : x.item.date + (x.item.heureDebut || '12:00');
  return [
    ...seancesDe(p.id).map((item) => ({ type: 'seance', item })),
    ...activitesDe(p).map((item) => ({ type: 'activite', item })),
  ].sort((a, b) => cle(a).localeCompare(cle(b)));
}

// --- Calendrier --------------------------------------------------------------------------

export function plan(p) {
  p.plan ||= { splits: {}, libres: [], bloques: [] };
  return p.plan;
}

/** À l'ouverture du calendrier : le plan repart des dates appliquées. */
export function synchroniserPlan(p) {
  const pl = plan(p);
  pl.splits = {};
  for (const sp of p.splits) if (sp.prevu) pl.splits[sp.id] = sp.prevu;
  enregistrer();
}

export function appliquerPlan(p) {
  const pl = plan(p);
  for (const sp of p.splits) sp.prevu = pl.splits[sp.id] || null;
  enregistrer();
}

// --- Modifier une séance terminée -------------------------------------------------------

export const seanceEdition = () => (etat.edition ? seance(etat.edition) : null);

/** Ouvre une séance terminée en modification, à part de la séance en cours (temps arrêté). */
export function rouvrirSeance(s) {
  const autre = seanceEdition();
  if (autre && autre !== s) annulerEdition(autre);
  if (!s.edition) {
    etat.copieEdition = JSON.stringify(s);
    s.edition = true;
    s.blocs.forEach((b) => { b.replie = true; });
  }
  etat.edition = s.id;
  enregistrer();
  return true;
}

export function annulerEdition(s) {
  const i = etat.seances.findIndex((x) => x.id === s.id);
  if (i >= 0 && etat.copieEdition) etat.seances[i] = JSON.parse(etat.copieEdition);
  delete etat.copieEdition;
  etat.edition = null;
  enregistrer();
}

// --- Corps : points de mesure et mesures ---------------------------------------------------

const POINTS_DEFAUT = [
  ['Poids', 'kg', 'Général'], ['Masse grasse', '%', 'Général'], ['Tour de taille', 'cm', 'Tronc'],
  ['Cou', 'cm', 'Tronc'], ['Épaules', 'cm', 'Tronc'], ['Poitrine', 'cm', 'Tronc'], ['Hanches', 'cm', 'Tronc'],
  ['Bras droit, haut', 'cm', 'Bras'], ['Bras droit, milieu', 'cm', 'Bras'], ['Bras droit, bas', 'cm', 'Bras'],
  ['Bras gauche, milieu', 'cm', 'Bras'], ['Avant-bras', 'cm', 'Bras'],
  ['Cuisse droite, haut', 'cm', 'Jambes'], ['Cuisse droite, milieu', 'cm', 'Jambes'], ['Mollet', 'cm', 'Jambes'],
];

export function corps() {
  etat.corps ||= { points: POINTS_DEFAUT.map(([nom, unite, groupe], i) => ({ id: `m${i + 1}`, nom, unite, groupe, actif: true })), mesures: [] };
  return etat.corps;
}

export function enregistrerMesure(m) {
  const c = corps();
  if (!m.id) { m.id = uid('mes'); c.mesures.push(m); }
  c.mesures.sort((a, b) => a.date.localeCompare(b.date));
  enregistrer();
}

export function supprimerMesure(id) {
  const c = corps();
  c.mesures = c.mesures.filter((m) => m.id !== id);
  enregistrer();
}

/** Valeurs d'un point dans le temps : [{ date, valeur, mesureId }]. */
export function serieCorps(pointId) {
  return corps().mesures.filter((m) => m.valeurs[pointId] != null).map((m) => ({ date: m.date, valeur: m.valeurs[pointId], mesureId: m.id }));
}

/**
 * Évolution d'un point pendant un programme : dernière mesure au plus tard au début
 * (ou première pendant), comparée à la dernière mesure jusqu'à la fin.
 */
export function evolutionPendant(p, pointId) {
  if (!p.debut) return null;
  const fin = p.fin || aujourdhui();
  const serie = serieCorps(pointId);
  const avant = serie.filter((x) => x.date <= p.debut);
  const pendant = serie.filter((x) => x.date > p.debut && x.date <= fin);
  const depart = avant[avant.length - 1] || pendant[0];
  const arrivee = pendant[pendant.length - 1];
  if (!depart || !arrivee || depart === arrivee) return null;
  return { depart, arrivee, ecart: arrivee.valeur - depart.valeur };
}

/** Point de mesure du poids : celui nommé « Poids » (ou le premier en kg). */
export function pointPoids() {
  const pts = corps().points;
  return pts.find((x) => x.nom.trim().toLowerCase() === 'poids') || pts.find((x) => x.unite === 'kg') || null;
}

/** Dernière pesée au plus tard à cette date (sinon null : pas de calcul). */
export function poidsAu(date) {
  const pt = etat.corps ? pointPoids() : null;
  if (!pt) return null;
  const l = etat.corps.mesures.filter((m) => m.valeurs[pt.id] != null && (!date || m.date <= date));
  return l.length ? l[l.length - 1].valeurs[pt.id] : null;
}
definirPoids(poidsAu);

/** Applique le pourcentage d'un exercice du modèle à ses séances passées qui n'en ont pas. */
export function propagerPct(exoModeleId, pct) {
  let n = 0;
  for (const s of etat.seances) for (const b of s.blocs) for (const e of b.exos) {
    if (e.src === exoModeleId && e.mesure === 'pdc') { e.pct = pct; n++; }
  }
  enregistrer();
  return n;
}

// --- Durée des exercices -------------------------------------------------------------------

/** Durée moyenne (s) de chaque bloc du modèle, sur les séances terminées de ce split. */
export function dureesMoyennes(programmeId, splitId) {
  const sommes = new Map();
  for (const s of seancesDe(programmeId)) {
    if (s.splitId !== splitId || horsTiming(s)) continue;
    for (const b of s.blocs) {
      if (!b.src || !b.duree) continue;
      const m = sommes.get(b.src) || { t: 0, n: 0 };
      m.t += b.duree; m.n += 1;
      sommes.set(b.src, m);
    }
  }
  return new Map([...sommes].map(([k, m]) => [k, m.t / m.n]));
}

/** Exercice du modèle d'un split (pour y reporter une note prise en séance). */
export function exoModele(programmeId, splitId, exoId) {
  const sp = programme(programmeId)?.splits.find((x) => x.id === splitId);
  return sp?.blocs.flatMap((b) => b.exos).find((e) => e.id === exoId) || null;
}

// --- Taille et repères corporels -------------------------------------------------------
// Taille (cm) saisie une fois. Repères recalculés à chaque tour de taille, avec le poids du même
// jour ou le plus proche. Pas d'IMC : il classe à tort les sportifs musclés.
//  • Tour de taille / taille (NICE 2022) : 0,4–0,49 rien de particulier, 0,5–0,59 vigilance, ≥ 0,6 agir.
//  • Graisse estimée RFM (Woolcott & Bergman 2018, homme) : 64 − 20 × taille / tour de taille. Sans catégorie.
//  • FFMI = masse maigre / taille² (m) ; normalisé = FFMI + 6,3 × (1,8 − taille). Repère ~25 (Kouri 1995).

export const taille = () => etat.reglages?.taille || null;
export function definirTaille(cm) { if (cm) etat.reglages.taille = cm; else delete etat.reglages.taille; enregistrer(); }

const minuscule = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Point du tour de taille : celui choisi, sinon celui dont le nom contient « taille » (en cm). */
export function pointTourTaille() {
  const pts = corps().points;
  const choisi = etat.reglages?.pointTaille && pts.find((p) => p.id === etat.reglages.pointTaille);
  return choisi || pts.find((p) => p.unite === 'cm' && /taille/.test(minuscule(p.nom))) || null;
}
export function choisirPointTaille(id) { if (id) etat.reglages.pointTaille = id; else delete etat.reglages.pointTaille; enregistrer(); }

/** Pesée du même jour ou la plus proche : { poids, date, ecart (jours) } ou null. */
export function poidsProche(date) {
  const pt = pointPoids();
  if (!pt) return null;
  let best = null, ecart = Infinity;
  for (const m of corps().mesures) {
    if (m.valeurs[pt.id] == null) continue;
    const e = Math.abs(new Date(`${m.date}T12:00:00`) - new Date(`${date}T12:00:00`));
    if (e < ecart || (e === ecart && m.date <= date)) { ecart = e; best = m; }
  }
  return best ? { poids: best.valeurs[pt.id], date: best.date, ecart: Math.round(ecart / 864e5) } : null;
}

/** Repères à chaque mesure du tour de taille : [{ date, tour, whtr, rfm, poids?, maigre?, ffmi?, ffmiN? }]. */
export function reperesCorps() {
  const h = taille(), pt = pointTourTaille();
  if (!h || !pt) return [];
  const m = h / 100;
  return serieCorps(pt.id).filter((x) => x.valeur > 0).map(({ date, valeur: tour }) => {
    const r = { date, tour, whtr: tour / h, rfm: 64 - 20 * (h / tour) };
    const pp = poidsProche(date);
    if (pp) {
      r.poids = pp.poids; r.datePoids = pp.date;
      r.maigre = pp.poids * (1 - r.rfm / 100);
      r.ffmi = r.maigre / (m * m);
      r.ffmiN = r.ffmi + 6.3 * (1.8 - m);
    }
    return r;
  });
}

export const ZONES_WHTR = [
  { de: 0.4, a: 0.5, t: 'Rien de particulier', cle: 'ok' },
  { de: 0.5, a: 0.6, t: 'Vigilance', cle: 'vigilance' },
  { de: 0.6, a: 0.75, t: 'Agir', cle: 'agir' },
];
export const zoneWhtr = (v) => (v < 0.4 ? { t: 'Sous les repères', cle: 'bas' } : ZONES_WHTR.find((z) => v < z.a) || ZONES_WHTR[2]);

// --- Fréquentation de la salle ---------------------------------------------------------
// Deux points par séance, à l'heure exacte : en arrivant et en partant. On compte les gens dans
// SA zone (nombre exact de personnes). Entre les deux points, l'affluence est interpolée. Une carte par salle
// (le lien Maps sert de clé) ; un réaménagement de la zone repart de zéro.
// s.affluence = { arrivee: { nb, t, salle }, depart: { nb, t, salle }, points: [{ id, nb, t, salle }] } ;
// nb : nombre de personnes ; approx : note convertie d'une ancienne tranche (milieu de la tranche).
// Les tranches (bornes réglables) ne servent plus qu'aux couleurs de la frise.

const BORNES_DEFAUT = [2, 5, 8];
export const bornesAffluence = () => etat.reglages.bornesAffluence || BORNES_DEFAUT;
export function definirBornes(b) { etat.reglages.bornesAffluence = b; enregistrer(); }
export function tranches() {
  const [a, b, c] = bornesAffluence();
  return ['Personne', a === 1 ? '1' : `1–${a}`, `${a + 1}–${b}`, `${b + 1}–${c}`, `${c + 1} et plus`];
}
// Mes salles : reglages.salles = [{ id, nom, lien, cle }], reglages.salleActive = id ou null.
// cle : clé des notes d'affluence de la salle (fixe, même si le lien change). Une seule salle active.
export function salles() {
  const r = etat.reglages ||= {};
  if (!r.salles || r.salle) {
    r.salles ||= [];
    // Ancienne « Ma salle » : elle devient la première salle, active, avec ses notes.
    const cle = r.salle || 'salle';
    const notes = etat.seances.some((x) => x.affluence && [x.affluence.arrivee, x.affluence.depart, ...(x.affluence.points || [])].some((p) => p?.salle === cle));
    if ((r.salle || notes) && !r.salles.some((x) => x.cle === cle)) {
      const id = uid('sa');
      r.salles.push({ id, nom: 'Ma salle', lien: r.salle || '', cle });
      r.salleActive = id;
    }
    delete r.salle;
    enregistrer();
  }
  return r.salles;
}
export const salle = (id) => salles().find((x) => x.id === id) || null;
export const salleActive = () => salle(etat.reglages.salleActive) || null;
export const cleSalle = () => salleActive()?.cle || 'salle';
export function ajouterSalle({ nom, lien }) {
  const id = uid('sa');
  salles().push({ id, nom: nom || 'Salle', lien: lien || '', cle: id });
  etat.reglages.salleActive = id; // la nouvelle salle devient l'active
  enregistrer();
  return id;
}
export function modifierSalle(id, { nom, lien }) {
  const x = salle(id);
  if (!x) return;
  if (nom != null) x.nom = nom || 'Salle';
  if (lien != null) x.lien = lien;
  enregistrer();
}
export function activerSalle(id) { etat.reglages.salleActive = id; enregistrer(); }
export function cloreSalle(id) { if (etat.reglages.salleActive === id) etat.reglages.salleActive = null; enregistrer(); }
export function supprimerSalle(id) {
  const r = etat.reglages;
  r.salles = salles().filter((x) => x.id !== id);
  if (r.salleActive === id) r.salleActive = null;
  enregistrer();
}
/** Nombre de séances notées dans une salle. */
export function seancesSalle(cle) {
  return etat.seances.filter((x) => { const a = x.affluence; return a && [a.arrivee, a.depart, ...(a.points || [])].some((p) => p?.salle === cle); }).length;
}
export const zoneDepuis = (cle = cleSalle()) => etat.reglages.zoneDepuis?.[cle] || null;
export function reamenager(cle = cleSalle()) { (etat.reglages.zoneDepuis ||= {})[cle] = aujourdhui(); enregistrer(); }

/** Première note : tranche + heure exacte. Une correction ne change que la tranche, jamais l'heure. */
/** Ancienne tranche (rang 0 à 4) → nombre au milieu de la tranche. */
function milieuTranche(n) {
  const [a, b, c] = bornesAffluence();
  return [0, (1 + a) / 2, (a + 1 + b) / 2, (b + 1 + c) / 2, c + 2][n] ?? 0;
}
/** Migration (une fois) : notes en tranches → nombres approximatifs. */
export function migrerAffluence() {
  let fait = false;
  for (const s of etat.seances) {
    const a = s.affluence;
    if (!a) continue;
    for (const p of [a.arrivee, a.depart, ...(a.points || [])]) {
      if (p && p.nb == null && p.n != null) { p.nb = milieuTranche(p.n); p.approx = true; delete p.n; fait = true; }
    }
  }
  if (fait) enregistrer();
}
/** Note (nouvelle : heure = maintenant, au toucher de « Noter ») ou correction du nombre (l'heure ne bouge pas). */
export function noterAffluence(s, moment, nb) {
  const a = s.affluence?.[moment];
  if (a) { a.nb = nb; delete a.approx; }
  else (s.affluence ||= {})[moment] = { nb, t: Date.now(), salle: cleSalle() };
  enregistrer();
}
/** Rang continu (0 à 4) d'un nombre de personnes, pour la couleur de la frise. */
export function rangAffluence(x) {
  const [a, b, c] = bornesAffluence();
  const pts = [[0, 0], [(1 + a) / 2, 1], [(a + 1 + b) / 2, 2], [(b + 1 + c) / 2, 3], [c + 2, 4]];
  if (x <= 0) return 0;
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return pts[i - 1][1] + (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
  return 4;
}
/** Heure corrigée à la main (« HH:MM », même jour que la note). */
export function heureAffluence(s, moment, hm) {
  const a = s.affluence?.[moment];
  if (!a) return;
  const d = new Date(a.t);
  const [h, m] = hm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  a.t = d.getTime();
  enregistrer();
}
/** Points facultatifs pendant la séance : s.affluence.points = [{ id, n, t, salle }]. */
export function noterPointAffluence(s, nb) {
  const p = { id: uid('af'), nb, t: Date.now(), salle: cleSalle() };
  ((s.affluence ||= {}).points ||= []).push(p);
  enregistrer();
  return p;
}
export function modifierPointAffluence(s, id, { nb, hm } = {}) {
  const p = s.affluence?.points?.find((x) => x.id === id);
  if (!p) return;
  if (nb != null && nb !== p.nb) { p.nb = nb; delete p.approx; }
  if (hm) { const d = new Date(p.t); const [h, m] = hm.split(':').map(Number); d.setHours(h, m, 0, 0); p.t = d.getTime(); }
  s.affluence.points.sort((a, b) => a.t - b.t);
  enregistrer();
}
export function effacerPointAffluence(s, id) {
  if (!s.affluence?.points) return;
  s.affluence.points = s.affluence.points.filter((x) => x.id !== id);
  if (!s.affluence.points.length) delete s.affluence.points;
  if (!Object.keys(s.affluence).length) delete s.affluence;
  enregistrer();
}

export function effacerAffluence(s, moment) {
  if (!s.affluence) return;
  delete s.affluence[moment];
  if (!Object.keys(s.affluence).length) delete s.affluence;
  enregistrer();
}

/** Horaires d'une salle : salle.horaires = 7 jours (lundi d'abord), chacun ['HH:MM', 'HH:MM'] ou null (fermé). Absent : inconnus. */
const enMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export function definirHoraires(id, horaires) { const x = salle(id); if (horaires) x.horaires = horaires; else delete x.horaires; enregistrer(); }
/** [ouverture, fermeture] en minutes pour un jour (0 = lundi) ; null si fermé. Une fermeture à minuit ou après compte jusqu'à minuit. */
export function ouverture(sa, j) {
  const h = sa?.horaires?.[j];
  if (!h) return null;
  const a = enMin(h[0]), b = enMin(h[1]);
  return [a, b <= a ? 1440 : b];
}
/** Heures montrées sur la frise : celles de la salle, sinon 6 h – 22 h. */
export function plageFrise(sa) {
  const l = sa?.horaires ? sa.horaires.map((_, j) => ouverture(sa, j)).filter(Boolean) : [];
  return l.length ? [Math.floor(Math.min(...l.map((x) => x[0])) / 60) * 60, Math.ceil(Math.max(...l.map((x) => x[1])) / 60) * 60] : [DEBUT_FRISE, FIN_FRISE];
}

export const DEBUT_FRISE = 6 * 60, FIN_FRISE = 22 * 60, PAS_FRISE = 10;

/**
 * Frise par jour de la semaine (lundi d'abord), cases de 10 min de 6 h à 22 h :
 * [{ n (séances qui couvrent la case), moy (rang moyen de tranche) }]. Calcul sur les 6 derniers mois.
 */
export function frequentation(jour = aujourdhui(), cle = cleSalle(), [debut, fin] = [DEBUT_FRISE, FIN_FRISE]) {
  const NB_CASES = (fin - debut) / PAS_FRISE;
  const depuis = zoneDepuis(cle);
  const limite = new Date(`${jour}T12:00:00`); limite.setDate(limite.getDate() - 182);
  const jours = Array.from({ length: 7 }, () => Array.from({ length: NB_CASES }, () => ({ n: 0, somme: 0, approx: 0 })));
  const seances = [];
  const minute = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  for (const s of etat.seances) {
    const a = s.affluence;
    if (!a) continue;
    const pts = [a.arrivee, ...(a.points || []), a.depart].filter((p) => p && p.salle === cle).sort((x, y) => x.t - y.t);
    if (!pts.length || new Date(pts[0].t) < limite || (depuis && aujourdhui(new Date(pts[0].t)) < depuis)) continue;
    seances.push(s);
    const j = (new Date(pts[0].t).getDay() + 6) % 7;
    // Interpolation par morceaux entre les points successifs (arrivée, points du milieu, départ).
    const ms = pts.map((p) => ({ m: minute(p.t), n: p.nb ?? 0 }));
    const approx = pts.some((p) => p.approx);
    const premier = ms[0], dernier = ms[ms.length - 1];
    for (let k = 0; k < NB_CASES; k++) {
      const c = debut + (k + 0.5) * PAS_FRISE;
      let v = null;
      if (dernier.m > premier.m && c >= premier.m && c <= dernier.m) {
        const i = ms.findIndex((q, idx) => idx < ms.length - 1 && c >= q.m && c <= ms[idx + 1].m);
        const a = ms[i], b = ms[i + 1];
        v = b.m > a.m ? a.n + ((b.n - a.n) * (c - a.m)) / (b.m - a.m) : a.n;
      } else if (Math.abs(c - premier.m) <= PAS_FRISE) v = premier.n; // point seul : la case et ses voisines
      else if (Math.abs(c - dernier.m) <= PAS_FRISE) v = dernier.n;
      if (v == null) continue;
      jours[j][k].n += 1; jours[j][k].somme += v; if (approx) jours[j][k].approx += 1;
    }
  }
  return { seances: seances.length, depuis, jours: jours.map((l) => l.map((x) => ({ n: x.n, moy: x.n ? x.somme / x.n : null, rang: x.n ? rangAffluence(x.somme / x.n) : null, approx: x.approx }))) };
}

// --- Routine alimentaire ------------------------------------------------------------------
// nutrition = { routine: [{ id, type: aliment | assemblage | complement, ref, g, prises, frequence: { n, par: semaine | mois } }],
//   perso: [{ id, nom, valeurs }] (pour 100 g), modifs: { code Ciqual: { clé: valeur | null } },
//   assemblages: [{ id, nom, ingredients: [{ type, ref, g }] }], complements: [{ id, nom, valeurs }] (par prise),
//   idees: [{ type, ref, note, g, frequence }], versions: [{ date, routine }] }
export function nutrition() {
  const n = (etat.nutrition ||= {});
  for (const k of ['routine', 'perso', 'assemblages', 'complements', 'idees', 'versions']) n[k] ||= [];
  n.modifs ||= {};
  return n;
}
/** Garde une version datée de la routine (une par jour, la dernière du jour l'emporte). */
function versionRoutine() {
  const n = nutrition(), d = aujourdhui();
  const copie = JSON.parse(JSON.stringify(n.routine));
  const v = n.versions.find((x) => x.date === d);
  if (v) v.routine = copie; else n.versions.push({ date: d, routine: copie });
  if (n.versions.length > 60) n.versions.splice(0, n.versions.length - 60);
}
export function enregistrerElement(el) {
  const n = nutrition();
  const i = n.routine.findIndex((x) => x.id === el.id);
  if (i >= 0) n.routine[i] = el; else n.routine.push({ ...el, id: el.id || uid('ra') });
  versionRoutine();
  enregistrer();
}
export function retirerElement(id) {
  const n = nutrition();
  n.routine = n.routine.filter((x) => x.id !== id);
  versionRoutine();
  enregistrer();
}
export function enregistrerPerso(p) {
  const n = nutrition();
  const i = n.perso.findIndex((x) => x.id === p.id);
  if (i >= 0) n.perso[i] = p; else n.perso.push({ ...p, id: p.id || uid('ap') });
  enregistrer();
}
export function supprimerPerso(id) {
  const n = nutrition();
  n.perso = n.perso.filter((x) => x.id !== id);
  n.routine = n.routine.filter((x) => x.ref !== id);
  for (const a of n.assemblages) a.ingredients = a.ingredients.filter((x) => x.ref !== id);
  enregistrer();
}
/** Corrige (ou complète) une valeur d'un aliment de la base ; null = valeur d'origine. */
export function modifierAliment(code, valeurs) {
  const n = nutrition();
  const m = Object.fromEntries(Object.entries(valeurs).filter(([, v]) => v !== undefined));
  if (Object.keys(m).length) n.modifs[code] = m; else delete n.modifs[code];
  enregistrer();
}
export function enregistrerAssemblage(a) {
  const n = nutrition();
  const i = n.assemblages.findIndex((x) => x.id === a.id);
  if (i >= 0) n.assemblages[i] = a; else n.assemblages.push({ ...a, id: a.id || uid('as') });
  enregistrer();
}
export function supprimerAssemblage(id) {
  const n = nutrition();
  n.assemblages = n.assemblages.filter((x) => x.id !== id);
  n.routine = n.routine.filter((x) => !(x.type === 'assemblage' && x.ref === id));
  versionRoutine();
  enregistrer();
}
export function enregistrerComplement(c) {
  const n = nutrition();
  const i = n.complements.findIndex((x) => x.id === c.id);
  if (i >= 0) n.complements[i] = c; else n.complements.push({ ...c, id: c.id || uid('cp') });
  enregistrer();
}
export function supprimerComplement(id) {
  const n = nutrition();
  n.complements = n.complements.filter((x) => x.id !== id);
  n.routine = n.routine.filter((x) => !(x.type === 'complement' && x.ref === id));
  versionRoutine();
  enregistrer();
}
export function garderIdee(idee) {
  const n = nutrition();
  n.idees = n.idees.filter((x) => !(x.type === idee.type && x.ref === idee.ref));
  n.idees.unshift({ ...idee, date: aujourdhui() });
  enregistrer();
}
export function retirerIdee(type, ref) {
  const n = nutrition();
  n.idees = n.idees.filter((x) => !(x.type === type && x.ref === ref));
  enregistrer();
}
