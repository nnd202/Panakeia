// Routine alimentaire : apport habituel = fréquence × portion × composition (pour 100 g).
// Base d'aliments : data/aliments.json (Ciqual 2025, Anses ; biotine BLS 4.0, Max Rubner-Institut ;
// choline USDA SR Legacy), chargée à la demande et gardée hors ligne par le service worker.
// Aucune fenêtre ni remise à zéro : la routine est un profil, valable jusqu'à ce qu'on la change.
import * as N from './nutriments.js';

let base = null, chargement = null;
const sansAccents = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
// Mots courants qui n'ont pas le nom de la table : « yaourt de soja » = « dessert au soja, fermenté ».
const PETITS = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'au', 'aux', 'a', 'et', 'en', 'un', 'une']);
const AUSSI = { yaourt: ['yaourt', 'yoghourt', 'fermente'], yogourt: ['yaourt', 'fermente'], lait: ['lait', 'boisson'], graines: ['graine'], oeufs: ['oeuf'] };

/** Charge la base (une fois). Résout { cles, aliments: Map(code → { code, nom, grp, v, src }) }. */
export function chargerBase() {
  if (base) return Promise.resolve(base);
  if (!chargement) {
    chargement = fetch('data/aliments.json').then((r) => r.json()).then((d) => {
      const m = new Map();
      for (const [code, nom, g, vals, src] of d.aliments) {
        const v = {};
        d.cles.forEach((c, i) => { v[c] = vals[i]; });
        // g : sous-groupe Ciqual sur 4 chiffres (02 01 = légumes, 02 03 = légumineuses…).
        m.set(code, { code, nom, grp: String(g).slice(0, 2), ssgrp: String(g), v, src: src || {}, cle: sansAccents(nom) });
      }
      base = { cles: d.cles, aliments: m, version: d.version };
      return base;
    }).catch((e) => { chargement = null; throw e; });
  }
  return chargement;
}
export const baseChargee = () => base;

// --- Nutriments suivis ----------------------------------------------------------------------
// id de la fiche du guide → clé dans la base. Les oméga-3 suivent l'ALA ; EPA + DHA à part.
export const SUIVIS = [
  ['a', 'a'], ['d', 'd'], ['e', 'e'], ['k', 'k'],
  ['b1', 'b1'], ['b2', 'b2'], ['b3', 'b3'], ['b5', 'b5'], ['b6', 'b6'], ['b8', 'b8'], ['b9', 'b9'], ['b12', 'b12'], ['c', 'c'],
  ['ca', 'ca'], ['mg', 'mg'], ['k-min', 'k-min'], ['p', 'p'], ['fe', 'fe'], ['zn', 'zn'], ['i', 'i'], ['se', 'se'], ['cu', 'cu'],
  ['proteines', 'proteines'], ['omega3', 'ala'], ['fibres', 'fibres'], ['choline', 'choline'],
];
export const cleDe = (id) => SUIVIS.find(([n]) => n === id)?.[1] || null;
export const suivi = (id) => !!cleDe(id);

/** Besoin du jour pour une fiche (protéines : 0,83 g par kg de poids). */
export function besoin(id, { poids = null } = {}) {
  if (id === 'proteines') return Math.round(0.83 * (poids || 75) * 10) / 10;
  return N.nutriment(id)?.besoin?.valeur || null;
}

// Limites de sécurité (par jour) : clé de la base → { valeur, unite, texte }. EFSA / Anses.
export const LIMITES = {
  retinol: { valeur: 3000, texte: 'vitamine A sous forme de rétinol', fiche: 'a' },
  d: { valeur: 100, fiche: 'd' }, e: { valeur: 300, fiche: 'e' }, b6: { valeur: 12, fiche: 'b6' },
  ca: { valeur: 2500, fiche: 'ca' }, zn: { valeur: 25, fiche: 'zn' }, i: { valeur: 600, fiche: 'i' },
  se: { valeur: 255, fiche: 'se' }, cu: { valeur: 5, fiche: 'cu' },
};

