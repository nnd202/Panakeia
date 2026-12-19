// Lire un fichier de sauvegarde (Panakeia, ou export complet de Sport), le vérifier, le résumer. Aucun accès au stockage.
import { bilan } from './calc.js';

export const FORMAT = 1;
const LISTES = ['programmes', 'seances', 'activites'];
const estObjet = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** Texte du fichier → { origine, exporte, etat }. Lève une erreur dont le message est destiné à l'utilisateur. */
export function lireSauvegarde(texte) {
  const t = String(texte).replace(/^\uFEFF/, '').trim();
  if (!t) throw new Error('Ce fichier est vide.');
  let d;
  try { d = JSON.parse(t); } catch {
    if (/--- Données brutes/.test(t)) throw new Error("C'est l'export d'un seul programme. Il faut l'export complet : dans Sport, bouton « Exporter » de l'accueil.");
    if (t[0] === '{') throw new Error("Ce fichier est abîmé ou incomplet : il s'arrête avant la fin ou a été modifié.");
    throw new Error("Ce fichier n'est pas une sauvegarde.");
  }
  if (!estObjet(d)) throw new Error("Ce fichier n'est pas une sauvegarde.");
  let origine, etat;
  if (d.appli === 'Panakeia') {
    if (!(d.format <= FORMAT)) throw new Error("Ce fichier vient d'une version plus récente de Panakeia. Mets d'abord l'appli à jour.");
    origine = 'Panakeia'; etat = d.donnees;
  } else if (Array.isArray(d.programmes) && Array.isArray(d.seances) && (d.appli === 'Sport' || d.appli == null)) {
    const { appli, exporte, ...reste } = d;
    origine = 'Sport'; etat = reste;
  } else throw new Error(d.appli ? `Ce fichier vient de « ${d.appli} », pas de Sport ni de Panakeia.` : "Ce fichier n'est pas une sauvegarde de Sport ou de Panakeia.");
  verifier(etat);
  return { origine, exporte: typeof d.exporte === 'string' ? d.exporte : null, etat };
}

/** La forme attendue par les écrans : un fichier bancal est refusé en entier, jamais importé à moitié. */
function verifier(e) {
  const ko = (quoi) => { throw new Error(`Fichier incomplet : ${quoi}.`); };
  if (!estObjet(e)) ko('les données manquent');
  for (const k of LISTES) if (e[k] != null && !Array.isArray(e[k])) ko(`la liste « ${k} » est illisible`);
  if (!Array.isArray(e.programmes) || !Array.isArray(e.seances)) ko('programmes ou séances absents');
  const uniques = (l, quoi) => { const v = new Set(); for (const x of l) { if (!estObjet(x) || !x.id) ko(`${quoi} sans identifiant`); if (v.has(x.id)) ko(`${quoi} en double (${x.nom || x.id})`); v.add(x.id); } };
  uniques(e.programmes, 'un programme'); uniques(e.seances, 'une séance'); uniques(e.activites || [], 'une activité');
  for (const p of e.programmes) if (!Array.isArray(p.splits) || p.splits.some((s) => !Array.isArray(s?.blocs) || s.blocs.some((b) => !Array.isArray(b?.exos)))) ko(`le programme « ${p.nom} » n'a pas tous ses splits`);
  for (const s of e.seances) if (!s.date || !Array.isArray(s.blocs) || s.blocs.some((b) => !Array.isArray(b?.exos) || b.exos.some((x) => !Array.isArray(x?.series)))) ko(`la séance « ${s.nom || s.id} » du ${s.date || '?'} est abîmée`);
  for (const [k, l] of [['tension', e.sante?.tension], ['blessures', e.sante?.blessures], ['zones', e.sante?.zones], ['mesures', e.corps?.mesures], ['exos', e.idees?.liste], ['routine', e.nutrition?.routine]]) if (l != null && !Array.isArray(l)) ko(`la partie « ${k} » est illisible`);
  for (const [k, l, ok] of [['maladies', e.maladies, (m) => Array.isArray(m?.points) && Array.isArray(m?.etapes) && m.etapes.length], ['au long cours', e.longcours, (c) => Array.isArray(c?.poussees)]]) if (l != null && (!Array.isArray(l) || !l.every(ok))) ko(`la partie « ${k} » est illisible`);
  if (e.reperes != null && (!Array.isArray(e.reperes.types) || !Array.isArray(e.reperes.notes))) ko('les repères sont illisibles');
  if (e.quotidien != null && (!estObjet(e.quotidien) || (e.quotidien.jours != null && !estObjet(e.quotidien.jours)) || Object.values(e.quotidien.jours || {}).some((j) => !estObjet(j)))) ko('les nuits et journées sont illisibles');
  for (const b of e.sante?.blessures || []) if (!Array.isArray(b?.points)) ko(`le suivi « ${b?.nom} » n'a pas ses points`);
}

