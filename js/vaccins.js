// Vaccins et groupe sanguin : un relevé, jamais une relance. D'après le calendrier des vaccinations 2026 (adultes, population générale).
// Calculs seulement, sans écriture ; l'affichage est dans ecrans/vaccins.js.
//
// etat.profil = { naissance: 'AAAA-MM-JJ', groupe: 'A+' }
// etat.vaccins = { doses: [{ id, v, date: 'AAAA-MM-JJ' ou 'AAAA', coq?, note? }], inconnus: { v: true }, libres: [{ id, nom, intervalle }] }
import * as S from './store.js';
import { aujourdhui, uid } from './calc.js';

export const CALENDRIER = 2026;
export const profil = () => S.get().profil || {};
export const vaccins = () => S.get().vaccins || { doses: [], inconnus: {}, libres: [] };
const ecrire = (cle, f) => { const e = S.get(); e[cle] ||= cle === 'vaccins' ? { doses: [], inconnus: {}, libres: [] } : {}; f(e[cle]); S.enregistrer(); };

export const VACCINS = [
  { v: 'dtp', nom: 'Diphtérie, tétanos, polio', sous: 'avec la coqueluche depuis 2013 (dTcaP)' },
  { v: 'ror', nom: 'ROR', sous: 'rougeole, oreillons, rubéole' },
  { v: 'hpv', nom: 'Papillomavirus (HPV)' },
  { v: 'acwy', nom: 'Méningocoques ACWY' },
  { v: 'grippe', nom: 'Grippe', annuel: true },
  { v: 'covid', nom: 'Covid-19', annuel: true },
  { v: 'zona', nom: 'Zona' },
  { v: 'pneumo', nom: 'Pneumocoque' },
  { v: 'vrs', nom: 'VRS', sous: 'virus respiratoire syncytial' },
];
export const nomVaccin = (v) => VACCINS.find((x) => x.v === v)?.nom || vaccins().libres.find((l) => l.id === v)?.nom || v;

// --- Écritures (seulement depuis un geste) -----------------------------------------------
export const changerProfil = (champs) => ecrire('profil', (p) => Object.assign(p, champs));
export function ajouterDose(d) { ecrire('vaccins', (x) => { if (!d.id) { d.id = uid('vx'); x.doses.push(d); } delete x.inconnus[d.v]; }); return d; }
export const enregistrerDoses = () => S.enregistrer();
export const supprimerDose = (id) => ecrire('vaccins', (x) => { x.doses = x.doses.filter((d) => d.id !== id); });
export const marquerInconnu = (v, oui) => ecrire('vaccins', (x) => { if (oui) x.inconnus[v] = true; else delete x.inconnus[v]; });
export function enregistrerLibre(l) { ecrire('vaccins', (x) => { if (!l.id) { l.id = uid('vl'); x.libres.push(l); } }); return l; }
export const supprimerLibre = (id) => ecrire('vaccins', (x) => { x.libres = x.libres.filter((l) => l.id !== id); x.doses = x.doses.filter((d) => d.v !== id); });

// --- Dates -------------------------------------------------------------------------------
/** 'AAAA' seule compte pour le 1er juillet : c'est une année approximative. */
export const jourDe = (d) => (d.length === 4 ? `${d}-07-01` : d);
const ms = (iso) => new Date(`${iso}T12:00:00`).getTime();
const an = 365.25 * 864e5;
export const ageLe = (iso, naissance) => (ms(iso) - ms(naissance)) / an;
/** La date à laquelle on a cet âge. */
export const dateAge = (age, naissance) => `${+naissance.slice(0, 4) + age}${naissance.slice(4)}`;
const ajouterMois = (iso, m) => { const d = new Date(`${iso}T12:00:00`); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); };
const ajouterAns = (iso, n) => `${+iso.slice(0, 4) + n}${iso.slice(4)}`;

export const dosesDe = (v) => vaccins().doses.filter((d) => d.v === v).sort((a, b) => jourDe(a.date).localeCompare(jourDe(b.date)));

/** Rappels diphtérie, tétanos, polio de l'adulte : 25, 45, 65 ans, puis tous les 10 ans. */
const AGES_FIXES = [25, 45, 65, 75, 85, 95, 105];

/**
 * Prochain rappel après une dose, selon la règle de recalage du calendrier :
 * le rendez-vous à âge fixe suivant (n), à condition d'être à plus de 5 ans du dernier rappel, sinon le suivant (n+1) ;
 * si (n) tombe à plus de 25 ans du dernier rappel, le rappel se fait sans attendre.
 */