// --- Calcul ---------------------------------------------------------------------------------

/** Quantité moyenne par jour d'un élément de routine (g, ou prises pour un complément). */
export function parJour(el) {
  const f = el.frequence || { n: 7, par: 'semaine' };
  const fois = f.par === 'mois' ? f.n / 30.44 : f.n / 7;
  return (el.type === 'complement' ? el.prises || 1 : el.g || 0) * fois;
}

/**
 * Composition pour 100 g (ou par prise pour un complément) d'une référence :
 * aliment de la base (avec corrections locales), aliment perso, assemblage ou complément.
 * Rend { v: { clé: valeur | null }, src: { clé: texte } } ; null si introuvable.
 */
export function composition(type, ref, nut, pile = new Set()) {
  const c = compositionBrute(type, ref, nut, pile);
  if (c) {
    // Sel et sodium : l'un se déduit de l'autre (sel = sodium × 2,5).
    if (c.v.sel == null && c.v.na != null) c.v.sel = (c.v.na * 2.5) / 1000;
    else if (c.v.na == null && c.v.sel != null) c.v.na = c.v.sel * 400;
  }
  return c;
}

function compositionBrute(type, ref, nut, pile) {
  if (type === 'complement') {
    const c = nut.complements.find((x) => x.id === ref);
    return c ? { v: { ...c.valeurs }, src: {}, nom: c.nom } : null;
  }
  if (type === 'assemblage') {
    const a = nut.assemblages.find((x) => x.id === ref);
    if (!a || pile.has(a.id)) return null;
    pile.add(a.id);
    const total = a.ingredients.reduce((s, x) => s + (x.g || 0), 0);
    const v = {}, manque = {};
    for (const ing of a.ingredients) {
      const c = composition(ing.type || 'aliment', ing.ref, nut, pile);
      for (const cle of base?.cles || []) {
        const x = c?.v[cle];
        if (x == null) { manque[cle] = true; continue; }
        v[cle] = (v[cle] || 0) + (x * (ing.g || 0)) / (total || 1);
      }
    }
    for (const cle of Object.keys(manque)) if (v[cle] == null) v[cle] = null;
    return { v, src: {}, manque, nom: a.nom };
  }
  const p = nut.perso.find((x) => x.id === ref);
  if (p) return { v: { ...p.valeurs }, src: {}, nom: p.nom, perso: true };
  const a = base?.aliments.get(ref);
  if (!a) return null;
  const mod = nut.modifs[ref] || {};
  return { v: { ...a.v, ...mod }, src: a.src, nom: a.nom, modifs: mod };
}

export function nomDe(el, nut) {
  if (el.type === 'complement') return nut.complements.find((x) => x.id === el.ref)?.nom || 'Complément';
  if (el.type === 'assemblage') return nut.assemblages.find((x) => x.id === el.ref)?.nom || 'Assemblage';
  return nut.perso.find((x) => x.id === el.ref)?.nom || base?.aliments.get(el.ref)?.nom || 'Aliment';
}

/** Apport d'un élément par jour pour une clé : { valeur, absent }. */
function apportEl(el, cle, nut) {
  const c = composition(el.type || 'aliment', el.ref, nut);
  if (!c) return { valeur: 0, absent: true };
  const x = c.v[cle];
  const q = parJour(el);
  if (x == null) return { valeur: 0, absent: q > 0 };
  return { valeur: el.type === 'complement' ? x * q : (x * q) / 100, absent: !!c.manque?.[cle] };
}

/**
 * Couverture d'une routine (liste d'éléments) : clé → { total, contributions: [{ el, valeur }], incomplet }.
 * incomplet : au moins un élément n'a pas de valeur pour ce nutriment (la couverture est « au moins »).
 */
