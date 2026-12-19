// Maladies et suivis au long cours. Aucun affichage ici.
// etat.maladies = [{ id, type, nom, note, points, etapes }]
//   points : [{ id, date, heure?, intensite (0 à 10), symptomes: [], temperature?, note }]
//   etapes : [{ etat: 'malade' | 'convalescence' | 'gueri', depuis }], dans l'ordre ; la première commence la maladie.
//   Les jours de convalescence sont comptés à part des jours malade.
// etat.longcours = [{ id, type, nom, depuis (texte libre), note, poussees: [{ id, debut, fin?, intensite?, note }] }]
import { aujourdhui, uid } from './calc.js';
import { enregistrer, get } from './store.js';

export const TYPES = { respiratoire: 'Respiratoire', digestif: 'Digestif', fievre: 'Fièvre, grippal', tete: 'Tête', peau: 'Peau', autre: 'Autre' };
export const SYMPTOMES = ['Toux', 'Nez', 'Gorge', 'Fatigue', 'Courbatures', 'Mal de tête', 'Nausées', 'Ventre'];
export const ETATS = { malade: 'Malade', convalescence: 'Convalescence', gueri: 'Guéri' };
export const TYPES_LONG = { allergie: 'Allergie', chronique: 'Maladie chronique', autoimmune: 'Auto-immune', autre: 'Autre' };

const ecart = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
const cle = (x) => `${x.date} ${x.heure || '12:00'}`;

export const maladies = () => (get().maladies ||= []);
export const maladie = (id) => maladies().find((m) => m.id === id);
export const nomDe = (m) => m.nom || TYPES[m.type] || 'Maladie';
export const etatDe = (m) => m.etapes.at(-1).etat;
export const debutDe = (m) => m.etapes[0].depuis;
export const finDe = (m) => (etatDe(m) === 'gueri' ? m.etapes.at(-1).depuis : null);
export const ouvertes = () => maladies().filter((m) => etatDe(m) !== 'gueri');

export function creerMaladie({ type, nom, debut, point }) {
  const m = { id: uid('ml'), type, nom, note: '', points: [], etapes: [{ etat: 'malade', depuis: debut }] };
  if (point) m.points.push({ id: uid('pt'), ...point });
  maladies().push(m);
  enregistrer();
  return m;
}
export function supprimerMaladie(id) { get().maladies = maladies().filter((m) => m.id !== id); enregistrer(); }

/** Ajoute ou remplace un point (même id). Un point d'avant le début avance le début. */
export function noterPoint(m, point) {
  m.points = [...m.points.filter((x) => x.id !== point.id), point].sort((a, b) => cle(a).localeCompare(cle(b)));
  if (point.date < debutDe(m)) m.etapes[0].depuis = point.date;
  enregistrer();
}
export function retirerPoint(m, id) { m.points = m.points.filter((x) => x.id !== id); enregistrer(); }

/** Remet les étapes d'aplomb : dans l'ordre, une seule par jour (la dernière choisie), jamais deux fois la même de suite. */
function ranger(m) {
  const l = m.etapes.map((e, i) => ({ e, i })).sort((a, b) => a.e.depuis.localeCompare(b.e.depuis) || a.i - b.i).map((x) => x.e);
  const unParJour = l.filter((e, i) => l[i + 1]?.depuis !== e.depuis);
  m.etapes = unParJour.filter((e, i) => e.etat !== unParJour[i - 1]?.etat);
}
/** Passe à une étape depuis une date. Renvoie un message si c'est impossible. */
export function passerEtape(m, etat, depuis) {
  if (depuis < debutDe(m)) return 'Cette date est avant le début de la maladie';
  if (depuis === debutDe(m) && etat !== 'malade') return 'Compte au moins un jour malade';
  if (m.etapes.some((e) => e.depuis > depuis)) return 'Une étape plus récente existe déjà : corrige-la plus bas';
  m.etapes.push({ etat, depuis });
  ranger(m); enregistrer();
  return null;
}
/** Corrige la date d'une étape ; elle reste entre ses voisines. */
export function daterEtape(m, i, depuis) {
  const avant = m.etapes[i - 1], apres = m.etapes[i + 1];
  if ((avant && depuis <= avant.depuis) || (apres && depuis >= apres.depuis)) return 'Cette date chevauche une autre étape';
  if (!i && m.points.some((x) => x.date < depuis)) return 'Un point est noté avant cette date';
  m.etapes[i].depuis = depuis; enregistrer();
  return null;
}
export function retirerEtape(m, i) { if (i) { m.etapes.splice(i, 1); ranger(m); enregistrer(); } }

/** Périodes [{ etat, de, a, jours }] ; « a » est le dernier jour compté. La guérison n'est pas une période. */
export function periodes(m, jusqua = aujourdhui()) {
  return m.etapes.map((e, i) => {
    const suivante = m.etapes[i + 1];
    const jours = Math.max(0, suivante ? ecart(e.depuis, suivante.depuis) : ecart(e.depuis, jusqua) + 1);
    const d = new Date(`${e.depuis}T12:00:00`); d.setDate(d.getDate() + jours - 1);
    return { etat: e.etat, de: e.depuis, a: aujourdhui(d), jours };
  }).filter((p) => p.etat !== 'gueri' && p.jours);
}
export function bilanMaladie(m) {
  const jours = (etat) => periodes(m).filter((p) => p.etat === etat).reduce((t, p) => t + p.jours, 0);
  const t = m.points.map((x) => x.temperature).filter(Boolean);
  return { malade: jours('malade'), convalescence: jours('convalescence'), pic: m.points.length ? Math.max(...m.points.map((x) => x.intensite)) : null, temperature: t.length ? Math.max(...t) : null };
}
/** Toux notée sans interruption jusqu'au dernier point, depuis plus de 8 semaines (seuil de la toux chronique chez l'adulte). */
export function touxLongue(m) {
  if (etatDe(m) === 'gueri') return false;
  let depuis = null;
  for (const x of [...m.points].reverse()) { if (!x.symptomes?.includes('Toux')) break; depuis = x.date; }
  return !!depuis && ecart(depuis, aujourdhui()) > 56;
}

// --- Au long cours ---
export const longcours = () => (get().longcours ||= []);
export const condition = (id) => longcours().find((c) => c.id === id);
export function enregistrerCondition(c) {
  const l = longcours();
  const i = l.findIndex((x) => x.id === c.id);
  if (i >= 0) l[i] = { ...l[i], ...c }; else l.push({ poussees: [], ...c });
  enregistrer();
}
export function supprimerCondition(id) { get().longcours = longcours().filter((c) => c.id !== id); enregistrer(); }
export const pousseeEnCours = (c) => c.poussees.find((p) => !p.fin) || null;
export function enregistrerPoussee(c, p) {
  c.poussees = [...c.poussees.filter((x) => x.id !== p.id), p].sort((a, b) => a.debut.localeCompare(b.debut));
  enregistrer();
}
export function supprimerPoussee(c, id) { c.poussees = c.poussees.filter((x) => x.id !== id); enregistrer(); }
export const joursPoussee = (p) => ecart(p.debut, p.fin || aujourdhui()) + 1;
