// Lecture de la tension : repères, pression pulsée et moyenne, hypothèses prudentes.
// Rien de tout ça n'est un diagnostic : l'appli aide à comprendre ses chiffres, sur des moyennes.
// Seuils à domicile (ESC 2024) : non élevée < 120/70, élevée 120/70 à < 135/85, hypertension ≥ 135/85.
// Leviers, en termes réels : volume éjecté à chaque battement (débit cardiaque), souplesse des grosses
// artères, tonus des petites artères (résistance périphérique), volume sanguin.

export const pp = (m) => m.sys - m.dia;                        // pression pulsée
export const pam = (m) => Math.round(m.dia + (m.sys - m.dia) / 3); // pression artérielle moyenne

/** Zones de chaque indicateur : [{ de, a, cle, t }] ; cle : bas, ok, eleve, haut. */
export const ZONES = {
  sys: { min: 80, max: 170, z: [{ de: 80, a: 90, cle: 'bas', t: 'basse' }, { de: 90, a: 120, cle: 'ok', t: 'non élevée' }, { de: 120, a: 135, cle: 'eleve', t: 'élevée' }, { de: 135, a: 170, cle: 'haut', t: 'hypertension' }] },
  dia: { min: 50, max: 110, z: [{ de: 50, a: 60, cle: 'bas', t: 'basse' }, { de: 60, a: 70, cle: 'ok', t: 'non élevée' }, { de: 70, a: 85, cle: 'eleve', t: 'élevée' }, { de: 85, a: 110, cle: 'haut', t: 'hypertension' }] },
  pp: { min: 20, max: 90, z: [{ de: 20, a: 40, cle: 'eleve', t: 'étroite' }, { de: 40, a: 60, cle: 'ok', t: 'habituelle' }, { de: 60, a: 90, cle: 'eleve', t: 'large' }] },
  pam: { min: 55, max: 125, z: [{ de: 55, a: 70, cle: 'bas', t: 'basse' }, { de: 70, a: 100, cle: 'ok', t: 'habituelle' }, { de: 100, a: 125, cle: 'eleve', t: 'haute' }] },
  pouls: { min: 40, max: 120, z: [{ de: 40, a: 60, cle: 'sport', t: 'bas, fréquent chez les sportifs' }, { de: 60, a: 100, cle: 'ok', t: 'habituel' }, { de: 100, a: 120, cle: 'eleve', t: 'rapide' }] },
};

export function zone(cle, v) {
  if (v == null) return null;
  const l = ZONES[cle].z;
  return l.find((z) => v < z.a) || l[l.length - 1];
}

/** Catégorie à domicile : le plus défavorable des deux chiffres décide. */
export function categorie(m) {
  if (m.sys >= 135 || m.dia >= 85) return { cle: 'haut', t: 'hypertension (repère à domicile)' };
  if (m.sys >= 120 || m.dia >= 70) return { cle: 'eleve', t: 'élevée' };
  return { cle: 'ok', t: 'non élevée' };
}

const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const moyMesures = (l) => {
  const avecPouls = l.filter((m) => m.pouls);
  return { n: l.length, sys: Math.round(moyenne(l.map((m) => m.sys))), dia: Math.round(moyenne(l.map((m) => m.dia))), pouls: avecPouls.length ? Math.round(moyenne(avecPouls.map((m) => m.pouls))) : null };
};
const decaler = (iso, j) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + j); return d.toISOString().slice(0, 10); };
// Dans un relevé, le moment vient du bloc ; sinon de l'heure.
const moment = (m) => (m.bloc ? m.bloc.split('|')[1] : m.heure < '12:00' ? 'matin' : m.heure >= '17:00' ? 'soir' : 'journee');

/**
 * Lecture sur les nbJours derniers jours (jusqu'à aujourd'hui).
 * joursSeance : Set des dates avec une séance ou une activité.
 */