export function couverture(routine, nut) {
  const res = {};
  for (const cle of [...(base?.cles || []), 'epadha']) res[cle] = { total: 0, contributions: [], incomplet: false, manque: 0 };
  // « Incomplet » seulement si les aliments sans valeur pèsent au moins 15 % des grammes du jour.
  const grammes = routine.filter((e) => e.type !== 'complement').reduce((t, e) => t + parJour(e), 0) || 1;
  for (const el of routine) {
    for (const cle of base?.cles || []) {
      const { valeur, absent } = apportEl(el, cle, nut);
      if (absent && el.type !== 'complement') res[cle].manque += parJour(el);
      if (valeur > 0) { res[cle].total += valeur; res[cle].contributions.push({ el, valeur }); }
    }
  }
  for (const cle of base?.cles || []) res[cle].incomplet = res[cle].manque / grammes >= 0.15;
  for (const k of ['epa', 'dha']) {
    res.epadha.total += res[k].total;
    res.epadha.incomplet ||= res[k].incomplet;
  }
  for (const r of Object.values(res)) r.contributions.sort((a, b) => b.valeur - a.valeur);
  return res;
}

/** Zone de couverture : faible (< 50 %), juste (50 à 99 %), couvert (≥ 100 %). */
export function zone(pct) {
  if (pct == null) return { cle: 'nd', t: 'pas de données' };
  if (pct >= 100) return { cle: 'ok', t: 'bien couvert' };
  if (pct >= 50) return { cle: 'juste', t: 'juste' };
  return { cle: 'faible', t: 'faible' };
}

/** Dépassements de limites de sécurité. Le magnésium ne compte que pour les compléments (250 mg). */
export function depassements(cov, routine, nut) {
  const l = [];
  for (const [cle, lim] of Object.entries(LIMITES)) if (cov[cle]?.total > lim.valeur) l.push({ cle, total: cov[cle].total, ...lim });
  const mgComp = routine.filter((e) => e.type === 'complement').reduce((s, e) => s + apportEl(e, 'mg', nut).valeur, 0);
  if (mgComp > 250) l.push({ cle: 'mg', total: mgComp, valeur: 250, texte: 'magnésium apporté par les compléments', fiche: 'mg' });
  return l;
}

/**
 * Limite haute d'une fiche : { cle, valeur, texte, complements } ; null si pas de limite.
 * Vitamine A : la limite porte sur le rétinol seul. Magnésium : compléments seulement.
 */
export function limiteFiche(id) {
  if (id === 'mg') return { cle: 'mg', valeur: 250, texte: 'magnésium des compléments', complements: true };
  const e = Object.entries(LIMITES).find(([, l]) => l.fiche === id);
  return e ? { cle: e[0], ...e[1] } : null;
}

/** Part de la limite atteinte par une routine : { ...limite, total, pct } ; null si pas de limite. */
export function partLimite(id, cov, routine, nut) {
  const l = limiteFiche(id);
  if (!l) return null;
  const total = l.complements
    ? routine.filter((e) => e.type === 'complement').reduce((t, e) => t + apportEl(e, l.cle, nut).valeur, 0)
    : cov[l.cle]?.total || 0;
  return { ...l, total, pct: (total / l.valeur) * 100 };
}

