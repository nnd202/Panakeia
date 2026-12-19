// Documents PDF, générés seulement à la demande (au toucher du bouton) puis partagés :
// l'appli n'en garde aucun. Sobres, couleur très discrète, sans nom.
import * as S from './store.js';
import * as M from './maladies.js';
import * as ST from './stats.js';
import { Mise, SERIES, GRIS, ACCENT } from './pdf.js';
import { dateCourte, dateNum, kg, aujourdhui, duree, dureeSeance, texteSerie, seriesExo, seriesParMuscle, MESURES, bilan } from './calc.js';

const ecart = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
const ta = (m) => (m ? `${m.sys}/${m.dia}` : '–');
const pct = (x) => (x == null ? '–' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(Math.round(x * 100))} %`);
const dec = (v, d = 1) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const signe = (x, d = 1) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${dec(Math.abs(x), d)}`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const nouveau = (titre, sousTitre) => new Mise({ titre, sousTitre, date: dateNum(aujourdhui()) });
const etiquettes = (dates, d0) => dates.map((d) => ({ x: ecart(d0, d), t: dateCourte(d, false) }));

// --- Tension : relevés 3/3/3 ------------------------------------------------------------

const momentDe = (m) => (m.bloc.endsWith('matin') ? 'matin' : 'soir');
const cellTA = (m) => (m ? `${ta(m)}${m.pouls ? ` · ${m.pouls}` : ''}` : '');

/** Un relevé dans le document : moyennes, grille type Assurance maladie, courbe, détail. */
function sectionReleve(doc, r, titre) {
  const l = S.mesuresComptees(r);
  const moy = S.moyenneTension(l), matin = S.moyenneTension(l.filter((m) => momentDe(m) === 'matin')), soir = S.moyenneTension(l.filter((m) => momentDe(m) === 'soir'));
  const statut = { complet: 'complet', incomplet: 'incomplet', 'en-cours': 'en cours' }[r.statut];
  doc.section(titre, `${statut}${r.prolonge ? ', prolongé d\'un jour' : ''} · ${pluriel(l.length, 'mesure')}`);
  if (!l.length) { doc.texte('Aucune mesure.'); return; }
  const tuile = (t, m) => ({ titre: t, valeur: m ? `${ta(m)} mmHg` : '–', sous: m ? `${pluriel(m.n, 'mesure')}${m.pouls ? ` · pouls ${m.pouls}` : ''}` : '' });
  doc.chiffres([tuile('Moyenne du relevé', moy), tuile('Matin', matin), tuile('Soir', soir), { titre: 'Pouls moyen', valeur: moy.pouls ? `${moy.pouls} /min` : '–' }]);
  // Grille : une ligne par jour, 3 mesures du matin puis 3 du soir (tension · pouls).
  const dates = [...new Set(r.blocs.map((b) => b.date))].sort();
  const cases = (date, moment) => {
    const b = r.blocs.filter((x) => x.date === date && x.moment === moment);
    if (!b.length) return ['', '', ''];
    const ms = b.flatMap((x) => S.mesuresBloc(r, x));
    const rempl = b.some((x) => x.remplace);
    return [0, 1, 2].map((k) => (ms[k] ? { t: cellTA(ms[k]), couleur: rempl ? GRIS : undefined } : { t: rempl ? 'manqué' : '–', couleur: GRIS }));
  };
  doc.tableau([{ titre: 'Jour', l: 1.3 }, ...['Matin 1', 'Matin 2', 'Matin 3', 'Soir 1', 'Soir 2', 'Soir 3'].map((t) => ({ titre: t, l: 1, align: 'c' }))],
    dates.map((d, i) => [{ t: `J${i + 1} · ${dateCourte(d, true)}`, gras: true }, ...cases(d, 'matin'), ...cases(d, 'soir')]), { taille: 7.8 });
  const rempl = r.blocs.filter((b) => b.remplace);
  if (rempl.length) doc.texte(`Prolongé d'un jour : ${rempl.map((b) => `bloc du ${b.moment} du ${dateNum(b.date)} manqué, remplacé le lendemain du dernier bloc du ${b.moment}`).join(' ; ')}. Les mesures d'un bloc remplacé (en gris) ne comptent pas dans la moyenne.`, { taille: 7.8, couleur: GRIS });
  if (l.length > 2) {
    doc.courbe({
      series: [
        { nom: 'Systolique', points: l.map((m, i) => ({ x: i, y: m.sys })), couleur: SERIES[0] },
        { nom: 'Diastolique', points: l.map((m, i) => ({ x: i, y: m.dia })), couleur: SERIES[1] },
      ],
      etiquettesX: l.map((m, i) => ({ x: i, t: `${dateCourte(m.bloc.split('|')[0], false)} ${momentDe(m)}` })).filter((e, i) => !i || l[i].bloc !== l[i - 1].bloc), seuils: [{ y: 135, t: '135' }, { y: 85, t: '85' }], hauteur: 120,
    });
  }
  const lignes = [];
  for (const b of r.blocs) {
    const ms = S.mesuresBloc(r, b);
    if (!ms.length) continue;
    lignes.push({ groupe: `${b.moment === 'matin' ? 'Matin' : 'Soir'} · ${dateCourte(b.date, true)}${b.remplace ? ' · remplacé, hors moyenne' : ''}` });
    for (const m of ms) {
      const ctx = [m.irregulier ? 'battement irrégulier signalé' : '', m.bras ? `bras ${m.bras === 'G' ? 'gauche' : 'droit'}` : '', ...(m.contexte || []), m.note ? `« ${m.note} »` : ''].filter(Boolean).join(' · ');
      lignes.push([m.date !== b.date ? `${m.heure} (${dateCourte(m.date, false)})` : m.heure, { t: ta(m), gras: true }, m.pouls || '–', { t: ctx, couleur: m.irregulier ? '#9a4a3f' : undefined }]);
    }
  }
  doc.tableau([{ titre: 'Heure', l: 0.9 }, { titre: 'Tension (mmHg)', l: 1.1, align: 'c' }, { titre: 'Pouls', l: 0.6, align: 'c' }, { titre: 'Contexte et note', l: 3.8 }], lignes, { taille: 8 });
}

