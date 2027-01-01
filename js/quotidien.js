// Le quotidien : type de jour, nuits, journées. Aucun affichage ici.
// etat.quotidien = {
//   jours: { 'AAAA-MM-JJ': { type?, nuit?, journee? } }
//     nuit : celle qui mène à ce jour { couche?, leve?, reveils? (0 à 3, 3 = « 3 ou plus »), note?, forme?, humeur? } (forme et humeur : au réveil)
//     journee : { note?, forme?, humeur?, stress?, colere?, appetit? ('sans', 'normal', 'bon'), sortie?, cheat?, alcool?, texte? } (stress et colère : 0 à 10 ; note, forme et humeur, ici et pour la nuit : −5 à +5)
//   semaines: [{ depuis, types: [lundi … dimanche] }] : changer la semaine type ne réécrit pas les jours passés
//   echelle: 2 depuis la version 12 ; avant, note, forme et humeur allaient de 0 à 10 (convertis par migrer, 5 devient 0)
//   masques: ['nuit.reveils', …] : ce que l'utilisateur ne veut pas noter
// }
import { aujourdhui } from './calc.js';
import { enregistrer, get } from './store.js';

export const TYPES = { bureau: 'Bureau', teletravail: 'Télétravail', conge: 'Congé', weekend: 'Week-end' };
const SEMAINE = ['bureau', 'bureau', 'bureau', 'bureau', 'bureau', 'weekend', 'weekend'];

/** Ce qui peut se noter. « echelle » : le sens de chaque bout ; « double » : −5 à +5, sinon 0 à 10. */
export const CHAMPS = {
  nuit: [
    { cle: 'horaires', nom: 'Couché et levé' },
    { cle: 'reveils', nom: 'Réveils' },
    { cle: 'note', nom: 'La nuit', double: true, echelle: ['très mauvaise', 'excellente'] },
    { cle: 'forme', nom: 'Forme', double: true, quand: 'au réveil', echelle: ['épuisé', 'en pleine forme'] },
    { cle: 'humeur', nom: 'Humeur', double: true, quand: 'au réveil', echelle: ['très basse', 'très bonne'] },
    { cle: 'texte', nom: 'Note' },
  ],
  journee: [
    { cle: 'note', nom: 'La journée', double: true, echelle: ['très difficile', 'très bonne'] },
    { cle: 'forme', nom: 'Forme', double: true, echelle: ['épuisé', 'en pleine forme'] },
    { cle: 'humeur', nom: 'Humeur', double: true, echelle: ['très basse', 'très bonne'] },
    { cle: 'stress', nom: 'Stress', echelle: ['aucun', 'très fort'] },
    { cle: 'colere', nom: 'Colère', echelle: ['aucune', 'très forte'] },
    { cle: 'appetit', nom: 'Appétit', etats: true },
    { cle: 'sortie', nom: 'Sortie', fait: true },
    { cle: 'cheat', nom: 'Cheat meal', fait: true },
    { cle: 'alcool', nom: 'Alcool', fait: true },
    { cle: 'texte', nom: 'Note' },
  ],
};
/** Ce qui manque pour qu'un bilan soit complet : les champs montrés, sauf la note écrite et les cases (sortie, alcool…), où vide veut souvent dire non. */
export function manque(quoi, v = {}) {
  return CHAMPS[quoi].filter((c) => c.cle !== 'texte' && !c.fait && visible(quoi, c.cle))
    .filter((c) => (c.cle === 'horaires' ? !(v.couche && v.leve) : v[c.cle] == null || v[c.cle] === ''))
    .map((c) => c.cle);
}
/** Appétit : trois états, avec les mots de l'utilisateur ; pas de quantité ni de calories. */
export const APPETITS = {
  sans: { nom: 'Sans appétit', court: 'Sans', aide: "Envie de rien, grignoté, ou juste de quoi casser la faim, sans rien préparer." },
  normal: { nom: 'Normal', court: 'Normal', aide: 'Un repas simple, préparé, en quantité correcte : plus faim à la fin.' },
  bon: { nom: 'Bon', court: 'Bon', aide: "Des choses plaisantes, un peu plus que d'habitude : bien rempli." },
};
export const REVEILS = ['Aucun', '1', '2', '3 ou plus'];

export function quotidien() {
  const q = (get().quotidien ||= { echelle: 2 });
  q.jours ||= {}; q.semaines ||= []; q.masques ||= [];
  return q;
}
const ranger = (iso) => { const j = quotidien().jours; if (j[iso] && !Object.keys(j[iso]).length) delete j[iso]; enregistrer(); };