/** Ce que contiennent des données, en nombres : sert au récapitulatif et à la comparaison avant / après. */
export function resumer(e) {
  const n = (l) => (Array.isArray(l) ? l.length : 0);
  const series = (e.seances || []).reduce((t, s) => t + s.blocs.reduce((a, b) => a + b.exos.reduce((c, x) => c + x.series.filter((q) => q.fait).length, 0), 0), 0);
  return [
    ['programmes', 'Programmes', n(e.programmes)],
    ['seances', 'Séances', n(e.seances)],
    ['series', 'Séries faites', series],
    ['tonnage', 'Tonnage total', Math.round((e.seances || []).reduce((t, s) => t + bilan(s).tonnage, 0)), 'kg'],
    ['activites', 'Activités libres', n(e.activites)],
    ['blessures', 'Suivis de blessure', n(e.sante?.blessures)],
    ['points', 'Points de douleur', (e.sante?.blessures || []).reduce((t, b) => t + n(b.points), 0)],
    ['tension', 'Mesures de tension', n(e.sante?.tension)],
    ['mesures', 'Mensurations', n(e.corps?.mesures)],
    ['exos', 'Exos gardés', n(e.idees?.liste)],
    ['notes', "Notes d'exos", n(e.idees?.notes)],
    ['routine', 'Éléments de la routine alimentaire', n(e.nutrition?.routine)],
    ['aliments', 'Aliments perso, assemblages, compléments', n(e.nutrition?.perso) + n(e.nutrition?.assemblages) + n(e.nutrition?.complements)],
    ['salles', 'Salles', n(e.reglages?.salles) || (e.reglages?.salle ? 1 : 0)],
    ['affluence', "Notes d'affluence", (e.seances || []).reduce((t, s) => t + (s.affluence ? (s.affluence.arrivee ? 1 : 0) + (s.affluence.depart ? 1 : 0) + n(s.affluence.points) : 0), 0)],
    ['maladies', 'Maladies', n(e.maladies)],
    ['longcours', 'Suivis au long cours', n(e.longcours)],
    ['reperes', 'Repères notés', n(e.reperes?.notes)],
    ['nuits', 'Nuits', Object.values(e.quotidien?.jours || {}).filter((j) => j.nuit).length],
    ['journees', 'Journées', Object.values(e.quotidien?.jours || {}).filter((j) => j.journee).length],
  ].map(([cle, nom, valeur, unite]) => ({ cle, nom, valeur, unite }));
}

/** Chemins de ce qui est dans a et manque ou diffère dans b (10 au plus). « ignore » : chemins à ne pas comparer. */
export function ecarts(a, b, ignore = [], chemin = '', out = []) {
  if (out.length >= 10 || ignore.includes(chemin)) return out;
  if (a === b) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a) && a.length !== b.length) { out.push(`${chemin} (${a.length} → ${b.length})`); return out; }
    for (const k of Object.keys(a)) ecarts(a[k], b[k], ignore, chemin ? `${chemin}.${k}` : k, out);
    return out;
  }
  if (!(a === undefined && b === undefined)) out.push(chemin);
  return out;
}