/** PDF d'un ou plusieurs relevés ; mesures isolées en section à part, sur option. Aucune interprétation. */
export function pdfReleves(ids, { isolees = false } = {}) {
  const rs = ids.map((id) => S.releve(id)).filter(Boolean).sort((a, b) => a.debut.localeCompare(b.debut));
  const fin = (r) => r.fin || aujourdhui();
  const sous = rs.length ? `Règle des 3 · ${rs.length > 1 ? `${rs.length} relevés du ${dateNum(rs[0].debut)} au ${dateNum(fin(rs[rs.length - 1]))}` : `du ${dateNum(rs[0].debut)} au ${dateNum(fin(rs[0]))}`}` : 'Mesures isolées';
  const doc = nouveau(rs.length > 1 ? "Relevés d'automesure tensionnelle" : "Relevé d'automesure tensionnelle", sous);
  doc.texte('Protocole : 3 mesures le matin avant le petit-déjeuner et les médicaments, 3 le soir avant le coucher, 3 jours de suite, assis après 5 minutes de repos. Repères en automesure (ESC 2024), sur la moyenne : non élevée sous 120/70 · élevée de 120/70 à moins de 135/85 · hypertension à partir de 135/85 mmHg.', { taille: 8.2, couleur: GRIS });

  if (rs.length > 1) {
    doc.section('Comparaison des relevés');
    const moys = rs.map((r) => ({ r, l: S.mesuresComptees(r) })).map(({ r, l }) => ({ r, moy: S.moyenneTension(l), matin: S.moyenneTension(l.filter((m) => momentDe(m) === 'matin')), soir: S.moyenneTension(l.filter((m) => momentDe(m) === 'soir')) }));
    doc.tableau([{ titre: 'Relevé', l: 1.8 }, { titre: 'Statut', l: 0.9 }, { titre: 'Mesures', l: 0.7, align: 'c' }, { titre: 'Moyenne', l: 0.9, align: 'c' }, { titre: 'Matin', l: 0.8, align: 'c' }, { titre: 'Soir', l: 0.8, align: 'c' }, { titre: 'Pouls', l: 0.6, align: 'c' }],
      moys.map(({ r, moy, matin, soir }) => [`${dateNum(r.debut)} → ${dateNum(fin(r))}`, { complet: 'complet', incomplet: 'incomplet', 'en-cours': 'en cours' }[r.statut] + (r.prolonge ? ', prolongé' : ''), moy?.n || 0, { t: ta(moy), gras: true }, ta(matin), ta(soir), moy?.pouls || '–']));
    const avec = moys.filter((x) => x.moy);
    if (avec.length > 1) {
      doc.courbe({
        series: [
          { nom: 'Systolique', points: avec.map(({ r, moy }) => ({ x: ecart(rs[0].debut, r.debut), y: moy.sys })), couleur: SERIES[0] },
          { nom: 'Diastolique', points: avec.map(({ r, moy }) => ({ x: ecart(rs[0].debut, r.debut), y: moy.dia })), couleur: SERIES[1] },
        ],
        etiquettesX: avec.map(({ r }) => ({ x: ecart(rs[0].debut, r.debut), t: dateCourte(r.debut, false) })), seuils: [{ y: 135, t: '135' }, { y: 85, t: '85' }], hauteur: 120,
      });
    }
  }
  rs.slice().reverse().forEach((r) => sectionReleve(doc, r, `Relevé du ${dateNum(r.debut)} au ${dateNum(fin(r))}`));

  if (isolees) {
    const l = S.mesuresIsolees().slice().reverse();
    doc.section('Mesures isolées', 'hors protocole, non comptées dans les moyennes');
    if (!l.length) doc.texte('Aucune.');
    else {
      doc.texte('Mesures prises en dehors des relevés, souvent parce que la personne ne se sentait pas bien.', { taille: 8.2, couleur: GRIS });
      doc.tableau([{ titre: 'Date', l: 1.1 }, { titre: 'Heure', l: 0.6 }, { titre: 'Tension', l: 0.9, align: 'c' }, { titre: 'Pouls', l: 0.6, align: 'c' }, { titre: 'Symptômes', l: 1.7 }, { titre: 'Contexte et note', l: 2.2 }],
        l.map((m) => [dateCourte(m.date, true), m.heure, { t: ta(m), gras: true }, m.pouls || '–', (m.symptomes || []).join(', '), [m.irregulier ? 'battement irrégulier signalé' : '', ...(m.contexte || []), m.note ? `« ${m.note} »` : ''].filter(Boolean).join(' · ')]), { taille: 8 });
    }
  }
  doc.note('Mesures prises à domicile et notées dans l\'appli Panakeia. Ce document ne contient aucune interprétation.');
  return doc.octets();
}