export function rappelDtp(derniere, naissance) {
  const k = AGES_FIXES.findIndex((a) => dateAge(a, naissance) > derniere);
  let a = AGES_FIXES[k];
  if ((ms(dateAge(a, naissance)) - ms(derniere)) / an <= 5) a = AGES_FIXES[k + 1]; // « plus de cinq ans »
  if ((ms(dateAge(a, naissance)) - ms(derniere)) / an > 25) return { maintenant: true, age: a, date: dateAge(a, naissance) };
  return { age: a, date: dateAge(a, naissance) };
}

/**
 * L'état d'un vaccin, pour un coup d'œil.
 * etat : fait (rien d'autre de prévu) · ajour (prochain plus tard) · afaire · rattrapage · verifier · plustard · pasconcerne · rien
 * prochain : { date, age?, texte } ; explication : une phrase ; process : ce qu'on fait sans aucune info.
 */
export function etatVaccin(v, auj = aujourdhui()) {
  const n = profil().naissance, d = dosesDe(v), inconnu = !!vaccins().inconnus[v];
  const age = n ? ageLe(auj, n) : null, derniere = d.length ? jourDe(d.at(-1).date) : null;
  const r = { v, doses: d, inconnu };
  const agesDe = (iso) => Math.floor(ageLe(iso, n));
  const libre = vaccins().libres.find((l) => l.id === v);
  if (libre) {
    if (!d.length) return { ...r, etat: inconnu ? 'verifier' : 'rien' };
    if (!libre.intervalle) return { ...r, etat: 'fait' };
    const p = ajouterAns(derniere, libre.intervalle);
    return { ...r, etat: p <= auj ? 'afaire' : 'ajour', prochain: { date: p, texte: `en ${p.slice(0, 4)}` } };
  }
  if (!n) return { ...r, etat: 'rien', explication: 'Il faut ta date de naissance pour calculer.' };

  switch (v) {
    case 'dtp': {
      if (!d.length) {
        if (inconnu) return { ...r, etat: 'verifier', process: 'Sans aucune trace : une dose dès que possible, puis une prise de sang 4 à 8 semaines après pour mesurer les anticorps contre le tétanos. La suite dépend du résultat ; ensuite, l\'appli repart de la date de cette dose.' };
        return { ...r, etat: 'rien' };
      }
      const p = rappelDtp(derniere, n);
      const coq = d.some((x) => x.coq !== false && agesDe(jourDe(x.date)) >= 18);
      r.coqueluche = coq ? 'Coqueluche : rappel adulte fait.' : age < 40 ? 'Coqueluche : sans rappel à l\'âge adulte, un rattrapage est conseillé jusqu\'à 39 ans.' : null;
      if (p.maintenant) return { ...r, etat: 'afaire', prochain: { date: auj, texte: 'sans attendre' }, explication: `Le rendez-vous de ${p.age} ans tomberait à plus de 25 ans du dernier rappel : le calendrier conseille de ne pas attendre.` };
      return { ...r, etat: p.date <= auj ? 'afaire' : 'ajour', prochain: { date: p.date, age: p.age, texte: `à ${p.age} ans, en ${p.date.slice(0, 4)}` },
        explication: p.date <= auj ? `Le rappel de ${p.age} ans n'est pas noté.` : null };
    }
    case 'ror': {
      if (+n.slice(0, 4) < 1980) return { ...r, etat: 'pasconcerne', explication: 'Né avant 1980 : pas de rattrapage prévu.' };
      if (d.length >= 2) return { ...r, etat: 'fait', explication: 'Deux doses : c\'est complet.' };
      if (d.length === 1) { const p = ajouterMois(derniere, 1); return { ...r, etat: 'rattrapage', prochain: { date: p, texte: p <= auj ? 'quand tu veux' : `à partir de ${p}` }, explication: 'Né en 1980 ou après : 2 doses au total, à au moins un mois d\'écart.' }; }
      return { ...r, etat: inconnu ? 'verifier' : 'rien', explication: 'Né en 1980 ou après : 2 doses au total.', process: inconnu ? 'Sans aucune trace, le médecin peut considérer que tu n\'es pas protégé et refaire les 2 doses, à au moins un mois d\'écart.' : null };
    }
    case 'hpv': {
      const premier = d.length ? jourDe(d[0].date) : null;
      const complet = d.length >= 3 || (d.length >= 2 && agesDe(premier) < 15);
      if (complet) return { ...r, etat: 'fait' };
      if (age >= 27) return { ...r, etat: 'pasconcerne', explication: d.length ? 'Schéma commencé mais pas fini ; après 26 ans, il n\'y a plus de rattrapage prévu. À voir avec ton médecin.' : 'Le rattrapage s\'arrête à 26 ans inclus.' };
      if (d.length) { const p = ajouterMois(premier, d.length === 1 ? 2 : 6); return { ...r, etat: 'rattrapage', prochain: { date: p, texte: `dose ${d.length + 1}, vers ${p.slice(0, 7).split('-').reverse().join('/')}` }, explication: 'Rattrapage jusqu\'à 26 ans inclus : 3 doses (0, 2 et 6 mois).' }; }
      return { ...r, etat: inconnu ? 'verifier' : 'rattrapage', prochain: { date: dateAge(27, n), texte: `possible jusqu'à 26 ans (${+n.slice(0, 4) + 26})` }, explication: 'Rattrapage jusqu\'à 26 ans inclus : 3 doses (0, 2 et 6 mois).' };
    }
    case 'acwy': {
      if (d.some((x) => agesDe(jourDe(x.date)) >= 11)) return { ...r, etat: 'fait' };
      if (age < 25) return { ...r, etat: inconnu ? 'verifier' : 'rattrapage', prochain: { date: dateAge(25, n), texte: `une dose possible jusqu'à 24 ans (${+n.slice(0, 4) + 24})` } };
      return { ...r, etat: 'pasconcerne', explication: 'Rattrapage prévu entre 15 et 24 ans seulement.' };
    }
    case 'grippe': case 'covid': {
      const a65 = dateAge(65, n), saison = +auj.slice(0, 4) - (auj.slice(5, 7) < '09' ? 1 : 0); // une saison va de septembre à août
      if (age >= 65) {
        const fait = derniere && derniere >= `${saison}-09-01`;
        return { ...r, etat: fait ? 'ajour' : 'afaire', prochain: { date: `${fait ? saison + 1 : saison}-10-01`, texte: `automne ${fait ? saison + 1 : saison}` }, explication: 'Une dose chaque automne à partir de 65 ans.' };
      }
      return { ...r, etat: d.length ? 'trace' : 'plustard', prochain: { date: a65, age: 65, texte: `chaque automne à partir de 65 ans (${a65.slice(0, 4)})` } };
    }
    case 'zona': case 'pneumo': case 'vrs': {
      const debut = v === 'vrs' ? 75 : 65, ad = dateAge(debut, n), doses = v === 'zona' ? 2 : 1;
      const comptent = d.filter((x) => ageLe(jourDe(x.date), n) >= debut - 1);
      if (comptent.length >= doses) return { ...r, etat: 'fait' };
      if (age < debut) return { ...r, etat: 'plustard', prochain: { date: ad, age: debut, texte: `à ${debut} ans, en ${ad.slice(0, 4)}` },
        explication: { zona: 'À partir de 65 ans : 2 doses à 2 mois d\'écart.', pneumo: 'À partir de 65 ans : une dose.', vrs: 'À partir de 75 ans : une dose (dès 65 ans en cas de maladie respiratoire ou cardiaque chronique).' }[v] };
      if (comptent.length === 1) { const p = ajouterMois(jourDe(comptent[0].date), 2); return { ...r, etat: 'afaire', prochain: { date: p, texte: `2e dose à partir de ${p.slice(0, 7).split('-').reverse().join('/')}` } }; }
      return { ...r, etat: 'afaire', prochain: { date: ad, texte: `depuis ${debut} ans` } };
    }
    default: return { ...r, etat: 'rien' };
  }
}

export const ETATS = { fait: 'Fait', ajour: 'À jour', afaire: 'À faire', rattrapage: 'Rattrapage possible', verifier: 'Pas sûr', trace: 'Noté', plustard: 'Plus tard', pasconcerne: 'Pas concerné', rien: 'Rien de noté' };

// --- Groupe sanguin ----------------------------------------------------------------------
export const GROUPES = ['O−', 'O+', 'A−', 'A+', 'B−', 'B+', 'AB−', 'AB+'];
const antigenes = (g) => ({ A: g.startsWith('A'), B: g.includes('B'), D: g.endsWith('+') });
/** Globules rouges : le receveur doit porter tous les antigènes du donneur (A, B, Rhésus D). */
export const rougesCompatibles = (donneur, receveur) => { const a = antigenes(donneur), b = antigenes(receveur); return (!a.A || b.A) && (!a.B || b.B) && (!a.D || b.D); };
/** Plasma : l'inverse pour A et B ; le Rhésus ne compte pas. */
export const plasmaCompatible = (donneur, receveur) => { const a = antigenes(donneur), b = antigenes(receveur); return (!b.A || a.A) && (!b.B || a.B); };
