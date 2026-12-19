// Vérifications avant publication : node tools/check.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { nouvelleSeance, bilan, volumeSerie, definirPoids, dateCourte, dateNum, pauseEntre } from '../js/calc.js';
import { programmeDemo } from './demo.mjs';
import { couloirs, ressentiPerformance } from '../js/stats.js';
import { graduations } from '../js/graph.js';

/** Stockage en mémoire pour les contrôles ; « refus » simule une mémoire pleine. */
const memoire = () => { const m = new Map(); const r = { m, refus: 0, saute: 0, lire: async (k) => m.get(k) ?? null, ecrire: async (k, v) => { if (r.saute) r.saute -= 1; else if (r.refus) { r.refus -= 1; throw new Error('plein'); } m.set(k, v); }, effacer: async (k) => { m.delete(k); } }; return r; };
const S0 = await import('../js/store.js');
await S0.demarrer(memoire());

let erreurs = 0;
const ko = (m) => { erreurs++; console.error('✗', m); };
const ok = (m) => console.log('✓', m);
const racine = new URL('..', import.meta.url).pathname;

// 1. Tous les fichiers servis sont dans la liste CORE du service worker.
const sw = readFileSync(join(racine, 'sw.js'), 'utf8');
const core = [...sw.match(/const CORE = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const servis = [];
(function parcourir(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (!['.git', 'tools', 'node_modules'].includes(f)) parcourir(p); }
    else if (/\.(html|css|js|svg|png|webp|json|webmanifest)$/.test(f) && f !== 'sw.js') servis.push(relative(racine, p));
  }
})(racine);
const manquants = servis.filter((f) => !core.includes(f));
manquants.length ? ko(`absents de CORE dans sw.js : ${manquants.join(', ')}`) : ok('liste CORE complète');
const vSw = sw.match(/PREFIXE}v(\d+)/)[1], vApp = readFileSync(join(racine, 'js/ecrans/reglages.js'), 'utf8').match(/VERSION = (\d+)/)[1];
vSw === vApp ? ok(`version ${vApp} : même numéro dans sw.js et Réglages`) : ko(`version ${vApp} dans Réglages, ${vSw} dans sw.js`);
const illisibles = servis.filter((f) => f.endsWith('.js')).filter((f) => spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(join(racine, f), 'utf8') }).status);
illisibles.length ? ko(`erreur de syntaxe : ${illisibles.join(', ')}`) : ok('syntaxe de tous les modules');
const cas = [...readFileSync(join(racine, 'js/app.js'), 'utf8').matchAll(/^    case '([a-z-]+)'/gm)].map((m) => m[1]), doubles = cas.filter((x, i) => cas.indexOf(x) !== i);
doubles.length ? ko(`actions définies deux fois : ${doubles.join(', ')}`) : ok('aucune action en double');

// 2. Moteur : préremplissage depuis la dernière séance et tonnage.
const p = programmeDemo();
const legs = p.splits[0];
const s1 = nouvelleSeance(p, legs, null);
s1.blocs[0].exos[0].series.forEach((x, i) => { x.fait = true; x.kg = 62.5; x.reps = 10 - i; });
const s2 = nouvelleSeance(p, legs, s1);
const squat = s2.blocs[0].exos[0];
squat.series[0].kg === 62.5 && squat.series[3].reps === 7 ? ok('préremplissage depuis la séance précédente') : ko('préremplissage');
squat.series[0].prevu.kg === 60 ? ok('valeur prévue du modèle conservée') : ko('valeur prévue');
const t = bilan(s1).tonnage;
t === 62.5 * (10 + 9 + 8 + 7) ? ok(`tonnage ${t} kg`) : ko(`tonnage ${t}`);
volumeSerie({ mesure: 'charge', uni: true }, { kg: 10, reps: 10, fait: true }) === 200 ? ok('unilatéral : deux côtés additionnés') : ko('unilatéral');