// --- Bilan de cycle --------------------------------------------------------------------

const musclesDe = (s, e) => e.muscles || (e.src && S.exoModele(s.programmeId, s.splitId, e.src)?.muscles) || undefined;
const actifs = (b) => b.exos.filter((e) => !e.remplacePar);

function volumeTexte(v, unite) {
  if (v == null) return '–';
  if (unite === 's') return duree(v);
  if (unite === 'min') return `${dec(v, 0)} min`;
  if (unite === 'reps') return `${Math.round(v)} reps`;
  return `${kg(Math.round(v))} kg`;
}

export function pdfBilan(p) {
  const fin = p.fin || aujourdhui();
  const b = S.bilanProgramme(p);
  const seances = S.seancesDe(p.id);
  const doc = nouveau(`Bilan de cycle · ${p.nom}`, `${p.debut ? `du ${dateNum(p.debut)} au ${dateNum(fin)}` : ''} · ${pluriel(b.jours, 'jour')}${p.statut === 'en-cours' ? ' · en cours' : ''}`);
  if (!seances.length) { doc.texte('Pas encore de séance terminée.'); return doc.octets(); }

  doc.section('Chiffres clés');
  doc.chiffres([
    { titre: 'Séances', valeur: String(b.seances), sous: b.activites ? `+ ${pluriel(b.activites, 'activité')} libre${b.activites > 1 ? 's' : ''}` : '' },
    { titre: 'Par semaine', valeur: dec(b.parSemaine), sous: 'séances et activités' },
    { titre: 'Tonnage total', valeur: `${kg(Math.round(b.tonnage))} kg` },
    { titre: 'Par séance', valeur: `${kg(Math.round(b.moyenne))} kg`, sous: 'tonnage moyen' },
    { titre: 'Durée moyenne', valeur: b.dureeMoyenne ? dureeSeance(b.dureeMoyenne) : '–' },
    { titre: 'Repos moyen', valeur: b.reposMoyen ? duree(b.reposMoyen) : '–', sous: b.reposPrevu ? `prévu ${duree(b.reposPrevu)}` : '' },
    { titre: 'Ressenti moyen', valeur: b.ressenti ? `${dec(b.ressenti)}/10` : '–' },
  ]);

  const tonnages = ST.tonnageParSplit(p, seances).filter((x) => x.points.length);
  doc.section('Tonnage par split');
  doc.tableau([{ titre: 'Split', l: 2 }, { titre: 'Séances', l: 0.8, align: 'c' }, { titre: 'Première', l: 1, align: 'd' }, { titre: 'Dernière', l: 1, align: 'd' }, { titre: 'Évolution', l: 0.9, align: 'd' }],
    b.parSplit.filter((x) => x.nb).map((x) => [{ t: x.split.nom, gras: true }, x.nb, `${kg(Math.round(x.debut))} kg`, `${kg(Math.round(x.fin))} kg`, pct(x.evolution)]));
  if (tonnages.some((x) => x.points.length > 1)) {
    const toutes = [...new Set(seances.map((s) => s.date))];
    doc.courbe({
      series: tonnages.map(({ split, points }) => ({ nom: split.nom, couleur: split.couleur, points: points.map((q) => ({ x: ecart(p.debut, q.date), y: q.valeur })) })),
      etiquettesX: etiquettes(toutes, p.debut), hauteur: 150, formatY: (v) => kg(Math.round(v)),
    });
  }

  // Séries par muscle et par semaine
  const exos = [], par = new Map();
  for (const s of seances) for (const bl of s.blocs) for (const e of actifs(bl)) { exos.push(e); par.set(e, s); }
  const v = seriesParMuscle(exos, { faites: true, musclesDe: (e) => musclesDe(par.get(e), e) });
  if (v.parMuscle.size) {
    const semaines = Math.max(1, (ecart(p.debut, fin < aujourdhui() ? fin : aujourdhui()) + 1) / 7);
    const l = S.muscles().filter((m) => v.parMuscle.has(m.id)).map((m) => ({ m, ...v.parMuscle.get(m.id) })).sort((x, y) => y.p - x.p || y.s - x.s);
    doc.section('Séries par muscle', 'par semaine en moyenne · clair : en soutien');
    doc.barres(l.map((x) => ({ nom: x.m.nom, a: x.p / semaines, b: x.s / semaines, texte: `${x.p ? dec(x.p / semaines) : ''}${x.s ? `${x.p ? ' ' : ''}+${dec(x.s / semaines)}` : ''}` })));
    if (v.sansMuscle) doc.texte(`${dec(v.sansMuscle / semaines)} série(s) par semaine sans muscle indiqué.`, { taille: 8, couleur: GRIS });
  }

  const { couloirs, ponctuels } = ST.couloirs(p, seances);
  const faits = couloirs.filter((c) => c.points.length);
  if (faits.length) {
    doc.section('Progression des exercices', 'volume de la première et de la dernière séance');
    const lignes = [];
    for (const sp of p.splits) {
      const l = faits.filter((c) => c.splitId === sp.id);
      if (!l.length) continue;
      lignes.push({ groupe: sp.nom });
      for (const c of l) {
        const der = c.points[c.points.length - 1];
        lignes.push([{ t: `${c.nom}${c.retire ? ' (retiré)' : ''}`, gras: true }, c.points.length, volumeTexte(c.debut, c.unite), volumeTexte(c.fin, c.unite), pct(c.evolution), { t: der.texte, taille: 7.6 }]);
      }
    }
    doc.tableau([{ titre: 'Exercice', l: 1.9 }, { titre: 'Séances', l: 0.65, align: 'c' }, { titre: 'Début', l: 0.95, align: 'd' }, { titre: 'Dernière', l: 0.95, align: 'd' }, { titre: 'Évol.', l: 0.65, align: 'd' }, { titre: 'Dernière fois', l: 2.6 }], lignes, { taille: 8 });
  }

  const ress = seances.filter((s) => s.ressenti);
  if (ress.length > 1) {
    doc.section('Ressenti', 'note de fin de séance, sur 10');
    doc.courbe({ series: [{ points: ress.map((s) => ({ x: ecart(p.debut, s.date), y: s.ressenti })), couleur: SERIES[0] }], etiquettesX: etiquettes(ress.map((s) => s.date), p.debut), yMin: 0, yMax: 10, hauteur: 110 });
  }

  if (ponctuels.length) {
    doc.section('Exercices en plus');
    doc.tableau([{ titre: 'Date', l: 1 }, { titre: 'Exercice', l: 1.6 }, { titre: 'Séries faites', l: 3.4 }], ponctuels.map((x) => [dateCourte(x.date, true), x.nom, x.texte]));
  }
  return doc.octets();
}

