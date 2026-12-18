// Calculs purs : préremplissage, tonnage, formats. Aucun accès au DOM ni au stockage.

export const uid = (p = 'x') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const MESURES = {
  charge: 'Charge × reps',
  pdc: 'Poids du corps',
  temps: 'Temps',
  cardio: 'Cardio',
  echauffement: 'Échauffement',
};

/** Échauffement : une simple coche, sans valeurs. */
export const estEchauffement = (e) => e.mesure === 'echauffement';

export function aujourdhui(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function duree(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m >= 60) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function dureeSeance(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

/**
 * « lun 03/11 ». L'année s'ajoute d'elle-même quand ce n'est pas l'année en cours (« lun 03/11/2025 »).
 * annee : true pour la forcer (mensurations), false pour l'omettre (étiquettes serrées).
 */
export function dateCourte(iso, annee = 'auto') {
  const d = new Date(`${iso}T12:00:00`);
  const j = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
  const avec = annee === true || (annee === 'auto' && d.getFullYear() !== new Date().getFullYear());
  return `${j} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}${avec ? `/${d.getFullYear()}` : ''}`;
}

/** « 03/11/2025 » : date sans jour, avec l'année. */
export const dateNum = (iso) => dateCourte(iso, true).split(' ')[1];

export const kg = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR');

/** Poids du corps assisté (machine à contrepoids, élastique d'assistance) : le « lest » aide, il se retranche. */
export const signeLest = (exo) => (exo.assiste ? '−' : '+');

/** Texte des paliers dégressifs : « ↘ 27,5 × 6 ↘ 12,5 × 8 ». */
export function textePaliers(exo, s) {
  if (!s.paliers?.length) return '';
  return s.paliers.map((p) => (exo.mesure === 'pdc'
    ? ` ↘ ${p.reps ?? '–'} reps${p.lest ? ` ${signeLest(exo)}${kg(p.lest)} kg` : ''}`
    : ` ↘ ${p.kg == null ? '–' : kg(p.kg)} × ${p.reps ?? '–'}`)).join('');
}

/** Texte d'une série : « 45 kg × 12 », « 45 s », « 10 reps », « 10 reps +10 kg ». */
export function texteSerie(exo, s) {
  return texteSerieSimple(exo, s) + textePaliers(exo, s);
}

/** Les dégressives n'ont de sens que pour la charge et le poids du corps (lest). */
export const accepteDegressif = (exo) => exo.mesure === 'charge' || exo.mesure === 'pdc';

function texteSerieSimple(exo, s) {
  if (exo.mesure === 'temps') return `${s.sec ?? '–'} s`;
  if (exo.mesure === 'cardio') return `${s.min == null ? '–' : kg(s.min)} min`;
  if (exo.mesure === 'echauffement') return 'fait';
  if (exo.mesure === 'pdc') return `${s.reps ?? '–'} reps${s.lest ? ` ${signeLest(exo)}${kg(s.lest)} kg` : ''}`;
  return `${s.kg == null ? '–' : kg(s.kg)} kg × ${s.reps ?? '–'}`;
}

/** Pauses de séance : [{ de, a }] en ms, la dernière ouverte (a null) pendant une pause. */
export const enPause = (s) => !!s.pauses?.length && s.pauses[s.pauses.length - 1].a == null;

/** Temps de pause (ms) compris entre deux instants. */
export function pauseEntre(s, de, a) {
  let t = 0;
  for (const p of s.pauses || []) t += Math.max(0, Math.min(p.a ?? Date.now(), a) - Math.max(p.de, de));
  return t;
}

// --- Séries et muscles ---------------------------------------------------------------
// Une série « compte » pour la charge, le poids du corps et le temps (pas l'échauffement ni le cardio).
// Unilatéral : chaque côté compte, donc ×2. Muscles : { p: [ids principaux], s: [ids secondaires] }.

export const compteSeries = (e) => e.mesure === 'charge' || e.mesure === 'pdc' || e.mesure === 'temps';
export const copieMuscles = (m) => (m && (m.p?.length || m.s?.length) ? { p: [...(m.p || [])], s: [...(m.s || [])] } : undefined);

/** Nombre de séries d'un exercice (unilatéral ×2) ; faites = seulement les séries cochées. */
export function seriesExo(e, faites = false) {
  if (!compteSeries(e)) return 0;
  const n = faites ? e.series.filter((x) => x.fait).length : e.series.filter((x) => !x.saute).length;
  return n * (e.uni ? 2 : 1);
}

/**
 * Séries par muscle pour une liste d'exercices. musclesDe(e) permet de retrouver les muscles
 * d'un exercice de séance dans son modèle. Retour : { total, parMuscle: Map(id → { p, s }), sansMuscle }.
 */
export function seriesParMuscle(exos, { faites = false, musclesDe = (e) => e.muscles } = {}) {
  const parMuscle = new Map();
  let total = 0, sansMuscle = 0;
  for (const e of exos) {
    const n = seriesExo(e, faites);
    if (!n) continue;
    total += n;
    const m = musclesDe(e) || {};
    if (!m.p?.length && !m.s?.length) sansMuscle += n;
    for (const id of m.p || []) { const v = parMuscle.get(id) || { p: 0, s: 0 }; v.p += n; parMuscle.set(id, v); }
    for (const id of m.s || []) { const v = parMuscle.get(id) || { p: 0, s: 0 }; v.s += n; parMuscle.set(id, v); }
  }
  return { total, parMuscle, sansMuscle };
}

// Poids du corps à une date (dernière pesée au plus tard ce jour-là), fourni par le stockage.
let poidsAu = () => null;
export function definirPoids(fn) { poidsAu = fn; }

/**
 * Charge d'une répétition, en kg, ou null si elle ne se calcule pas.
 * Poids du corps : poids × pourcentage de l'exercice + lest éventuel.
 */
export function chargeRep(exo, s, date) {
  if (exo.mesure === 'charge') return s.kg || 0;
  if (exo.mesure !== 'pdc' || !exo.pct) return null;
  const poids = poidsAu(date);
  if (!poids) return null;
  const base = (poids * exo.pct) / 100;
  return exo.assiste ? Math.max(0, base - (s.lest || 0)) : base + (s.lest || 0);
}

/** Volume d'une série faite : tonnage si la charge est connue, sinon reps (pdc) ou secondes (temps). */
export function volumeSerie(exo, s, date) {
  if (!s.fait) return 0;
  const cotes = exo.uni ? 2 : 1;
  if (exo.mesure === 'temps') return (s.sec || 0) * cotes;
  if (exo.mesure === 'cardio') return s.min || 0;
  if (exo.mesure === 'echauffement') return 0;
  // La série et ses paliers dégressifs : chacun avec sa charge et ses reps.
  const morceaux = [s, ...(accepteDegressif(exo) ? s.paliers || [] : [])];
  return morceaux.reduce((t, m) => {
    const c = chargeRep(exo, m, date);
    return t + (c == null ? (m.reps || 0) : c * (m.reps || 0)) * cotes;
  }, 0);
}

/** L'exercice se compte-t-il en kg (tonnage) à cette date ? */
export const enKg = (exo, date) => exo.mesure === 'charge' || (exo.mesure === 'pdc' && chargeRep(exo, {}, date) != null);

export function bilan(seance) {
  let tonnage = 0, tonnageCorps = 0, series = 0, faites = 0;
  for (const b of seance.blocs) for (const e of b.exos) if (!e.remplacePar) for (const s of e.series) {
    if (s.saute) continue; // série passée : ni faite ni due
    // Même règle que les splits (seriesExo) : échauffement et cardio exclus, unilatéral ×2.
    const n = compteSeries(e) ? (e.uni ? 2 : 1) : 0;
    series += n;
    if (s.fait) faites += n;
    if (s.fait && enKg(e, seance.date)) {
      const v = volumeSerie(e, s, seance.date);
      tonnage += v;
      if (e.mesure === 'pdc') tonnageCorps += v;
    }
  }
  const repos = seance.repos || [];
  const reel = repos.reduce((a, r) => a + r.reel, 0);
  const prevu = repos.reduce((a, r) => a + (r.prevu || 0), 0);
  const fin = seance.fin ? new Date(seance.fin) : new Date();
  const debut = seance.debut ? new Date(seance.debut) : fin;
  return {
    tonnage, tonnageCorps, series, faites,
    dureeSec: Math.max(0, (fin - debut - pauseEntre(seance, +debut, +fin)) / 1000),
    reposMoyen: repos.length ? reel / repos.length : 0,
    reposPrevuMoyen: repos.length ? prevu / repos.length : 0,
    nbRepos: repos.length,
  };
}

/**
 * Crée une séance à partir du modèle actuel du split.
 * Chaque série est préremplie avec ce qui a été fait la dernière fois (même exercice, même rang),
 * sinon avec la valeur prévue du modèle.
 */
const copiePrevu = (p) => ({ ...p, paliers: p.paliers ? p.paliers.map((x) => ({ ...x })) : undefined });

/**
 * Paliers dégressifs d'une nouvelle série.
 * Prévus dans le modèle : toujours présents, avec les valeurs de la dernière fois si elles existent.
 * Ajoutés à la volée : repris tels qu'à la dernière séance (retirés = absents).
 */
function paliersDepart(prevu, avant) {
  const modele = prevu.paliers || [];
  const derniers = avant?.paliers || [];
  const n = Math.max(modele.length, derniers.length);
  return Array.from({ length: n }, (_, k) => {
    const m = modele[k] || {}, d = derniers[k] || {};
    return { kg: d.kg ?? m.kg, reps: d.reps ?? m.reps, lest: d.lest ?? m.lest };
  });
}

export function nouvelleSeance(programme, split, derniere) {
  const passe = new Map();
  if (derniere) for (const b of derniere.blocs) for (const e of b.exos) if (e.src && !e.remplace) passe.set(e.src, e);
  return {
    id: uid('se'),
    programmeId: programme.id,
    splitId: split.id,
    nom: split.nom,
    couleur: split.couleur,
    date: aujourdhui(),
    debut: new Date().toISOString(),
    fin: null,
    ressenti: null,
    note: '',
    repos: [],
    chrono: null,
    blocs: split.blocs.map((b) => ({
      id: uid('b'),
      src: b.id,
      repos: b.repos,
      replie: true,
      exos: b.exos.map((e) => {
        const avant = passe.get(e.id);
        return {
          id: uid('e'),
          src: e.id,
          nom: e.nom,
          mesure: e.mesure,
          uni: !!e.uni,
          pct: e.pct ?? null,
          assiste: !!e.assiste,
          liens: (e.liens || []).map((l) => ({ ...l })),
          muscles: copieMuscles(e.muscles),
          note: e.note || '',
          series: e.series.map((p, i) => {
            const v = avant?.series[i] ?? avant?.series[avant.series.length - 1];
            const base = v ? { kg: v.kg, reps: v.reps, sec: v.sec, lest: v.lest, min: v.min } : p;
            return { prevu: copiePrevu(p), kg: base.kg, reps: base.reps, sec: base.sec, min: base.min, lest: base.lest || 0, paliers: paliersDepart(p, avant?.series[i]), fait: false };
          }),
        };
      }),
    })),
  };
}