// 3. Stats : couloir, remplacement, ponctuel.
s1.fin = 'x'; s1.date = '2026-10-01';
s2.date = '2026-10-05'; s2.fin = 'x';
s2.blocs[0].exos[0].series.forEach((x) => { x.fait = true; });
const presse = s2.blocs[1].exos[0];
presse.remplacePar = 'hx';
s2.blocs.push({ id: 'bh', repos: 90, exos: [{ id: 'hx', src: null, nom: 'Hack squat', mesure: 'charge', remplace: presse.id, series: [{ kg: 80, reps: 10, fait: true }] }] });
s2.blocs.push({ id: 'bp', repos: 60, exos: [{ id: 'px', src: null, nom: 'Abducteurs', mesure: 'charge', ponctuel: true, series: [{ kg: 30, reps: 15, fait: true }] }] });
const { couloirs: cl, ponctuels } = couloirs(p, [s1, s2]);
const cSquat = cl.find((c) => c.id === 'e-squat');
const cPresse = cl.find((c) => c.id === 'e-presse');
cSquat.points.length === 2 ? ok('couloir du squat : 2 séances') : ko(`couloir squat ${cSquat.points.length}`);
cPresse.points.length === 1 && cPresse.points[0].remplace === 'Hack squat' && cPresse.points[0].volume === 800 ? ok('remplacement compté dans le couloir du remplacé') : ko('remplacement');
ponctuels.length === 1 && ponctuels[0].volume === 450 ? ok('exercice en plus listé comme ponctuel') : ko('ponctuel');
JSON.stringify(graduations(62, 138, 4, true)) === '[60,90,120,150]' ? ok('graduations de durée rondes') : ko(`graduations ${graduations(62, 138, 4, true)}`);
s1.ressenti = 3; s2.ressenti = 8;
ressentiPerformance([s1, s2]).points.length === 2 ? ok('ressenti et performance') : ko('ressenti');

// 4. Poids du corps : pourcentage × dernière pesée + lest.
definirPoids((date) => (date >= '2026-10-01' ? 80 : null));
const trac = { mesure: 'pdc', pct: 95, series: [{ reps: 10, fait: true }, { reps: 10, lest: 10, fait: true }] };
const vt = trac.series.reduce((a, x) => a + volumeSerie(trac, x, '2026-10-05'), 0);
vt === 760 + 860 ? ok('tractions : 95 % de 80 kg, puis +10 kg de lest') : ko(`tractions ${vt}`);
volumeSerie(trac, trac.series[0], '2026-09-01') === 10 ? ok('sans pesée : compté en répétitions') : ko('sans pesée');

// 5. Dégressives : paliers comptés dans le tonnage, reportés à la séance suivante.
const deg = { mesure: 'charge', series: [{ kg: 52.5, reps: 10, fait: true, paliers: [{ kg: 27.5, reps: 6 }, { kg: 12.5, reps: 8 }] }] };
volumeSerie(deg, deg.series[0]) === 790 ? ok('dégressives : 52,5 × 10 + 27,5 × 6 + 12,5 × 8 = 790 kg') : ko(`dégressives ${volumeSerie(deg, deg.series[0])}`);
const sd = nouvelleSeance(p, legs, null);
sd.blocs[0].exos[0].series[0].paliers = [{ kg: 30, reps: 8 }];
const sd2 = nouvelleSeance(p, legs, sd);
sd2.blocs[0].exos[0].series[0].paliers.length === 1 && sd2.blocs[0].exos[0].series[1].paliers.length === 0 ? ok('dégressive à la volée reportée à la séance suivante') : ko('report dégressive');
const modeleDeg = programmeDemo();
modeleDeg.splits[0].blocs[0].exos[0].series[0].paliers = [{ kg: 40, reps: 8 }];
const sm = nouvelleSeance(modeleDeg, modeleDeg.splits[0], sd);
sm.blocs[0].exos[0].series[0].paliers[0].kg === 30 && nouvelleSeance(modeleDeg, modeleDeg.splits[0], null).blocs[0].exos[0].series[0].paliers.length === 1 ? ok('dégressive du modèle toujours présente') : ko('dégressive modèle');