// --- Structure d'un programme ----------------------------------------------------------

/** Séries prévues : « 4 × 60 kg × 10 » si toutes identiques, sinon la liste. */
function textePrevu(e) {
  if (e.mesure === 'echauffement') return 'Échauffement';
  const t = e.series.map((x) => texteSerie(e, x));
  if (!t.length) return '–';
  return t.every((x) => x === t[0]) ? `${t.length} × ${t[0]}` : t.join(' · ');
}

const nomsMuscles = (m) => {
  if (!m) return '';
  const n = (ids) => ids.map((id) => S.muscle(id)?.nom).filter(Boolean).join(', ');
  return [n(m.p || []), m.s?.length ? `(${n(m.s)})` : ''].filter(Boolean).join(' ');
};

export function pdfStructure(p) {
  const total = p.splits.reduce((t, sp) => t + sp.blocs.flatMap((b) => b.exos).reduce((a, e) => a + seriesExo(e), 0), 0);
  const doc = nouveau(`Programme · ${p.nom}`, `${pluriel(p.splits.length, 'split')} · ${pluriel(total, 'série')} par tour${p.debut ? ` · depuis le ${dateNum(p.debut)}` : ''}`);
  for (const sp of p.splits) {
    const exos = sp.blocs.flatMap((b) => b.exos);
    const n = exos.reduce((a, e) => a + seriesExo(e), 0);
    doc.section(sp.nom, `${pluriel(n, 'série')} · ${pluriel(exos.length, 'exercice')}`);
    const lignes = [];
    sp.blocs.forEach((b, i) => b.exos.forEach((e, k) => {
      const rep = b.exos.length > 1 ? `${i + 1}${'abcdefgh'[k]}` : `${i + 1}`;
      const precisions = [e.uni ? 'unilatéral' : '', e.mesure === 'pdc' ? `poids du corps${e.pct ? ` ${e.pct} %` : ''}${e.assiste ? ', assisté' : ''}` : '', e.mesure === 'temps' || e.mesure === 'cardio' ? MESURES[e.mesure].toLowerCase() : ''].filter(Boolean).join(', ');
      lignes.push([
        { t: rep, couleur: GRIS }, { t: e.nom + (precisions ? ` (${precisions})` : ''), gras: true },
        textePrevu(e), k === 0 && b.repos ? duree(b.repos) : '', { t: nomsMuscles(e.muscles), taille: 7.6 },
      ]);
      if (e.note) lignes.push(['', { t: e.note, couleur: GRIS, taille: 7.6 }, '', '', '']);
    }));
    doc.tableau([{ titre: '', l: 0.35 }, { titre: 'Exercice', l: 2.2 }, { titre: 'Séries prévues', l: 2.6 }, { titre: 'Repos', l: 0.6, align: 'c' }, { titre: 'Muscles (en soutien)', l: 1.9 }], lignes, { zebre: false });
  }
  const v = seriesParMuscle(p.splits.flatMap((sp) => sp.blocs.flatMap((b) => b.exos)));
  if (v.parMuscle.size) {
    const l = S.muscles().filter((m) => v.parMuscle.has(m.id)).map((m) => ({ m, ...v.parMuscle.get(m.id) })).sort((x, y) => y.p - x.p || y.s - x.s);
    doc.section('Séries par muscle', 'sur un tour de tous les splits · clair : en soutien');
    doc.barres(l.map((x) => ({ nom: x.m.nom, a: x.p, b: x.s, texte: `${x.p || ''}${x.s ? `${x.p ? ' ' : ''}+${x.s}` : ''}` })));
    if (v.sansMuscle) doc.texte(`${pluriel(v.sansMuscle, 'série')} sans muscle indiqué.`, { taille: 8, couleur: GRIS });
  }
  doc.note('Unilatéral : chaque côté compte, donc deux séries par série notée. Échauffements et cardio ne comptent pas dans les séries.');
  return doc.octets();
}

