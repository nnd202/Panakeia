// Repères libres : un emoji et un titre choisis par l'utilisateur, notés à un moment (pensée, état, cours, imprévu…).
// etat.reperes = { types: [{ id, emoji, titre, archive? }], notes: [{ id, repere, date, heure?, note?, seance? }] }
// Volontairement : des moments notés à la main, sans arrivée ni départ, sans créneaux ni prévision.
import { aujourdhui, uid } from './calc.js';
import { enregistrer, get } from './store.js';

export function reperes() {
  const r = (get().reperes ||= {});
  r.types ||= []; r.notes ||= [];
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
export function enregistrerRepere({ id, emoji, titre }) {
  const t = id && repere(id);
  if (t) { Object.assign(t, { emoji, titre }); enregistrer(); return t; }
  const n = { id: uid('rp'), emoji, titre };
  reperes().types.push(n); enregistrer();
  return n;
}
export function archiver(id, oui) { const t = repere(id); if (oui) t.archive = true; else delete t.archive; enregistrer(); }
export function supprimerRepere(id) { const r = reperes(); r.types = r.types.filter((t) => t.id !== id); r.notes = r.notes.filter((n) => n.repere !== id); enregistrer(); }

export function noterRepere(n) {
  const r = reperes();
  const x = { id: uid('rn'), date: aujourdhui(), ...n };
  for (const k of ['heure', 'note', 'seance']) if (!x[k]) delete x[k];
  r.notes = trier([...r.notes.filter((y) => y.id !== x.id), x]);
  enregistrer();
  return x;
}
export function retirerNote(id) { const r = reperes(); r.notes = r.notes.filter((n) => n.id !== id); enregistrer(); }
export const noteRepere = (id) => reperes().notes.find((n) => n.id === id);
export const notesDe = (id) => reperes().notes.filter((n) => n.repere === id);
export const notesDuJour = (date) => reperes().notes.filter((n) => n.date === date && repere(n.repere));
export const notesSeance = (id) => reperes().notes.filter((n) => n.seance === id && repere(n.repere));