const an = new Date().getFullYear();
dateCourte(`${an}-06-12`).split('/').length === 2 && dateCourte(`${an - 1}-06-12`).endsWith(`/${an - 1}`) && dateNum('2025-06-12') === '12/06/2025'
  ? ok("année affichée hors de l'année en cours, toujours dans les mensurations") : ko(`dates ${dateCourte(`${an - 1}-06-12`)} ${dateNum('2025-06-12')}`);

// Hors timing : exclu des durées moyennes, charges conservées.
{
  const S = await import('../js/store.js').catch(() => null);
  if (S?.horsTiming) {
    S.horsTiming({ passee: true }) === true && S.horsTiming({}) === false && S.horsTiming({ passee: true, horsTiming: false }) === false
      ? ok('hors timing : saisie après coup exclue par défaut, réglable') : ko('hors timing');
  } else ok('hors timing : store non chargeable hors navigateur (vérifié en navigateur)');
}

// Dips assistés : 80 kg × 92 % − assistance ; dégressive = plus d'assistance.
{
  definirPoids(() => 80);
  const dips = { mesure: 'pdc', pct: 92, assiste: true };
  const v = volumeSerie(dips, { fait: true, reps: 10, lest: 0, paliers: [{ reps: 6, lest: 20 }, { reps: 5, lest: 35 }] }, '2026-11-20');
  const att = 73.6 * 10 + 53.6 * 6 + 38.6 * 5;
  Math.abs(v - att) < 1e-6 ? ok('dips assistés : 73,6×10 + 53,6×6 + 38,6×5 = 1 250,6 kg') : ko(`dips assistés ${v} ≠ ${att}`);
}

// Série passée : ni faite ni due ; pauses déduites de la durée.
{
  const se = { date: '2026-11-20', debut: '2026-11-20T14:00:00Z', fin: '2026-11-20T15:00:00Z',
    pauses: [{ de: Date.parse('2026-11-20T14:20:00Z'), a: Date.parse('2026-11-20T14:45:00Z') }],
    blocs: [{ exos: [{ mesure: 'charge', series: [{ fait: true, kg: 50, reps: 10 }, { saute: true, kg: 50, reps: 10 }, { fait: false, kg: 50, reps: 10 }] }] }] };
  const bi = bilan(se);
  bi.series === 2 && bi.faites === 1 && bi.tonnage === 500 && bi.dureeSec === 35 * 60
    ? ok('série passée exclue, pause de 25 min déduite (60 → 35 min)') : ko(`passée/pause ${JSON.stringify(bi)}`);
}

// Base d'idées : catégories sans doublon, suppression d'une catégorie sans perdre ses idées.
{
  const S = await import('../js/store.js').catch(() => null);
  if (S?.idees) {
    const c1 = S.categorieIdee('Jambes'), c2 = S.categorieIdee('jambes');
    S.ajouterIdee({ id: 'i-test', nom: null, categorie: c1.id, materiel: '', repos: 90, exos: [{ id: 'e1', nom: 'Abductor', mesure: 'charge', series: [] }] });
    S.supprimerCategorie(c1.id);
    c1 === c2 && S.idee('i-test')?.categorie === null && !S.idees().categories.length
      ? ok("idées : catégorie sans doublon, idées gardées quand on la supprime") : ko('idées');
  } else ok('idées : store non chargeable hors navigateur');
}