// --- Mensurations ----------------------------------------------------------------------

export function pdfMensurations() {
  const c = S.corps();
  const mesures = c.mesures;
  const dates = [...new Set(mesures.map((m) => m.date))].sort();
  const pts = c.points.filter((pt) => mesures.some((m) => m.valeurs[pt.id] != null));
  const doc = nouveau('Mensurations', dates.length ? `du ${dateNum(dates[0])} au ${dateNum(dates[dates.length - 1])} · ${pluriel(mesures.length, 'mesure')}` : '');
  if (!dates.length) { doc.texte('Aucune mesure.'); return doc.octets(); }

  const rep = S.reperesCorps();
  if (rep.length) {
    const der = rep[rep.length - 1], z = S.zoneWhtr(der.whtr);
    const mg = rep.filter((x) => x.ffmiN != null), dm = mg[mg.length - 1];
    doc.section('Repères liés au tour de taille', `taille ${kg(S.taille())} cm · pas d'IMC`);
    doc.chiffres([
      { titre: 'Tour de taille / taille', valeur: dec(der.whtr, 2), sous: z.t },
      { titre: 'Graisse estimée (RFM)', valeur: `${dec(der.rfm)} %`, sous: rep.length > 1 ? `${signe(der.rfm - rep[0].rfm)} pt depuis le ${dateNum(rep[0].date)}` : 'à suivre dans le temps' },
      { titre: 'FFMI normalisé', valeur: dm ? dec(dm.ffmiN) : '–', sous: dm ? `brut ${dec(dm.ffmi)} · masse maigre ${dec(dm.maigre)} kg` : 'pesée nécessaire' },
      { titre: 'Tour de taille', valeur: `${kg(der.tour)} cm`, sous: dateNum(der.date) },
    ]);
    doc.texte("Tour de taille / taille (NICE 2022) : de 0,4 à 0,49 rien de particulier, de 0,5 à 0,59 vigilance, 0,6 et plus agir. Graisse estimée (RFM, Woolcott et Bergman 2018, homme) : 64 − 20 × taille / tour de taille ; sans seuil validé, à suivre en tendance. FFMI : masse maigre / taille², normalisé à 1,80 m ; repère vers 25, limite haute naturelle décrite (Kouri 1995). Poids du même jour ou le plus proche. Tour de taille mesuré à mi-chemin entre le bas des côtes et le haut des hanches.", { taille: 7.8, couleur: GRIS });
    if (rep.length > 1) {
      const d0 = rep[0].date, et = etiquettes(rep.map((x) => x.date), d0);
      doc.courbes([
        { titre: 'Tour de taille / taille', series: [{ points: rep.map((x) => ({ x: ecart(d0, x.date), y: x.whtr })) }], etiquettesX: et, seuils: [{ y: 0.5, t: '0,5' }, { y: 0.6, t: '0,6' }], formatY: (v) => dec(v, 2) },
        { titre: 'Graisse estimée (%)', series: [{ points: rep.map((x) => ({ x: ecart(d0, x.date), y: x.rfm })) }], etiquettesX: et },
        ...(mg.length > 1 ? [{ titre: 'FFMI normalisé', series: [{ points: mg.map((x) => ({ x: ecart(d0, x.date), y: x.ffmiN })) }], etiquettesX: etiquettes(mg.map((x) => x.date), d0), seuils: [{ y: 25, t: '25' }] }] : []),
      ]);
    }
    doc.tableau([{ titre: 'Date', l: 1.1 }, { titre: 'Tour', l: 0.8, align: 'd' }, { titre: 'Rapport', l: 0.8, align: 'd' }, { titre: 'Graisse est.', l: 0.9, align: 'd' }, { titre: 'Poids utilisé', l: 1.2, align: 'd' }, { titre: 'Masse maigre', l: 1, align: 'd' }, { titre: 'FFMI', l: 0.7, align: 'd' }, { titre: 'FFMI norm.', l: 0.8, align: 'd' }],
      rep.slice().reverse().map((x) => [dateNum(x.date), `${kg(x.tour)} cm`, dec(x.whtr, 2), `${dec(x.rfm)} %`, x.poids ? `${kg(x.poids)} kg${x.datePoids !== x.date ? ` (${dateCourte(x.datePoids, false)})` : ''}` : '–', x.maigre ? `${dec(x.maigre)} kg` : '–', x.ffmi ? dec(x.ffmi) : '–', x.ffmiN ? { t: dec(x.ffmiN), gras: true } : '–']), { taille: 8 });
  }

  doc.section('Évolution', 'première et dernière mesure de chaque point');
  doc.tableau([{ titre: 'Point', l: 2 }, { titre: 'Première', l: 1.6, align: 'd' }, { titre: 'Dernière', l: 1.6, align: 'd' }, { titre: 'Écart', l: 0.9, align: 'd' }],
    pts.map((pt) => {
      const s = S.serieCorps(pt.id), a = s[0], z = s[s.length - 1];
      return [{ t: pt.nom, gras: true }, `${kg(a.valeur)} ${pt.unite} · ${dateNum(a.date)}`, s.length > 1 ? `${kg(z.valeur)} ${pt.unite} · ${dateNum(z.date)}` : '–', s.length > 1 ? `${signe(z.valeur - a.valeur)} ${pt.unite}` : ''];
    }));

  doc.section('Toutes les mesures');
  for (let i = 0; i < dates.length; i += 6) {
    const ds = dates.slice(i, i + 6);
    doc.tableau([{ titre: 'Point', l: 2 }, ...ds.map((d) => ({ titre: dateNum(d), l: 1, align: 'd' }))],
      pts.filter((pt) => ds.some((d) => mesures.some((m) => m.date === d && m.valeurs[pt.id] != null))).map((pt) => [pt.nom, ...ds.map((d) => {
        const m = mesures.filter((x) => x.date === d && x.valeurs[pt.id] != null).pop();
        return m ? `${kg(m.valeurs[pt.id])} ${pt.unite}` : '';
      })]), { taille: 8 });
  }

  const courbes = pts.map((pt) => ({ pt, s: S.serieCorps(pt.id) })).filter((x) => x.s.length > 1);
  if (courbes.length) {
    doc.section('Courbes');
    doc.courbes(courbes.map(({ pt, s }) => ({ titre: `${pt.nom} (${pt.unite})`, series: [{ points: s.map((x) => ({ x: ecart(s[0].date, x.date), y: x.valeur })), couleur: ACCENT }], etiquettesX: etiquettes(s.map((x) => x.date), s[0].date), formatY: (v) => kg(v) })));
  }
  const notes = mesures.filter((m) => m.note);
  if (notes.length) {
    doc.section('Notes');
    doc.tableau([{ titre: 'Date', l: 1 }, { titre: 'Note', l: 5 }], notes.slice().reverse().map((m) => [dateNum(m.date), m.note]));
  }
  return doc.octets();
}

