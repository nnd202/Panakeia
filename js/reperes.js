// Repères : un emoji, sans titre, noté pendant une séance (choix de l'utilisateur : rien à déduire des données).
// etat.reperes = { types: [{ id, emoji, archive? }], notes: [{ id, repere, date, heure, fin?, finAuto?, note?, seance?, salle? }] }
// Un toucher = début, un second = fin ; fin de séance = fin automatique (finAuto, voir store.js). salle : clé de la salle, la note se voit alors sur sa frise.
// L'appli montre ce qui a été saisi, sans moyenne, sans estimation et sans prévision.
import { aujourdhui, uid } from './calc.js';
import { enregistrer, get, salleActive } from './store.js';

export function reperes() {
  const r = (get().reperes ||= {});
  r.types ||= []; r.notes ||= [];
  // Version 6 : les notes prises en séance n'avaient pas encore de salle (une seule fois).
  if (!r.salles) { r.salles = true; const cle = salleActive()?.cle; if (cle) for (const n of r.notes) if (n.seance && !n.salle) n.salle = cle; }
  return r;
}
export const repere = (id) => reperes().types.find((t) => t.id === id);
export const actifs = () => reperes().types.filter((t) => !t.archive);
const cle = (n) => `${n.date} ${n.heure || '99'}`;
const trier = (l) => l.sort((a, b) => cle(a).localeCompare(cle(b)));

/** Garde un seul emoji (ou un signe), même composé. */
export function premierSigne(t) {
  const x = String(t || '').trim();
  if (!x) return '';
  return typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(x)][0].segment : [...x][0];
}
export function enregistrerRepere({ id, emoji }) {
  const t = id && repere(id);
  if (t) { t.emoji = emoji; enregistrer(); return t; }
  const n = { id: uid('rp'), emoji };
  reperes().types.push(n); enregistrer();
  return n;
}
export function archiver(id, oui) { const t = repere(id); if (oui) t.archive = true; else delete t.archive; enregistrer(); }
export function supprimerRepere(id) { const r = reperes(); r.types = r.types.filter((t) => t.id !== id); r.notes = r.notes.filter((n) => n.repere !== id); enregistrer(); }

export function noterRepere(n) {
  const r = reperes();
  const x = { id: uid('rn'), date: aujourdhui(), ...n };
  for (const k of ['heure', 'fin', 'finAuto', 'note', 'seance', 'salle']) if (!x[k]) delete x[k];
  r.notes = trier([...r.notes.filter((y) => y.id !== x.id), x]);
  enregistrer();
  return x;
}
export function retirerNote(id) { const r = reperes(); r.notes = r.notes.filter((n) => n.id !== id); enregistrer(); }
export const noteRepere = (id) => reperes().notes.find((n) => n.id === id);
export const notesDe = (id) => reperes().notes.filter((n) => n.repere === id);
export const notesDuJour = (date) => reperes().notes.filter((n) => n.date === date && repere(n.repere));
/** Notes d'un repère dans une salle, avec une heure, depuis une date. */
export const ouverte = (id, seance) => reperes().notes.find((n) => n.repere === id && n.seance === seance && n.heure && !n.fin) || null;
export const notesSalle = (id, cle, depuis) => notesDe(id).filter((n) => n.salle === cle && n.heure && n.date >= depuis);
export const quand = (n) => (n.heure ? `${n.heure}${n.fin ? ` → ${n.fin}` : ''}` : 'sans heure');
export const notesSeance = (id) => reperes().notes.filter((n) => n.seance === id && repere(n.repere));