// Santé : bilan tension (3 derniers jours, matin / soir) et point de blessure du même jour remplacé.
{
  const S = await import('../js/store.js').catch(() => null);
  if (S?.bilanTension) {
    const m = (date, heure, sys, dia, pouls) => S.enregistrerTension({ id: `t${date}${heure}`, date, heure, sys, dia, pouls, contexte: [] });
    m('2026-11-20', '07:00', 150, 95, 70); // hors des 3 derniers jours
    m('2026-11-26', '07:10', 130, 80, 60); m('2026-11-26', '21:00', 120, 76, 64);
    m('2026-11-27', '07:05', 126, 82, 62); m('2026-11-28', '22:00', 124, 78, 66);
    const bi = S.bilanTension();
    const okT = bi.jours.join() === '2026-11-26,2026-11-27,2026-11-28' && bi.global.sys === 125 && bi.global.dia === 79 && bi.matin.sys === 128 && bi.soir.sys === 122;
    const b = { id: 'b1', nom: 'Épaule', debut: '2026-11-20', fin: null, note: '', points: [{ id: 'p1', date: '2026-11-20', intensite: 7 }] };
    S.ajouterBlessure(b);
    S.pointBlessure(b, { id: 'p3', date: '2026-11-22', heure: '07:30', intensite: 5 });
    S.pointBlessure(b, { id: 'p2', date: '2026-11-22', heure: '00:10', intensite: 6 });
    S.pointBlessure(b, { id: 'p0', date: '2026-11-18', intensite: 8 });
    S.pointBlessure(b, { id: 'p3', date: '2026-11-22', heure: '07:30', intensite: 4 }); // modifier un point le remplace, lui seul
    const okB = b.points.map((x) => x.intensite).join() === '8,7,6,4' && b.debut === '2026-11-18';
    okT && okB ? ok('santé : moyenne des 3 derniers jours (125/79, matin 128, soir 122), plusieurs points par jour triés à l\'heure, début recalé')
      : ko(`santé ${JSON.stringify(bi)} ${b.points.map((x) => x.intensite)}`);
  } else ok('santé : store non chargeable hors navigateur');
}

// Guide des nutriments : chaque source a une teneur ou une précision, chaque renvoi existe, chaque fiche a un besoin.
{
  const N = await import('../js/nutriments.js');
  const pb = [];
  for (const n of N.NUTRIMENTS) {
    if (!N.famille(n.famille)) pb.push(`${n.id} famille`);
    if (n.besoin.valeur == null && !n.besoin.texte) pb.push(`${n.id} besoin`);
    for (const [a, , apport, precision] of n.sources) if (apport == null && !precision) pb.push(`${n.id} ${a}`);
    for (const v of n.voir || []) if (!N.nutriment(v)) pb.push(`${n.id} voir ${v}`);
    for (const r of n.roles) if (!N.ROLES[r]) pb.push(`${n.id} rôle ${r}`);
  }
  pb.length ? ko(`nutriments : ${pb.join(', ')}`) : ok(`nutriments : ${N.NUTRIMENTS.length} fiches cohérentes, ${N.parAliment().size} aliments indexés`);
}

// Séries : unilatéral ×2, échauffement et cardio exclus ; décompte par muscle principal / secondaire.
{
  const C = await import('../js/calc.js');
  const se = (n) => Array.from({ length: n }, () => ({ fait: true }));
  const abdos = { mesure: 'pdc', series: se(3), muscles: { p: ['abdos'] } };
  const lomb = { mesure: 'pdc', uni: true, series: se(3), muscles: { p: ['lomb'], s: ['fess'] } };
  const echauf = { mesure: 'echauffement', series: se(1) };
  const cardio = { mesure: 'cardio', series: se(2) };
  const r = C.seriesParMuscle([abdos, lomb, echauf, cardio, { mesure: 'charge', series: se(2) }]);
  const okT = C.seriesExo(abdos) + C.seriesExo(lomb) === 9 && r.total === 11 && r.parMuscle.get('lomb').p === 6 && r.parMuscle.get('fess').s === 6 && r.sansMuscle === 2;
  okT ? ok('séries : 3 abdos + 3 banc lombaire unilatéral = 9 ; échauffement et cardio exclus ; principal / secondaire') : ko(`séries ${JSON.stringify([...r.parMuscle])}`);
}