// --- Suivi de blessure -----------------------------------------------------------------

const hm = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '');

/** Chronologie d'un suivi : points d'intensité (à l'heure), séances (tonnage, ressenti, note), activités libres. */
export function pdfBlessure(b) {
  const fin = b.fin || aujourdhui();
  const jours = ecart(b.debut, fin) + 1;
  const pic = Math.max(...b.points.map((x) => x.intensite), 0);
  const prem = b.points[0], der = b.points[b.points.length - 1];
  const doc = nouveau(`Suivi · ${b.nom}`, `du ${dateNum(b.debut)} au ${b.fin ? dateNum(b.fin) : `${dateNum(fin)} (en cours)`} · ${pluriel(jours, 'jour')}`);
  const { seances, libres } = S.activiteEntre(b.debut, fin);

  doc.section('En bref');
  doc.chiffres([
    { titre: 'Durée du suivi', valeur: pluriel(jours, 'jour'), sous: b.fin ? 'terminé' : 'en cours' },
    { titre: 'Intensité', valeur: prem && der ? `de ${prem.intensite} à ${der.intensite} /10` : '–', sous: 'première et dernière note' },
    { titre: 'Pic', valeur: `${pic}/10`, sous: pluriel(b.points.length, 'point') },
    { titre: 'Séances pendant le suivi', valeur: String(seances.length), sous: libres.length ? `+ ${pluriel(libres.length, 'activité')} libre${libres.length > 1 ? 's' : ''}` : '' },
  ]);
  if (b.note) doc.texte(b.note, { taille: 8.8, couleur: GRIS });

  if (b.points.length) {
    doc.section('Intensité', '0 aucune douleur · 10 insupportable · carrés : séances');
    const enJours = (date, heure) => ecart(b.debut, date) + (heure ? (Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3, 5))) / 1440 : 0.5);
    const dates = [...new Set([...b.points.map((x) => x.date), ...seances.map((x) => x.date)])].sort();
    doc.courbe({
      // Reprise datée : un 0 juste avant, pour que le repos reste plat et la montée franche.
      series: [{ points: (() => { const sures = new Set((b.periodes || []).filter((x) => x.sure && x.reprise).map((x) => x.reprise));
        return b.points.flatMap((x) => { const p = { x: enJours(x.date, x.heure), y: x.intensite }; return sures.has(x.id) ? [{ x: p.x - 0.0005, y: 0 }, p] : [p]; }); })(), couleur: '#b07a62' }],
      bande: [...seances.map((x) => ({ x: enJours(x.date, hm(x.debut)), couleur: x.couleur })), ...libres.map((x) => ({ x: enJours(x.date, x.heureDebut), couleur: CLAIR_ACT }))],
      etiquettesX: dates.map((d) => ({ x: ecart(b.debut, d) + 0.5, t: dateCourte(d, false) })), yMin: 0, yMax: 10, hauteur: 130,
    });
  }

  // Chronologie : tout dans l'ordre du temps.
  const evts = [
    ...b.points.map((x) => ({ cle: `${x.date} ${x.heure || '12:00'}`, date: x.date, heure: x.heure || '', type: { t: x.type === 'fermeture' ? "Je n'ai plus mal (0/10)" : x.type === 'reprise' ? `Reprise ${x.intensite}/10` : `Douleur ${x.intensite}/10`, gras: true, couleur: '#8a5a45' }, detail: x.note || '' })),
    ...seances.map((x) => {
      const bi = bilan(x);
      const d = [bi.tonnage ? `tonnage ${kg(Math.round(bi.tonnage))} kg` : '', bi.dureeSec ? `durée ${dureeSeance(bi.dureeSec)}` : '', x.ressenti ? `ressenti ${x.ressenti}/10` : '', x.note ? `« ${x.note} »` : ''].filter(Boolean).join(' · ');
      return { cle: `${x.date} ${hm(x.debut) || '12:00'}`, date: x.date, heure: hm(x.debut), type: { t: `Séance ${x.nom}`, gras: true }, detail: `${x.programmeNom}${d ? ` · ${d}` : ''}` };
    }),
    ...libres.map((x) => ({ cle: `${x.date} ${x.heureDebut || '12:00'}`, date: x.date, heure: x.heureDebut || '', type: { t: x.nom, gras: true }, detail: ['activité libre', x.distance ? `${dec(x.distance)} km` : '', x.deplus ? `D+ ${x.deplus} m` : '', x.note ? `« ${x.note} »` : ''].filter(Boolean).join(' · ') })),
  ].sort((a, c) => a.cle.localeCompare(c.cle));
  doc.section('Chronologie');
  const lignes = [];
  let jour = null;
  for (const e of evts) {
    if (e.date !== jour) { jour = e.date; lignes.push({ groupe: `${dateCourte(e.date, true)} · jour ${ecart(b.debut, e.date) + 1}` }); }
    lignes.push([e.heure, e.type, e.detail]);
  }
  doc.tableau([{ titre: 'Heure', l: 0.6 }, { titre: 'Quoi', l: 1.5 }, { titre: 'Détail', l: 4.2 }], lignes);
  doc.note('Points notés par la personne (intensité ressentie de 0 à 10). Séances et activités issues de l\'appli Panakeia. Aucune interprétation.');
  return doc.octets();
}
const CLAIR_ACT = '#b9c0c7';

