// Contaminants (métaux) de la routine alimentaire : estimation par famille d'aliments.
// Teneurs : moyennes de l'EAT3 (Anses 2026 : cadmium, plomb, aluminium, méthylmercure) et de l'EAT2
// (Anses 2011 : arsenic) ; scénario haut avec les teneurs maximales de l'UE (règlement 2023/915).
// Données : data/contaminants.json (tools/build_contaminants.py), chargées à la demande.
// Ce sont des ordres de grandeur : d'un lot à l'autre, les teneurs varient souvent d'un facteur 10.
import * as R from './routine.js';

let donnees = null, chargement = null;

export function charger() {
  if (donnees) return Promise.resolve(donnees);
  if (!chargement) {
    chargement = fetch('data/contaminants.json').then((r) => r.json()).then((d) => { donnees = d; return d; })
      .catch((e) => { chargement = null; throw e; });
  }
  return chargement;
}
export const charge = () => donnees;
export const familles = () => Object.entries(donnees?.familles || {}).map(([id, f]) => ({ id, nom: f.nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

/**
 * Les métaux suivis. Valeurs en µg par kg de poids corporel et par jour.
 * - dose : une dose tolérable existe (repere) ; la jauge en montre la part.
 * - sans seuil : pas de dose sans risque ; on compare à l'exposition moyenne d'un adulte (toute l'alimentation).
 */
export const METAUX = [
  {
    id: 'cd', nom: 'Cadmium', type: 'dose', repere: 0.35, moyenne: 0.15,
    texteRepere: 'dose journalière tolérable : 0,35 µg par kg et par jour (Anses 2019)',
    role: "Métal du sol, absorbé par les plantes (céréales, pommes de terre, graines, cacao) et les abats. Il s'accumule dans les reins pendant des décennies et fragilise les os.",
    conseil: "Varier les céréales, les graines et leurs origines. Tournesol, lin et pavot en concentrent naturellement plus que les autres graines. Le tabac en apporte aussi beaucoup.",
  },
  {
    id: 'pb', nom: 'Plomb', type: 'sans seuil', moyenne: 0.13,
    texteRepere: "pas de dose sans risque : comparé à l'exposition moyenne d'un adulte en France (0,13 µg par kg et par jour, EAT3)",
    role: "Présent à l'état de traces un peu partout (pain, légumes, eau du robinet dans les vieux réseaux, gibier). Toxique pour les reins et le système nerveux, même à faible dose.",
    conseil: 'Laver et éplucher les légumes racines, varier les aliments. Éviter le gibier tué au plomb et les contenants anciens (céramiques, cristal) pour les aliments acides.',
  },
  {
    id: 'ias', nom: 'Arsenic inorganique', type: 'sans seuil', moyenne: 0.09,
    texteRepere: "pas de dose sans risque : comparé à l'exposition moyenne d'un adulte en Europe (0,03 à 0,15 µg par kg et par jour, EFSA 2024)",
    role: "Forme toxique de l'arsenic, surtout apportée par le riz et ses produits (galettes, farine, boissons, protéine de riz) et certaines algues (hijiki). L'arsenic des poissons est surtout organique et peu toxique.",
    conseil: "Cuire le riz dans beaucoup d'eau (6 volumes) et jeter l'eau, ou le rincer avant : ça retire une bonne partie de l'arsenic. Varier avec d'autres céréales (sarrasin, quinoa, avoine).",
  },
  {
    id: 'mehg', nom: 'Méthylmercure', type: 'dose', repere: 0.1, moyenne: 0.022,
    texteRepere: 'repère : 0,1 µg par kg et par jour (ATSDR 2024, retenu par l\'Anses)',
    role: 'Forme du mercure qui se concentre le long de la chaîne alimentaire marine : surtout dans les gros poissons prédateurs (thon, espadon, requin, brochet).',
    conseil: 'Varier les poissons, privilégier les petits (sardine, maquereau, hareng) et limiter les grands prédateurs.',
  },
  {
    id: 'al', nom: 'Aluminium', type: 'dose', repere: 40, moyenne: 38,
    texteRepere: 'valeur de référence : 40 µg par kg et par jour (Anses 2024)',
    role: "Naturellement présent dans les sols, il vient surtout des herbes séchées et épices, du cacao, des produits de la mer et de certains additifs. L'exposition moyenne des adultes est déjà proche de la valeur de référence.",
    conseil: "Éviter de cuire ou conserver des aliments acides ou salés dans de l'aluminium (papier, barquettes). Les herbes et épices en concentrent beaucoup, mais on en mange peu.",
  },
];

/**
 * Niveau. Avec une dose tolérable : faible (< 25 %), modéré (< 60 %), élevé.
 * Sans dose sûre, par rapport à l'exposition moyenne d'un adulte (toute l'alimentation) :
 * sous la moyenne (< 50 %), dans la moyenne (< 120 %), au-dessus.
 */
export function niveau(part, type = 'dose') {
  if (type !== 'dose') {
    if (part >= 1.2) return { cle: 'eleve', t: 'haut' };
    if (part >= 0.5) return { cle: 'modere', t: 'moyen' };
    return { cle: 'faible', t: 'bas' };
  }
  if (part >= 0.6) return { cle: 'eleve', t: 'élevé' };
  if (part >= 0.25) return { cle: 'modere', t: 'modéré' };
  return { cle: 'faible', t: 'faible' };
}

/** Feuilles de la routine : aliments de base ou perso avec leurs grammes par jour (assemblages dépliés). */
function feuilles(routine, nut) {
  const out = [];
  const ajouter = (el, ref, g, pile) => {
    const a = nut.assemblages.find((x) => x.id === ref);
    if (a) {
      if (pile.has(a.id)) return;
      const total = a.ingredients.reduce((s, x) => s + (x.g || 0), 0) || 1;
      for (const ing of a.ingredients) ajouter(el, ing.ref, (g * (ing.g || 0)) / total, new Set([...pile, a.id]));
      return;
    }
    out.push({ el, ref, g });
  };
  for (const el of routine) if (el.type !== 'complement') ajouter(el, el.ref, R.parJour(el), new Set());
  return out;
}

/** Famille, facteur (sec → cuit) et plafonds d'un aliment ; null si non couvert. */
function infoAliment(ref, nut) {
  const p = nut.perso.find((x) => x.id === ref);
  if (p) return p.famille && donnees.familles[p.famille] ? { f: p.famille, k: 1, p: {} } : null;
  const x = donnees.aliments[ref];
  if (!x) return null;
  if (typeof x === 'string') return { f: x, k: 1, p: {} };
  return { f: x[0], k: x[1] || 1, p: x[2] || {} };
}

/**
 * Exposition estimée de la routine.
 * Rend { metaux: [{ ...metal, est, haut, part, partHaut, niveau, contributions: [{ el, valeur }] }], nonCouverts: [el] }.
 * est et haut en µg par kg de poids et par jour ; contributions en µg par jour.
 */
export function exposition(routine, nut, poids = 75) {
  if (!donnees) return null;
  const pc = poids || 75;
  const fs = feuilles(routine, nut);
  const nonCouverts = new Map();
  const res = METAUX.map((m) => ({ ...m, est: 0, haut: 0, contributions: new Map() }));
  for (const { el, ref, g } of fs) {
    if (g <= 0) continue;
    const info = infoAliment(ref, nut);
    if (!info) { nonCouverts.set(el.id, el); continue; }
    const fam = donnees.familles[info.f];
    for (const m of res) {
      const c = (fam[m.id] || 0) * info.k;           // µg/kg d'aliment, tel que noté
      const ch = Math.max(c, info.p[m.id] || 0);     // scénario haut : plafond légal
      const ug = (g / 1000) * c, ugH = (g / 1000) * ch;
      m.est += ug; m.haut += ugH;
      if (ug > 0) m.contributions.set(el.id, { el, valeur: (m.contributions.get(el.id)?.valeur || 0) + ug });
    }
  }
  const metaux = res.map((m) => {
    const ref = m.type === 'dose' ? m.repere : m.moyenne;
    const est = m.est / pc, haut = m.haut / pc;
    return {
      ...m, est, haut, ugJour: m.est, ugJourHaut: m.haut,
      part: est / ref, partHaut: haut / ref, niveau: niveau(est / ref, m.type), niveauHaut: niveau(haut / ref, m.type),
      contributions: [...m.contributions.values()].sort((a, b) => b.valeur - a.valeur),
    };
  });
  return { metaux, nonCouverts: [...nonCouverts.values()] };
}