// --- Types de jour ---
const rang = (iso) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;
export function semaineType(iso = aujourdhui()) {
  return quotidien().semaines.filter((s) => s.depuis <= iso).at(-1)?.types || SEMAINE;
}
export const typePrevu = (iso) => semaineType(iso)[rang(iso)];
export const typeJour = (iso) => quotidien().jours[iso]?.type || typePrevu(iso);
/** Un jour qui suit la semaine type n'a rien d'écrit. */
export function definirType(iso, type) {
  const j = quotidien().jours;
  if (type === typePrevu(iso)) delete j[iso]?.type; else (j[iso] ||= {}).type = type;
  ranger(iso);
}
/** Le premier réglage vaut aussi pour le passé ; les suivants comptent à partir d'aujourd'hui. */
export function definirSemaine(i, type) {
  const l = quotidien().semaines, auj = aujourdhui();
  let s = l.at(-1);
  if (!s || s.le !== auj) { s = { depuis: s ? auj : '', le: auj, types: [...semaineType()] }; l.push(s); }
  s.types[i] = type;
  enregistrer();
}

// --- Nuits et journées ---
export const lire = (quoi, iso) => quotidien().jours[iso]?.[quoi] || null;
/** Enregistre ce qui est rempli ; tout vide = rien de noté. Renvoie true s'il reste quelque chose. */
export function noter(quoi, iso, valeurs) {
  const v = Object.fromEntries(Object.entries(valeurs).filter(([, x]) => x != null && x !== '' && x !== false && !(Array.isArray(x) && !x.length)));
  const j = quotidien().jours;
  const plein = Object.keys(v).length > 0;
  if (plein) (j[iso] ||= {})[quoi] = v; else delete j[iso]?.[quoi];
  ranger(iso);
  return plein;
}
/** Jours notés, du plus récent au plus ancien : [{ date, ...valeurs }]. */
export const liste = (quoi) => Object.entries(quotidien().jours).filter(([, j]) => j[quoi]).map(([date, j]) => ({ date, ...j[quoi] })).sort((a, b) => b.date.localeCompare(a.date));

const minutes = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
/** Minutes entre le coucher et le lever, en passant minuit si besoin ; null s'il manque une heure. */
export const dureeNuit = (n) => (n?.couche && n?.leve ? (minutes(n.leve) - minutes(n.couche) + 1440) % 1440 || null : null);

// --- Repères d'état (v27) ---
// Un emoji et un nom facultatif, choisis par l'utilisateur ; noté oui ou non dans le bilan de la journée (journee.etiquettes = [id]).
// Rien ne dit ce qu'ils signifient, et ils n'apparaissent jamais sur l'accueil.
export const etiquettes = () => quotidien().etiquettes || [];
export const etiquette = (id) => etiquettes().find((t) => t.id === id);
/** « 🎧 Bruit blanc », ou l'emoji seul. nom : false pour l'emoji seul même s'il a un nom. */
export const texteEtiquette = (t, nom = true) => (nom && t.nom ? `${t.emoji} ${t.nom}` : t.emoji);
export function enregistrerEtiquette(t) {
  const q = quotidien();
  q.etiquettes ||= [];
  if (!t.id) { t.id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; q.etiquettes.push(t); }
  enregistrer();
  return t;
}
/** Où le repère se coche (v28) : 'jour' = jour entier, dans la Journée (par défaut) ; 'nuit' ; 'deux' = nuit et journée séparées. */
export const QUAND = {
  jour: { nom: 'Jour entier', aide: 'Une pastille dans le bilan de la journée. La cocher veut dire « c\'est arrivé ce jour-là », de 0 h à 23 h 59, comme sur un calendrier : à 23 h 30, c\'est ce jour-là ; à 1 h du matin, le lendemain.' },
  nuit: { nom: 'Nuit', aide: 'Une pastille dans le bilan de la nuit. Toute la nuit compte pour le jour du réveil, comme tes heures de sommeil : la nuit du 31 au 1er va au 1er, même si c\'est arrivé à 23 h 30.' },
  deux: { nom: 'Nuit et journée, séparées', aide: 'Une pastille dans chaque bilan, pour savoir quand c\'est arrivé. La nuit compte pour le jour du réveil.' },
};
export const quandDe = (t) => t.quand || 'jour';
/** Noté la nuit, dans la journée, pour ce jour. */
export const repereLe = (j, id) => ({ nuit: !!j?.nuit?.etiquettes?.includes(id), jour: !!j?.journee?.etiquettes?.includes(id) });
/** Nombre de jours où ce repère a été noté, la nuit ou le jour. */
export const joursAvec = (id) => Object.values(quotidien().jours).filter((j) => { const r = repereLe(j, id); return r.nuit || r.jour; }).length;

// --- Ce que je note ---
export const visible = (quoi, cle) => !quotidien().masques.includes(`${quoi}.${cle}`);
export function montrer(id, oui) {
  const q = quotidien();
  q.masques = q.masques.filter((x) => x !== id);
  if (!oui) q.masques.push(id);
  enregistrer();
}