// --- Suivi de maladie -------------------------------------------------------------------

/** Étapes, intensité, symptômes et température, séances : des faits, dans l'ordre. */
export function pdfMaladie(m) {
  const debut = M.debutDe(m), fin = M.finDe(m) || aujourdhui();
  const b = M.bilanMaladie(m);
  const doc = nouveau(`Suivi · ${M.nomDe(m)}`, `${M.TYPES[m.type]} · du ${dateNum(debut)} au ${M.finDe(m) ? dateNum(fin) : `${dateNum(fin)} (en cours)`}`);
  const { seances, libres } = S.activiteEntre(debut, fin);
  doc.section('En bref');
  doc.chiffres([
    { titre: 'Malade', valeur: pluriel(b.malade, 'jour') },
    { titre: 'Convalescence', valeur: pluriel(b.convalescence, 'jour') },
    { titre: 'Pic', valeur: b.pic == null ? '–' : `${b.pic}/10`, sous: pluriel(m.points.length, 'point') },
    { titre: 'Température maximum', valeur: b.temperature ? `${dec(b.temperature)} °C` : '–' },
  ]);
  if (m.note) doc.texte(m.note, { taille: 8.8, couleur: GRIS });
  if (m.points.length > 1) {
    doc.section('Intensité', '0 rien · 10 cloué au lit · carrés : séances');
    const enJours = (date, heure) => ecart(debut, date) + (heure ? (+heure.slice(0, 2) * 60 + +heure.slice(3, 5)) / 1440 : 0.5);
    const dates = [...new Set(m.points.map((x) => x.date))];
    doc.courbe({ series: [{ points: m.points.map((x) => ({ x: enJours(x.date, x.heure), y: x.intensite })), couleur: '#b07a62' }],
      bande: [...seances.map((x) => ({ x: enJours(x.date, hm(x.debut)), couleur: x.couleur })), ...libres.map((x) => ({ x: enJours(x.date, x.heureDebut), couleur: CLAIR_ACT }))],
      etiquettesX: dates.map((d) => ({ x: ecart(debut, d) + 0.5, t: dateCourte(d, false) })), yMin: 0, yMax: 10, hauteur: 120 });
  }
  doc.section('Étapes');
  doc.tableau([{ titre: 'Étape', l: 1.5 }, { titre: 'Depuis le', l: 1.5 }, { titre: 'Durée', l: 1.5 }], m.etapes.map((e) => { const p = M.periodes(m).find((x) => x.de === e.depuis); return [{ t: M.ETATS[e.etat], gras: true }, dateNum(e.depuis), p ? pluriel(p.jours, 'jour') : '']; }));
  if (m.points.length) {
    doc.section('Points');
    doc.tableau([{ titre: 'Date', l: 1.1 }, { titre: 'Heure', l: 0.6 }, { titre: 'Intensité', l: 0.8 }, { titre: 'Température', l: 1 }, { titre: 'Symptômes et note', l: 3.6 }],
      m.points.map((x) => [dateNum(x.date), x.heure || '', { t: `${x.intensite}/10`, gras: true }, x.temperature ? `${dec(x.temperature)} °C` : '', [x.symptomes?.join(', '), x.note].filter(Boolean).join(' · ')]));
  }
  doc.note("Points notés par la personne (intensité ressentie de 0 à 10). Séances issues de l'appli Panakeia. Aucune interprétation.");
  return doc.octets();
}