export function lecture(toutes, { nbJours = 7, aujourdhui, joursSeance = new Set() }) {
  const de = decaler(aujourdhui, -(nbJours - 1));
  return lectureListe(toutes.filter((m) => m.date >= de && m.date <= aujourdhui), { toutes, aujourdhui, joursSeance, de });
}

/** Lecture d'une liste de mesures (un relevé) ; toutes : historique pour la tendance du pouls. */
export function lectureListe(l, { toutes = l, aujourdhui, joursSeance = new Set(), de = l[0]?.date }) {
  const res = { de, n: l.length, alertes: [], pistes: [], contextes: [] };
  if (l.length < 3) return { ...res, insuffisant: true };
  const moy = moyMesures(l);
  Object.assign(res, { moy, pp: moy.sys - moy.dia, pam: pam(moy), categorie: categorie(moy) });

  // Quand en parler au médecin.
  const tresHaute = l.filter((m) => m.sys >= 180 || m.dia >= 110).pop();
  if (tresHaute) res.alertes.push({ grave: true, t: `Une mesure à ${tresHaute.sys}/${tresHaute.dia} le ${tresHaute.date.split('-').reverse().slice(0, 2).join('/')} : refais-la après quelques minutes de repos. Si elle se confirme, consulte rapidement, et en urgence en cas de maux de tête violents, de douleur dans la poitrine ou de troubles de la vue.` });
  if (moy.sys >= 135 || moy.dia >= 85) res.alertes.push({ t: `Ta moyenne à domicile (${moy.sys}/${moy.dia}) atteint le repère de 135/85 : c'est le moment d'en parler à ton médecin, relevé PDF à l'appui.` });
  if (moy.sys < 90 || moy.dia < 60 || (moy.pouls && moy.pouls < 45)) res.alertes.push({ t: 'Tension basse ou pouls très bas : sans gêne, souvent rien d\'inquiétant ; en cas de malaises ou de vertiges, signale-le à ton médecin.' });

  // Pistes, formulées en hypothèses, d'après le profil moyen.
  const { sys, dia } = moy, ecart = res.pp;
  if (ecart > 60 && dia < 75) res.pistes.push(`Écart large (${ecart}) avec une diastolique basse : peut refléter un volume éjecté important à chaque battement, fréquent chez une personne active, ou des vaisseaux dilatés après le sport, la chaleur, un repas ou de l'alcool.`);
  else if (dia >= 80 && ecart < 40) res.pistes.push(`Diastolique haute avec un écart étroit (${ecart}) : souvent observé quand la résistance des petites artères augmente (tonus plus élevé), avec le stress, le café, le manque de sommeil, le sel ou le froid. Un pouls rapide y contribue.`);
  else if (sys >= 135 && dia >= 85) res.pistes.push('Les deux chiffres sont hauts : souvent plusieurs leviers à la fois, le volume sanguin (le sel, qui fait retenir de l\'eau) et la résistance des petites artères (stress, mode de vie).');
  else if (sys < 100 && dia < 65) res.pistes.push('Les deux chiffres sont bas : peut refléter un manque d\'eau, la chaleur, la fatigue ou un lever brusque.');
  else if (sys >= 120 && dia < 70) res.pistes.push('Seule la systolique est dans la zone élevée : ce sont plutôt le volume éjecté à chaque battement et la souplesse des grosses artères qui jouent, par exemple un effort récent, du stress au moment de mesurer ou un café.');
  else if (dia >= 70 && sys < 120) res.pistes.push('Seule la diastolique est dans la zone élevée : c\'est surtout le tonus des petites artères (résistance périphérique) qui joue, sensible au stress, au sommeil, au sel et au café.');
  else if (sys >= 120) res.pistes.push('Les deux chiffres sont dans la zone élevée, sans profil marqué : le débit cardiaque et la résistance des petites artères y participent ensemble. Café, stress, sommeil et sel sont les premiers leviers à observer.');
  else res.pistes.push('Les deux chiffres sont dans la zone non élevée, avec un écart habituel : débit cardiaque, souplesse des artères et résistance des petites artères semblent bien équilibrés.');
  if (moy.pouls && moy.pouls < 60) res.pistes.push(`Pouls moyen de ${moy.pouls} : sous 60, c'est fréquent et normal chez les sportifs entraînés.`);
  else if (moy.pouls && moy.pouls > 90) res.pistes.push(`Pouls moyen de ${moy.pouls} : un cœur rapide laisse moins de temps à la pression pour redescendre. Stress, café, manque d'eau ou récupération après une grosse séance peuvent l'expliquer.`);

  // Pouls du matin sur plusieurs semaines (toutes les mesures, pas seulement la période).
  const matins = (a, b) => toutes.filter((m) => m.pouls && moment(m) === 'matin' && m.date > decaler(aujourdhui, -a) && m.date <= decaler(aujourdhui, -b)).map((m) => m.pouls);
  const recent = matins(21, 0), avant = matins(42, 21);
  if (recent.length >= 3 && avant.length >= 3) {
    const d = Math.round(moyenne(recent) - moyenne(avant));
    if (d <= -3) res.pistes.push(`Ton pouls du matin a baissé de ${-d} en trois semaines : c'est le signe classique d'une endurance qui progresse.`);
    else if (d >= 5) res.pistes.push(`Ton pouls du matin a monté de ${d} en trois semaines : fatigue, récupération incomplète, stress ou début de maladie sont des pistes courantes.`);
  }

  // Variabilité entre mesures rapprochées (même jour, même moment).
  const groupes = new Map();
  for (const m of l) { const k = m.bloc || m.serie || `${m.date}-${moment(m)}`; groupes.set(k, [...(groupes.get(k) || []), m]); }
  const ecarts = [...groupes.values()].filter((g) => g.length > 1).map((g) => Math.max(...g.map((m) => m.sys)) - Math.min(...g.map((m) => m.sys)));
  if (ecarts.length) {
    const e = Math.round(moyenne(ecarts));
    res.variabilite = e <= 10
      ? `Entre deux mesures rapprochées, ta systolique bouge de ${e} mmHg en moyenne : de 5 à 10, c'est le bruit normal. Seules les moyennes comptent.`
      : `Entre deux mesures rapprochées, ta systolique bouge de ${e} mmHg en moyenne, plus que le bruit habituel (5 à 10) : vérifie la posture, les 5 minutes de calme et le silence pendant la mesure.`;
  }

  // Comparaisons de contexte : au moins 3 mesures de chaque côté et plus de 5 mmHg d'écart.
  const a = (ctx) => (m) => (m.contexte || []).includes(ctx);
  const comparer = (nom, avec, sans, libelleSans) => {
    const x = l.filter(avec), y = l.filter(sans);
    if (x.length < 3 || y.length < 3) return;
    const mx = moyMesures(x), my = moyMesures(y);
    const ds = mx.sys - my.sys, dd = mx.dia - my.dia;
    if (Math.abs(ds) <= 5 && Math.abs(dd) <= 5) return;
    const f = (v) => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
    res.contextes.push({ nom, t: `${Math.abs(ds) > 5 ? `${f(ds)} de systolique` : ''}${Math.abs(ds) > 5 && Math.abs(dd) > 5 ? ', ' : ''}${Math.abs(dd) > 5 ? `${f(dd)} de diastolique` : ''}`, detail: `${mx.sys}/${mx.dia} (${x.length} mesures) contre ${my.sys}/${my.dia} ${libelleSans} (${y.length})` });
  };
  comparer('Le matin', (m) => moment(m) === 'matin', (m) => moment(m) === 'soir', 'le soir');
  comparer('Les jours de séance', (m) => joursSeance.has(m.date), (m) => !joursSeance.has(m.date), 'les autres jours');
  comparer('Après un café', a('Après café'), (m) => !a('Après café')(m), 'sans');
  comparer('Après une mauvaise nuit', a('Mal dormi'), a('Bien dormi'), 'après une bonne nuit');
  comparer('Stressé', a('Stressé'), a('Au calme'), 'au calme');
  return res;
}