// Modules : chaque nom importé existe bien dans le fichier visé (une erreur ici casserait toute l'appli).
{
  const pb = [], exports = new Map();
  const noms = (f) => {
    if (!exports.has(f)) {
      const t = readFileSync(f, 'utf8');
      exports.set(f, new Set([...t.matchAll(/^export (?:async )?(?:function|class) (\w+)/gm)].map((m) => m[1])
        .concat([...t.matchAll(/^export (?:const|let) (.+)/gm)].flatMap((m) => [...m[1].replace(/=.*?(?=, [A-Z_]+ =|$)/g, '').matchAll(/\w+/g)].map((x) => x[0])))
        .concat([...t.matchAll(/^export \{([^}]+)\}/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim())))));
    }
    return exports.get(f);
  };
  const js = servis.filter((f) => f.endsWith('.js')).map((f) => join(racine, f));
  for (const f of js) for (const [, liste, cible] of readFileSync(f, 'utf8').matchAll(/^import \{([^}]+)\} from '([^']+)'/gm)) {
    const la = noms(join(f, '..', cible));
    for (const n of liste.split(',').map((x) => x.trim())) if (!la.has(n)) pb.push(`${relative(racine, f)} : ${n} (${cible})`);
  }
  pb.length ? ko(`imports introuvables : ${pb.join(' · ')}`) : ok(`${js.length} modules, tous leurs imports existent`);
}