/** Recherche dans la base et les aliments perso (sans accents, tous les mots). */
export function chercher(q, nut, max = 40) {
  // Petits mots ignorés (« graines de courge » = « Courge, graine ») ; pluriels ramenés au singulier.
  const mots = sansAccents(q).split(/[\s,'’-]+/).filter((m) => m && !PETITS.has(m));
  if (!mots.length) return [];
  const formes = (m) => AUSSI[m] || [m, ...(m.length > 3 && /[sx]$/.test(m) ? [m.slice(0, -1)] : [])];
  const ok = (cle) => mots.every((m) => formes(m).some((x) => cle.includes(x)));
  const perso = nut.perso.filter((p) => ok(sansAccents(p.nom))).map((p) => ({ type: 'aliment', ref: p.id, nom: p.nom, perso: true }));
  const l = [];
  for (const a of base?.aliments.values() || []) {
    if (!ok(a.cle)) continue;
    l.push({ type: 'aliment', ref: a.code, nom: a.nom, rang: formes(mots[0]).some((x) => a.cle.startsWith(x)) ? 0 : 1, long: a.nom.length });
  }
  l.sort((a, b) => a.rang - b.rang || a.long - b.long);
  return [...perso, ...l].slice(0, max);
}

// Groupes Ciqual exclus des « aliments de base » : plats composés, boissons sucrées et alcoolisées,
// produits sucrés, glaces, aliments infantiles.
const HORS_BASE = new Set(['01', '07', '08', '11']);
// Végétarien : sans viandes ni poissons (groupe 04), mais avec les œufs et les alternatives végétales.
const vegetarien = (a) => a.grp !== '04' || /^(oeuf|œuf)/i.test(a.nom) || /végétal|soja|tofu|seitan|tempeh/i.test(a.nom);

// Fruits et légumes : groupe 02 sans les légumineuses (02 03) ni les fruits à coque et graines (02 05).
const fruitsLegumes = (a) => a.grp === '02' && a.ssgrp !== '0203' && a.ssgrp !== '0205';
// Boissons (seuil « source » pour 100 ml) : eaux et boissons, laits et boissons végétales.
const liquide = (a) => a.grp === '06' || /^(lait|boisson)\b/i.test(a.nom);

/**
 * Aliments les plus riches en une clé (base + perso), pour 100 g ou pour 100 kcal.
 * besoin donné : seuls les aliments « source » (règle Codex et UE) restent : au moins 15 % du besoin
 * pour 100 g (7,5 % pour 100 ml de boisson) ou 5 % pour 100 kcal. Rend { liste, total }.
 */
export function plusRiches(cle, nut, { filtre = 'vegetarien', max = 25, par = 'g', besoin = null } = {}) {
  const l = [];
  const garder = (x, kcal, boisson) => {
    if (!(x > 0)) return null;
    const pk = kcal >= 8 ? (x / kcal) * 100 : null; // trop peu d'énergie : pas de sens pour 100 kcal
    if (besoin && !(x >= besoin * (boisson ? 0.075 : 0.15) || (pk != null && pk >= besoin * 0.05))) return null;
    return par === 'kcal' ? pk : x;
  };
  for (const a of base?.aliments.values() || []) {
    if (filtre === 'fl' ? !fruitsLegumes(a) : filtre !== 'tout' && HORS_BASE.has(a.grp)) continue;
    if (filtre === 'vegetarien' && !vegetarien(a)) continue;
    const mod = nut.modifs[a.code] || {};
    const x = mod[cle] !== undefined ? mod[cle] : a.v[cle];
    const v = garder(x, mod.kcal !== undefined ? mod.kcal : a.v.kcal, liquide(a));
    if (v != null) l.push({ type: 'aliment', ref: a.code, nom: a.nom, valeur: v, src: a.src[cle] });
  }
  if (filtre !== 'fl') for (const p of nut.perso) {
    const v = garder(p.valeurs[cle], p.valeurs.kcal, false);
    if (v != null) l.push({ type: 'aliment', ref: p.id, nom: p.nom, valeur: v, perso: true });
  }
  l.sort((a, b) => b.valeur - a.valeur);
  return { liste: max ? l.slice(0, max) : l, total: l.length };
}

/** Unité d'une clé de la base. */
export const UNITES = {
  kcal: 'kcal', proteines: 'g', glucides: 'g', lipides: 'g', fibres: 'g', ala: 'g', epa: 'g', dha: 'g', la: 'g',
  a: 'µg', retinol: 'µg', d: 'µg', e: 'mg', k: 'µg', b1: 'mg', b2: 'mg', b3: 'mg', b5: 'mg', b6: 'mg', b8: 'µg', b9: 'µg', b12: 'µg', c: 'mg',
  ca: 'mg', mg: 'mg', 'k-min': 'mg', p: 'mg', fe: 'mg', zn: 'mg', i: 'µg', se: 'µg', cu: 'mg', na: 'mg', choline: 'mg', epadha: 'g',
  sucres: 'g', ags: 'g', agmi: 'g', agpi: 'g', cholesterol: 'mg', sel: 'g', alcool: 'g',
  d2: 'µg', d3: 'µg', bcarotene: 'µg', lycopene: 'µg', lutein: 'µg',
  his: 'g', ile: 'g', leu: 'g', lys: 'g', saa: 'g', aaa: 'g', thr: 'g', trp: 'g', val: 'g',
  nitrates: 'mg', isoflavones: 'mg', phytates: 'mg', co2: 'kg',
};
export const NOMS_CLES = {
  kcal: 'Énergie', proteines: 'Protéines', glucides: 'Glucides', lipides: 'Lipides', fibres: 'Fibres', ala: 'Oméga-3 ALA', epa: 'EPA', dha: 'DHA', la: 'Oméga-6 LA',
  a: 'Vitamine A', retinol: 'dont rétinol', d: 'Vitamine D', e: 'Vitamine E', k: 'Vitamine K1', b1: 'B1', b2: 'B2', b3: 'B3', b5: 'B5', b6: 'B6', b8: 'B8 (biotine)', b9: 'B9', b12: 'B12', c: 'Vitamine C',
  ca: 'Calcium', mg: 'Magnésium', 'k-min': 'Potassium', p: 'Phosphore', fe: 'Fer', zn: 'Zinc', i: 'Iode', se: 'Sélénium', cu: 'Cuivre', na: 'Sodium', choline: 'Choline',
  sucres: 'dont sucres', ags: 'AG saturés', agmi: 'AG mono-insaturés', agpi: 'AG poly-insaturés', cholesterol: 'Cholestérol', sel: 'Sel', alcool: 'Alcool',
  d2: 'dont D2', d3: 'dont D3', bcarotene: 'Bêta-carotène', lycopene: 'Lycopène', lutein: 'Lutéine + zéaxanthine',
  his: 'Histidine', ile: 'Isoleucine', leu: 'Leucine', lys: 'Lysine', saa: 'Méthionine + cystéine', aaa: 'Phénylalanine + tyrosine',
  thr: 'Thréonine', trp: 'Tryptophane', val: 'Valine',
  nitrates: 'Nitrates', isoflavones: 'Isoflavones', phytates: 'Phytates', co2: 'Impact climat (CO₂e)',
};

// --- Au-delà des nutriments ------------------------------------------------------------------
// Acides aminés essentiels : besoins OMS/FAO/UNU 2007 (rapport 935), mg par kg de poids et par jour.
export const ACIDES_AMINES = [
  ['leu', 'Leucine', 39], ['lys', 'Lysine', 30], ['val', 'Valine', 26], ['aaa', 'Phénylalanine + tyrosine', 25],
  ['ile', 'Isoleucine', 20], ['saa', 'Méthionine + cystéine', 15], ['thr', 'Thréonine', 15], ['his', 'Histidine', 10], ['trp', 'Tryptophane', 4],
];

/** Couverture des acides aminés essentiels : [{ cle, nom, mg, besoin, pct, incomplet }], le plus faible en tête. */
export function acidesAmines(cov, poids) {
  const p = poids || 75;
  return ACIDES_AMINES.map(([cle, nom, mgkg]) => {
    const mg = (cov[cle]?.total || 0) * 1000;
    return { cle, nom, mg, besoin: mgkg * p, pct: (mg / (mgkg * p)) * 100, incomplet: !!cov[cle]?.incomplet };
  });
}

/**
 * Phytates : rapports molaires avec le zinc et le fer, et besoin en zinc ajusté (EFSA 2014, homme :
 * 9,4 / 11,7 / 14,0 / 16,3 mg pour 300 / 600 / 900 / 1 200 mg de phytates par jour).
 */
export function phytates(cov) {
  const ph = cov.phytates?.total || 0, zn = cov.zn?.total || 0, fe = cov.fe?.total || 0;
  const molPh = ph / 660;
  const besoinZn = 9.4 + ((Math.min(1200, Math.max(300, ph)) - 300) / 300) * 2.3;
  return {
    mg: ph, incomplet: !!cov.phytates?.incomplet,
    ratioZn: zn ? molPh / (zn / 65.4) : null, ratioFe: fe ? molPh / (fe / 55.85) : null,
    besoinZn, auDela: ph > 1200,
  };
}

// Repères : DJA nitrates 3,7 mg par kg (EFSA 2017) ; isoflavones 1 mg par kg (Afssa 2005).
export const DJA_NITRATES = 3.7, REPERE_ISOFLAVONES = 1;

// --- Équilibre ------------------------------------------------------------------------------
// Repères de l'Anses pour un adulte (2016) : parts de l'énergie ; sel : OMS.
export const REPERES_ENERGIE = [
  { cle: 'proteines', nom: 'Protéines', min: 10, max: 20, couleur: '#7d9fc9' },
  { cle: 'glucides', nom: 'Glucides', min: 40, max: 55, couleur: '#e3be6d' },
  { cle: 'lipides', nom: 'Lipides', min: 35, max: 40, couleur: '#d99a7c' },
];

/**
 * Équilibre d'une couverture : parts de l'énergie, limites, détail des graisses.
 * L'énergie se recalcule depuis les macronutriments (4 / 4 / 9, fibres 2, alcool 7),
 * pour que les parts fassent 100 %.
 */
export function equilibre(cov) {
  const t = (k) => cov[k]?.total || 0;
  const inc = (k) => !!cov[k]?.incomplet;
  const kcal = { proteines: t('proteines') * 4, glucides: t('glucides') * 4, lipides: t('lipides') * 9, fibres: t('fibres') * 2, alcool: t('alcool') * 7 };
  const total = Object.values(kcal).reduce((a, b) => a + b, 0);
  if (!total) return null;
  const pct = (k) => (kcal[k] / total) * 100;
  const parts = REPERES_ENERGIE.map((r) => ({ ...r, pct: pct(r.cle), incomplet: inc(r.cle) }));
  if (kcal.alcool > 0) parts.push({ cle: 'alcool', nom: 'Alcool', pct: pct('alcool'), couleur: '#b9a3c9' });
  const ags = t('ags'), lip = t('lipides');
  const la = t('la'), ala = t('ala');
  const limites = [
    { cle: 'sel', nom: 'Sel', valeur: t('sel'), unite: 'g', limite: 5, texte: 'moins de 5 g par jour (OMS)', incomplet: inc('sel') },
    { cle: 'sucres', nom: 'Sucres', valeur: t('sucres'), unite: 'g', limite: 100, texte: 'moins de 100 g par jour, hors lactose (Anses)', incomplet: inc('sucres') },
    { cle: 'ags', nom: 'Graisses saturées', valeur: (ags * 9 / total) * 100, unite: '% de l\'énergie', limite: 12, texte: 'au plus 12 % de l\'énergie (Anses)', grammes: ags, incomplet: inc('ags') },
    { cle: 'cholesterol', nom: 'Cholestérol', valeur: t('cholesterol'), unite: 'mg', limite: 300, texte: 'repère indicatif : 300 mg par jour', indicatif: true, incomplet: inc('cholesterol') },
  ];
  const familles = lip ? [
    { cle: 'ags', nom: 'Saturés', g: ags },
    { cle: 'agmi', nom: 'Mono-insaturés', g: t('agmi') },
    { cle: 'agpi', nom: 'Poly-insaturés', g: t('agpi') },
  ].map((x) => ({ ...x, pct: (x.g / lip) * 100, incomplet: inc(x.cle) })) : [];
  return {
    energie: total, parts, limites, familles, lipides: lip,
    omega: { la, ala, ratio: ala > 0 ? la / ala : null, laPct: (la * 9 / total) * 100, alaPct: (ala * 9 / total) * 100, incomplet: inc('la') || inc('ala') },
  };
}

/** Zone d'une limite : ok (< 70 %), proche (70 à 100 %), dépassée. */
export function zoneLimite(valeur, limite) {
  const r = valeur / limite;
  return r > 1 ? { cle: 'faible', t: 'au-dessus' } : r >= 0.7 ? { cle: 'juste', t: 'proche' } : { cle: 'ok', t: 'en dessous' };
}