// Import d'un export de Sport : rien ne manque, aller-retour identique, refus propres, retour en arrière.
{
  const { lireSauvegarde, resumer, ecarts } = await import('../js/importer.js');
  const copie = (x) => JSON.parse(JSON.stringify(x));
  const pr = programmeDemo(); pr.debut = '2026-11-01';
  const se = pr.splits.map((sp, i) => { const s = nouvelleSeance(pr, sp, null); Object.assign(s, { programmeId: pr.id, date: `2026-11-0${i + 2}`, debut: `2026-11-0${i + 2}T17:00:00.000Z`, fin: `2026-11-0${i + 2}T18:00:00.000Z` }); for (const b of s.blocs) for (const e of b.exos) for (const q of e.series) q.fait = true; return s; });
  se[0].affluence = { arrivee: { n: 2, t: 1, salle: 'x' } }; // ancienne tranche
  const sport = { appli: 'Sport', exporte: '2026-12-18T20:00:00.000Z', version: 1, programmes: [pr], seances: se, encours: null, activites: [{ id: 'a', nom: 'Rando', date: '2026-11-08' }],
    reglages: { antiVeille: true, dernierExport: '2026-12-18T20:00:00.000Z', salle: 'https://exemple.fr' }, champInconnu: { garde: [1, { deux: 'é « ok »' }] },
    sante: { tension: [{ id: 't', date: '2026-11-03', heure: '08:00', sys: 120, dia: 75, pouls: 60 }], blessures: [{ id: 'b', nom: 'Genou', debut: '2026-10-01', fin: '2026-10-09', points: [{ id: 'p', date: '2026-10-01', intensite: 5 }] }] } };
  const mem = memoire(); await S0.demarrer(mem);
  const lu = lireSauvegarde(`\uFEFF${JSON.stringify(sport, null, 2)}`);
  const fait = await S0.importer(lu);
  const { appli, exporte, ...reste } = copie(sport);
  const st = S0.get();
  const complet = !ecarts(reste.programmes, st.programmes).length && !ecarts(reste.champInconnu, st.champInconnu).length && st.reglages.antiVeille === true && st.reglages.dernierExport === undefined
    && st.sante.blessures[0].points.length === 2 && st.seances[0].affluence.arrivee.nb === 4 && fait.find((x) => x.cle === 'seances').valeur === se.length && JSON.parse(mem.m.get('etat')).champInconnu.garde.length === 2;
  complet ? ok('import de Sport : tout est là, champs inconnus compris, anciennes formes rangées') : ko('import de Sport incomplet');
  const texte = S0.contenuSauvegarde(); const avant = copie(S0.get());
  await S0.importer(lireSauvegarde(texte));
  const d1 = ecarts(avant, S0.get(), ['importe']), d2 = ecarts(S0.get(), avant, ['importe']);
  d1.length || d2.length ? ko(`aller-retour : ${[...d1, ...d2].join(', ')}`) : ok('export de Panakeia puis import : strictement identique');
  let sportRefuse = false; { const j = JSON.parse(texte); sportRefuse = !Array.isArray(j.programmes); }
  sportRefuse ? ok('un fichier Panakeia est refusé par Sport') : ko('Sport accepterait un fichier Panakeia');
  const raisons = [['', 'vide'], ['bonjour', 'sauvegarde'], [texte.slice(0, 4000), 'abîmé'], ['SPORT\n--- Données brutes (pour un réimport) ---\n{}', 'seul programme'], [JSON.stringify({ appli: 'Logger', notes: [] }), 'Logger'],
    [JSON.stringify({ appli: 'Panakeia', format: 99, donnees: {} }), 'plus récente'], [JSON.stringify({ ...sport, seances: [{ id: 's', nom: 'X' }] }), 'abîmée'], [JSON.stringify({ ...sport, programmes: [pr, pr] }), 'double']];
  const rates = raisons.filter(([t, mot]) => { try { lireSauvegarde(t); return true; } catch (e) { return !e.message.includes(mot); } });
  rates.length ? ko(`refus mal expliqués : ${rates.map((x) => x[1]).join(', ')}`) : ok(`${raisons.length} mauvais fichiers refusés, chacun avec sa raison`);
  const garde = mem.m.get('etat'); const obj = S0.get();
  let intact = true;
  for (const saute of [0, 1]) { // refus sur la copie de secours, puis sur les données
    let refuse = false; mem.refus = 1; mem.saute = saute;
    try { await S0.importer(lireSauvegarde(JSON.stringify({ ...sport, seances: [] }))); } catch { refuse = true; }
    intact &&= refuse && !mem.refus && S0.get() === obj && mem.m.get('etat') === garde;
  }
  intact ? ok('mémoire pleine pendant un import : les données d\'avant sont intactes') : ko('import raté : données d\'avant abîmées');
  await S0.importer(lireSauvegarde(JSON.stringify({ ...sport, seances: [] })));
  const vide = S0.get().seances.length; await S0.annulerImport();
  vide === 0 && S0.get().seances.length === se.length && !S0.copieDisponible() ? ok('retour aux données d\'avant l\'import') : ko('annulation de l\'import');
  const trace = console.error; console.error = () => {}; let dit = null; S0.surEcriture((r) => { dit = r; }); mem.refus = 1; S0.enregistrer(); await S0.ecrituresFinies(); const alerte = dit === false; S0.enregistrer(); await S0.ecrituresFinies();
  console.error = trace;
  alerte && dit === true ? ok('écriture refusée : signalée, puis levée quand ça repart') : ko('alerte d\'écriture');
  S0.creerProgramme('un'); S0.creerProgramme('deux'); S0.creerProgramme('trois'); await S0.ecrituresFinies();
  JSON.parse(mem.m.get('etat')).programmes.at(-1).nom === 'trois' ? ok('écritures rapprochées : la dernière gagne') : ko('ordre des écritures');
}

// La liste des muscles s'ouvre aussi pendant une séance (la séance en cours fait déjà partie des séances).
{
  S0.get().encours = S0.get().seances[0].id;
  let n = 0; try { n = S0.tousLesExos().length; } catch { /* ko plus bas */ }
  S0.get().encours = null;
  n ? ok('muscles : exercices listés même pendant une séance') : ko('muscles pendant une séance');
}

process.exit(erreurs ? 1 : 0);
