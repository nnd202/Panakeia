// Écran : seance.
import * as S from '../store.js';
import { MESURES, accepteDegressif, aujourdhui, bilan, copieMuscles, dateCourte, duree, dureeSeance, enKg, enPause, kg, pauseEntre, seriesExo, signeLest, texteSerie, uid, volumeSerie } from '../calc.js';
import { fenetreDate } from '../ecrans/activites.js';
import { boutonConseils, brancherLiens, champConseils, copieLiens, fenetreConseils, fenetreModifierConseils, lireLiens } from '../ecrans/liens.js';
import { blocVolume, brancherMuscles, champMuscles, lireMuscles } from '../ecrans/muscles.js';
import { reperesSeance } from '../ecrans/reperes.js';
import { encartAffluence } from '../ecrans/salle.js';
import { ajouterPalier, champPct, lignePalier, lirePaliers, pctSuggere } from '../ecrans/split.js';
import { I } from '../icones.js';
import { U, aller, app, champsMesure, confirmerDeux, couche, esc, fermer, flottant, lireFacultatif, lireMesure, majuscule, nb, num, ouvrirFenetre, stepper, toast, vide } from '../ui.js';

// Séance affichée : la modification d'une séance passée (#/edition) ou la séance en cours.
export const active = () => (location.hash.startsWith('#/edition') ? S.seanceEdition() : S.seanceEnCours());

// --- Séance -------------------------------------------------------------------------

export const actifs = (b) => b.exos.filter((e) => !e.remplacePar);
function nbTours(b) { return Math.max(0, ...actifs(b).map((e) => e.series.length)); }
function blocFini(b) { return actifs(b).every((e) => e.series.length && e.series.every((x) => x.fait || x.saute)); }
const blocEntame = (b) => actifs(b).some((e) => e.series.some((x) => x.fait || x.saute));

/** Une série dont il manque une valeur à saisir. */
export function serieIncomplete(e, s) {
  if (e.mesure === 'charge') return vide(s.kg) || vide(s.reps);
  if (e.mesure === 'pdc') return vide(s.reps);
  if (e.mesure === 'temps') return vide(s.sec);
  if (e.mesure === 'cardio') return vide(s.min);
  return false;
}

function valeurs(e, s) {
  const u = e.uni ? '<i>/côté</i>' : '';
  if (e.mesure === 'temps') return `<span class="v"><b>${nb(s.sec)}</b> s${u}</span>`;
  if (e.mesure === 'cardio') return `<span class="v"><b>${nb(s.min, kg)}</b> min</span>`;
  if (e.mesure === 'echauffement') return `<span class="v">${s.fait ? 'Fait' : 'À faire'}</span>`;
  if (e.mesure === 'pdc') return `<span class="v"><b>${nb(s.reps)}</b> reps${u}</span>${s.lest ? `<span class="v"><b>${signeLest(e)}${kg(s.lest)}</b> kg</span>` : ''}`;
  return `<span class="v v-kg"><b>${nb(s.kg, kg)}</b> kg</span><span class="v"><b>${nb(s.reps)}</b> reps${u}</span>`;
}

/** Écart d'une série validée avec la même série de la dernière séance du split : { v, unite }, ou rien. */
function ecartSerie(e, s, pe, si, date, datePrec) {
  const p = pe?.series[si];
  if (e.pause) return null;
  if (!s.fait || !p?.fait || e.mesure === 'echauffement' || pe.mesure !== e.mesure) return null;
  const v = (x, d) => volumeSerie(e, { ...x, fait: true }, d);
  const unite = enKg(e, date) ? 'kg' : e.mesure === 'temps' ? 's' : 'reps';
  return { v: Math.round((v(s, date) - v(p, datePrec)) * 10) / 10, unite };
}

/** « +40 », « −20 », « 0 » : tonnage de la série comparé à la dernière fois. Les chiffres suffisent, sans point (v24). */
function marqueEcart(x) {
  if (!x) return '';
  const t = x.v > 0 ? `+${kg(x.v)}` : x.v < 0 ? `\u2212${kg(-x.v)}` : '0';
  // En kg, pas d'unité : c'est le tonnage de la série, comme sous le titre.
  return `<span class="ecart-serie ${x.v > 0 ? 'plus' : x.v < 0 ? 'moins' : 'egal'}" aria-label="${x.v > 0 ? 'Plus' : x.v < 0 ? 'Moins' : 'Autant'} que la dernière fois">${t}${x.v && x.unite !== 'kg' ? `<small>${x.unite}</small>` : ''}</span>`;
}

function ligneSerie(b, e, si, numero, dern, date) {
  const s = e.series[si];
  if (!s || e.pause) return '';
  const d = dern.get(e.id);
  const ecart = ecartSerie(e, s, d?.pe, si, date, d?.seance.date);
  return `
    <div class="serie ${s.fait ? 'faite' : ''} ${s.saute ? 'sautee' : ''}">
      <span class="serie-num">${numero}</span>
      <button class="serie-valeur" data-action="editer-serie" data-bloc="${b.id}" data-exo="${e.id}" data-i="${si}">
        ${valeurs(e, s)}${marqueEcart(ecart)}
      </button>
      ${s.saute
        ? `<button class="coche passee" data-action="reprendre-serie" data-bloc="${b.id}" data-exo="${e.id}" data-i="${si}" aria-label="Série passée : la reprendre">${I.passer}</button>`
        : `<button class="coche" data-action="cocher" data-bloc="${b.id}" data-exo="${e.id}" data-i="${si}" aria-label="Valider la série">${I.check}</button>`}
    </div>
    ${accepteDegressif(e) && s.paliers?.length ? `<button class="paliers-serie ${s.fait ? 'faite' : ''}" data-action="editer-serie" data-bloc="${b.id}" data-exo="${e.id}" data-i="${si}">
      ${s.paliers.map((p) => `<span class="palier">↘ ${e.mesure === 'pdc'
        ? `<b>${nb(p.reps)}</b> reps${p.lest ? ` ${signeLest(e)}${kg(p.lest)} kg` : ''}`
        : `<b>${nb(p.kg, kg)}</b> kg × <b>${nb(p.reps)}</b>`}</span>`).join('')}
    </button>` : ''}`;
}

function etiquettes(e, s) {
  const t = [];
  if (e.uni) t.push('Unilatéral');
  if (e.remplace) {
    const r = s.blocs.flatMap((b) => b.exos).find((x) => x.id === e.remplace);
    t.push(`Remplace ${r ? r.nom : ''}`);
  }
  if (e.ponctuel) t.push('En plus');
  if (e.mesure === 'pdc' && e.assiste) t.push('Assisté : la charge aide');
  return t.map((x) => `<span class="etiquette">${esc(x)}</span>`).join('');
}

/**
 * Heure de fin d'un bloc : prise au moment où sa dernière série est cochée.
 * Sa durée part du repère précédent : le dernier bloc terminé avant lui (quel que soit
 * l'ordre affiché), sinon le début de la séance. Pas de minutage pour une séance saisie
 * après coup ni en modification.
 */
export function majFinBloc(s, b) {
  if (!b || s.passee || s.edition || !s.debut) return;
  if (!blocFini(b) || actifs(b).every((e) => e.pause)) { delete b.finA; delete b.duree; return; } // tout en pause : aucune durée
  if (b.finA) return;
  b.finA = Date.now();
  const avant = s.blocs.filter((x) => x !== b && x.finA && x.finA <= b.finA).map((x) => x.finA);
  const repere = avant.length ? Math.max(...avant) : new Date(s.debut).getTime();
  b.duree = Math.max(0, Math.round((b.finA - repere - pauseEntre(s, repere, b.finA)) / 1000));
}

export const heureCourte = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const minutes = (sec) => `${Math.max(1, Math.round(sec / 60))} min`;

/**
 * Estimation enchaînée des blocs restants.
 * Point de départ : la fin du dernier exercice terminé (sinon le début de la séance), plus les pauses depuis.
 * Cocher une série ne bouge rien ; seuls la fin d'un exercice, l'ordre et les pauses comptent.
 * L'exercice en cours (déjà entamé, sinon le premier restant) passe en tête ; s'il dépasse son heure
 * prévue, le retard s'affiche et les suivants partent de maintenant.
 */
function estimations(s) {
  const res = new Map();
  if (!s.debut || s.passee || s.edition) return res;
  const moy = S.dureesMoyennes(s.programmeId, s.splitId);
  const repere = Math.max(new Date(s.debut).getTime(), ...s.blocs.filter((b) => b.finA).map((b) => b.finA));
  const maintenant = Date.now();
  const restants = s.blocs.filter((b) => actifs(b).length && !blocFini(b) && !actifs(b).every((e) => e.pause) && !b.exos.every((e) => e.mesure === 'echauffement'));
  const encours = restants.find(blocEntame);
  const ordre = encours ? [encours, ...restants.filter((b) => b !== encours)] : restants;
  let curseur = repere + pauseEntre(s, repere, maintenant);
  ordre.forEach((b, k) => {
    const m = b.src ? moy.get(b.src) : null;
    if (m) curseur += m * 1000;
    const r = m ? { moyenne: m, fin: curseur } : { inconnu: true };
    if (k === 0 && maintenant > curseur) { if (m) r.retard = maintenant - curseur; curseur = maintenant; }
    res.set(b.id, r);
  });
  return res;
}

/** « Fin estimée vers 18:40 » : fin du dernier bloc restant ; « au plus tôt » si un bloc n'a pas encore de durée moyenne. */
function finEstimee(est) {
  const l = [...est.values()];
  if (!l.length) return '';
  const fins = l.filter((e) => e.fin).map((e) => e.fin);
  if (!fins.length) return '';
  // Bloc en cours déjà en retard : il ne finira pas avant maintenant.
  const enRetard = l.some((e) => e.retard), fin = Math.max(...fins, enRetard ? Date.now() : 0);
  const plusTot = l.some((e) => e.inconnu) || fin > Math.max(...fins);
  return `Fin estimée vers ${heureCourte(fin)}${plusTot ? ' au plus tôt' : ''}`;
}

function ligneTemps(s, b, est) {
  if ((s.edition || s.passee) && actifs(b).length && !b.exos.every((e) => e.mesure === 'echauffement')) {
    return `<button class="bloc-temps modifiable ${b.duree != null ? 'fini' : ''}" data-action="duree-bloc" data-bloc="${b.id}">${I.chrono}${b.duree != null ? `${b.finA ? `fini à ${heureCourte(b.finA)} · ` : ''}${minutes(b.duree)}` : 'durée ?'} <span class="crayon">${I.crayon}</span></button>`;
  }
  if (b.finA && b.duree != null) return `<small class="bloc-temps fini">${I.check}fini à ${heureCourte(b.finA)} · ${minutes(b.duree)}</small>`;
  const e = est?.get(b.id);
  if (e?.retard) return `<small class="bloc-temps retard">≈ ${minutes(e.moyenne)} · prévu ${heureCourte(e.fin)} · +${minutes(e.retard / 1000)}</small>`;
  if (e?.moyenne) return `<small class="bloc-temps">≈ ${minutes(e.moyenne)} · fin vers ${heureCourte(e.fin)}</small>`;
  return '';
}

/** Tonnage des séries cochées d'un bloc (null si aucun exercice du bloc ne se compte en kg). */
function tonnageBloc(b, date) {
  let t = 0, enKilos = false;
  for (const e of actifs(b)) {
    if (!enKg(e, date)) continue;
    enKilos = true;
    for (const x of e.series) if (x.fait) t += volumeSerie(e, x, date);
  }
  return enKilos ? Math.round(t) : null;
}

/**
 * La dernière séance du split, avant celle-ci, où ce test trouve quelque chose de vraiment fait.
 * Un exercice en pause ou passé ne compte pas : on remonte à la fois d'avant (v24).
 */
function derniereFaite(s, test) {
  const cle = (x) => x.date + (x.debut || '');
  const l = S.seancesDe(s.programmeId).filter((x) => x.splitId === s.splitId && x.id !== s.id && cle(x) < cle(s));
  for (let k = l.length - 1; k >= 0; k--) { const r = test(l[k]); if (r) return { seance: l[k], ...r }; }
  return null;
}
const fait = (e) => !e.remplacePar && e.series.some((x) => x.fait);
/** Même exercice (même origine dans le modèle), la dernière fois qu'il a été fait. */
export const exoDernier = (s, e) => (e.src && !e.remplace ? derniereFaite(s, (x) => { const pe = x.blocs.flatMap((b) => b.exos).find((y) => y.src === e.src && !y.remplace && fait(y)); return pe ? { pe } : null; }) : null);
/** Même bloc, la dernière fois qu'il a été fait. */
const blocDernier = (s, b) => (b.src ? derniereFaite(s, (x) => { const pb = x.blocs.find((y) => y.src === b.src); return pb && pb.exos.some(fait) ? { pb } : null; }) : null);

/** « 820 kg · la dernière fois 1 580 kg » sous le titre du bloc. */
function ligneTonnage(s, b, prec) {
  if (actifs(b).every((e) => e.pause)) return ''; // en pause : rien à comparer
  const t = tonnageBloc(b, s.date);
  if (t == null) return '';
  const d = blocDernier(s, b);
  const avant = d ? tonnageBloc(d.pb, d.seance.date) : null;
  if (!avant && !t) return '';
  const fini = blocFini(b);
  const ecart = fini && avant ? t - avant : null;
  const classe = avant && t >= avant ? 'atteint' : '';
  // Pas fait à la séance précédente (pause) : on dit de quand date la comparaison.
  const quand = d && d.seance.id !== prec?.id ? `le ${dateCourte(d.seance.date)}` : 'la dernière fois';
  return `<small class="bloc-ton ${classe}"><b>${kg(t)} kg</b>${avant ? ` · ${quand} ${kg(avant)} kg` : ''}${ecart ? ` <span class="ecart">(${ecart > 0 ? '+' : '−'}${kg(Math.abs(ecart))})</span>` : ''}</small>`;
}

function resumeBloc(b) {
  let faites = 0, total = 0;
  for (const e of actifs(b)) { total += seriesExo(e); faites += seriesExo(e, true); }
  if (!total) return ''; // bloc d'échauffement ou de cardio : la coche suffit
  return `${faites}/${total}`;
}

/** Pause d'un exercice pour cette séance : seulement tant qu'aucune série n'est cochée. */
function boutonPause(b, e) {
  if (e.mesure === 'echauffement') return '';
  if (e.pause) return `<button class="btn-pause-exo" data-action="reprendre-pause" data-bloc="${b.id}" data-exo="${e.id}" aria-label="Reprendre ${esc(e.nom)}">${I.play}</button>`;
  if (e.series.some((x) => x.fait)) return '';
  return `<button class="btn-pause-exo" data-action="pause-exo" data-bloc="${b.id}" data-exo="${e.id}" aria-label="Mettre ${esc(e.nom)} en pause pour cette séance">${I.pause}</button>`;
}

function carteBloc(s, b, est, prec) {
  const tous = s.blocs.flatMap((x) => x.exos);
  const poignee = `<span class="poignee" data-glisser aria-label="Déplacer">${I.poignee}</span>`;
  if (!actifs(b).length) {
    return `
    <article class="bloc remplace" data-id="${b.id}">
      ${poignee}
      <p>${b.exos.map((e) => `<s>${esc(e.nom)}</s> → ${esc(tous.find((x) => x.id === e.remplacePar)?.nom || '')}`).join('<br>')}</p>
    </article>`;
  }
  const exos = actifs(b);
  const multi = exos.length > 1;
  const fini = blocFini(b);
  const titres = exos.map((e) => `
    <div class="exo-titre${e.pause ? ' en-pause' : ''}">
      <button class="exo-nom" data-action="editer-exo" data-bloc="${b.id}" data-exo="${e.id}">${esc(e.nom)}</button>
      ${boutonConseils(e, `data-action="conseils-exo" data-bloc="${b.id}" data-exo="${e.id}"`)}
      ${b.replie ? '' : etiquettes(e, s)}
      ${b.replie && !e.pause ? '' : boutonPause(b, e)}
    </div>`).join('');

  const tete = `
    <div class="bloc-tete">
      ${poignee}
      <div class="bloc-titres">${titres}${ligneTonnage(s, b, prec)}${ligneTemps(s, b, est)}</div>
      <button class="bloc-plier" data-action="plier" data-bloc="${b.id}" aria-label="${b.replie ? 'Déplier' : 'Replier'}" aria-expanded="${!b.replie}">
        ${b.replie ? (exos.every((e) => e.pause) ? `<span class="bloc-resume pause">${I.pause}</span>` : `<span class="bloc-resume ${fini ? 'fini' : ''}">${fini ? I.check : ''}${resumeBloc(b)}</span>`) : (b.repos ? `<span class="bloc-repos">${I.chrono}${duree(b.repos)}</span>` : '')}
        <span class="chevron">${b.replie ? I.bas : I.haut}</span>
      </button>
    </div>`;

  if (b.replie) return `<article class="bloc replie ${fini ? 'fini' : ''}" data-id="${b.id}">${tete}</article>`;

  const dern = new Map(exos.map((e) => [e.id, exoDernier(s, e)]));
  const enPause = exos.every((e) => e.pause);
  const series = multi
    ? Array.from({ length: nbTours(b) }, (_, t) => `<div class="tour">${exos.map((e, i) => ligneSerie(b, e, t, i === 0 ? t + 1 : '', dern, s.date)).join('')}</div>`).join('')
    : `<div class="tour">${exos[0].series.map((_, i) => ligneSerie(b, exos[0], i, exos[0].mesure === 'echauffement' ? '' : i + 1, dern, s.date)).join('')}</div>`;
  const pauses = exos.filter((e) => e.pause).map((e) => `<div class="exo-en-pause">${I.pause}<span>${multi ? `<b>${esc(e.nom)}</b> en pause` : 'En pause pour cette séance'}${e.pauseNote ? ` · <em>${esc(e.pauseNote)}</em>` : ''}</span><button class="lien petit" data-action="note-pause" data-bloc="${b.id}" data-exo="${e.id}">${e.pauseNote ? 'Note' : '+ note'}</button></div>`).join('');

  return `
    <article class="bloc ${multi ? 'multi' : ''}" data-id="${b.id}">
      ${tete}
      ${pauses}
      ${enPause ? '' : `<div class="series">${series}</div>`}
      ${exos.every((e) => e.mesure === 'echauffement') || enPause ? '' : `<div class="bloc-pied">
        <button data-action="retirer-serie" data-bloc="${b.id}">${I.moins} ${exos.every((e) => e.mesure === 'cardio') ? 'segment' : 'série'}</button>
        <button data-action="ajouter-serie" data-bloc="${b.id}">${I.plus} ${exos.every((e) => e.mesure === 'cardio') ? 'segment' : 'série'}</button>
        ${!fini ? `<button data-action="terminer-exo" data-bloc="${b.id}">${I.check} Terminer</button>`
          : exos.some((e) => e.series.some((x) => x.saute)) ? `<button data-action="reprendre-exo" data-bloc="${b.id}">${I.passer} Reprendre</button>` : ''}
      </div>`}
    </article>`;
}

export function vueSeance() {
  const s = active();
  if (!s) return aller('#/');
  gererVeille();
  const b = bilan(s);
  const r = S.get().reglages;
  app.innerHTML = `
    <header class="bandeau-tete seance" style="--c:${s.couleur}">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><h1>${esc(s.nom)}</h1>
          <small>${s.edition ? `Modification · séance du ${dateCourte(s.date)}` : s.passee ? `Séance du ${dateCourte(s.date)}${S.heure(s.debut) !== '12:00' ? ` · ${S.heure(s.debut)}` : ''}` : s.debut ? `${dateCourte(s.date)} · <span data-temps-seance>${duree(b.dureeSec)}</span>` : 'Pas commencée'}</small>${(() => { const t = s.debut && !enPause(s) ? finEstimee(estimations(s)) : ''; return t ? `<small class="fin-estimee">${t}</small>` : ''; })()}</div>
        ${s.debut && !s.passee && !s.edition && S.salleActive() ? `<button class="btn-icone sur-couleur" data-action="affluence-point" aria-label="Noter l'affluence maintenant">${I.groupe}</button>` : ''}
        ${s.debut && !s.passee && !s.edition && !enPause(s) ? `<button class="btn-icone sur-couleur" data-action="pause-seance" aria-label="Mettre la séance en pause">${I.pause}</button>` : ''}
        ${s.debut && !s.passee && !s.edition ? `<button class="btn-icone sur-couleur" data-action="reperes-seance" aria-label="Noter un repère">${I.repere}</button>`
        : `<button class="btn-icone sur-couleur ${r.antiVeille ? 'actif' : ''}" data-action="veille" aria-label="Garder l'écran allumé" aria-pressed="${r.antiVeille}">${I.ecran}</button>`}
        <button class="btn-icone sur-couleur" data-action="menu-seance" aria-label="Plus d'actions">${I.menu}</button>
      </div>
      ${enPause(s) ? `<button class="btn-demarrer pause" data-action="reprendre-seance"><span class="l1">${I.play} Reprendre la séance</span><small>en pause depuis ${heureCourte(s.pauses[s.pauses.length - 1].de)}</small></button>` : ''}
      ${s.debut ? `
        <div class="progression"><span style="width:${b.series ? (b.faites / b.series) * 100 : 0}%"></span></div>
        <div class="bandeau-chiffres"><span><b>${b.faites}</b>/${b.series} séries</span><span><b>${kg(Math.round(b.tonnage))}</b> kg${(() => { const pr = S.precedente(s); return pr ? `<small class="ton-avant"> / ${kg(Math.round(bilan(pr).tonnage))} la dernière fois</small>` : ''; })()}</span></div>`
      : `<button class="btn-demarrer" data-action="lancer">${I.play} Démarrer la séance</button>`}
    </header>
    ${s.debut ? '' : '<p class="aide centre">Ajuste ce que tu veux avant : le temps ne part qu\'au démarrage.</p>'}

    ${(() => { const exos = s.blocs.flatMap((bl) => actifs(bl)); const v = blocVolume(exos, { faites: true, musclesDe: (e) => musclesDe(s, e) }); return v ? `<details class="tour-splits seance-volume" ${etatVolumeSeance.ouvert ? 'open' : ''}><summary>Séries par muscle<span class="chevron-droit">${I.bas}</span></summary>${v}</details>` : ''; })()}
    ${encartAffluence(s, 'arrivee')}
    <div class="blocs" data-liste="blocs">${(() => { const est = estimations(s); const prec = S.precedente(s); return s.blocs.map((bl) => carteBloc(s, bl, est, prec)).join(''); })()}</div>
    ${encartAffluence(s, 'depart')}

    <button class="ajout" data-action="ajouter-exo">${I.plus} Ajouter un exercice</button>
    ${s.debut ? `<button class="btn btn-principal btn-large" data-action="terminer">${s.edition ? 'Enregistrer les modifications' : 'Terminer la séance'}</button>` : ''}
    ${s.edition ? '<div class="actions-sec"><button class="lien" data-action="annuler-edition">Annuler les modifications</button></div>' : ''}
    <div class="espace-chrono"></div>`;
  dessinerChrono();
}

const etatVolumeSeance = { ouvert: false };
document.addEventListener('toggle', (ev) => { if (ev.target.classList?.contains('seance-volume')) etatVolumeSeance.ouvert = ev.target.open; }, true);

export function musclesDe(s, e) {
  if (e.muscles) return e.muscles;
  return (e.src && S.exoModele(s.programmeId, s.splitId, e.src)?.muscles) || undefined;
}

export function trouver(s, blocId, exoId) {
  const b = s.blocs.find((x) => x.id === blocId);
  return { b, e: b?.exos.find((x) => x.id === exoId) };
}

// --- Récap d'une séance terminée ---------------------------------------------------

export function vueRecap(s) {
  flottant.innerHTML = '';
  const b = bilan(s);
  const tous = s.blocs.flatMap((x) => x.exos);
  app.innerHTML = `
    <header class="bandeau-tete seance" style="--c:${s.couleur}">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <button class="bandeau-titre titre-modifiable" data-action="dater" data-id="${s.id}"><h1>${esc(s.nom)}</h1><small>${dateCourte(s.date)}${S.heure(s.debut) !== '12:00' ? ` · ${S.heure(s.debut)}` : ''} · terminée <span class="crayon">${I.crayon}</span></small></button>
      </div>
    </header>
    <div class="tuiles">
      <div class="tuile"><small>Durée</small><strong>${b.dureeSec >= 60 ? dureeSeance(b.dureeSec) : '–'}${S.horsTiming(s) ? ' <em>hors timing</em>' : ''}</strong></div>
      <div class="tuile"><small>Tonnage</small><strong>${kg(Math.round(b.tonnage))} kg${b.tonnageCorps ? ` <em>dont ${kg(Math.round(b.tonnageCorps))} au poids du corps</em>` : ''}</strong></div>
      <div class="tuile"><small>Séries</small><strong>${b.faites}/${b.series}</strong></div>
      <div class="tuile"><small>Ressenti</small><strong>${s.ressenti ? `${s.ressenti}/10` : '–'}</strong></div>
    </div>
    ${s.note ? `<p class="note-seance">${esc(s.note)}</p>` : ''}
    ${reperesSeance(s.id)}
    ${interrupteurTiming(s)}
    <div class="recap">
      ${s.blocs.map((bl) => bl.exos.map((e) => {
        if (e.remplacePar) return `<div class="recap-exo remplace"><s>${esc(e.nom)}</s> → ${esc(tous.find((x) => x.id === e.remplacePar)?.nom || '')}</div>`;
        const ton = enKg(e, s.date) ? e.series.reduce((a, x) => a + volumeSerie(e, x, s.date), 0) : 0;
        return `
        <div class="recap-exo">
          <div class="recap-tete"><strong>${esc(e.nom)}</strong>${boutonConseils(e, `data-action="conseils-recap" data-id="${s.id}" data-exo="${e.id}"`)}${etiquettes(e, s)}${ton ? `<span class="recap-ton">${kg(Math.round(ton))} kg</span>` : ''}</div>
          <div class="recap-series">${e.series.map((x, i) => `<span class="${x.fait ? '' : 'non-faite'}">${i + 1}. ${texteSerie(e, x)}</span>`).join('')}</div>
        </div>`;
      }).join('')).join('')}
    </div>
    <button class="btn btn-large ${s.edition ? 'btn-principal' : ''}" data-action="modifier-seance" data-id="${s.id}">${I.crayon} ${s.edition ? 'Reprendre la modification en cours' : 'Modifier cette séance'}</button>
    <p class="aide centre">Pour corriger la durée d'un exercice : Modifier cette séance, puis touche sa durée sous son nom.</p>
    <div class="pied"><button class="lien danger" data-action="supprimer-seance" data-id="${s.id}">Supprimer cette séance</button></div>`;
  brancherTiming(s, () => vueRecap(s));
  window.scrollTo(0, 0);
}

// --- Chrono -------------------------------------------------------------------------

function blocCourant(s) {
  if (s.chrono?.blocId) return s.blocs.find((b) => b.id === s.chrono.blocId);
  if (s.dernierBloc) return s.blocs.find((b) => b.id === s.dernierBloc) || s.blocs.find((b) => !blocFini(b));
  return s.blocs.find((b) => !blocFini(b) && actifs(b).length) || s.blocs[0];
}

// Chrono libre : lecture / pause (reprend là où il s'était arrêté) et remise à zéro.
// État : s.chrono = { depart } quand il tourne ; s.chronoCumul = temps déjà écoulé (ms).
const tempsChrono = (s) => (s.chronoCumul || 0) + (s.chrono ? Date.now() - s.chrono.depart : 0);

function dessinerChrono() {
  const s = active();
  // Pas de chrono pour une séance saisie après coup ou en modification.
  if (!s || !location.hash.startsWith('#/seance') || s.edition || s.passee) { flottant.innerHTML = ''; return; }
  const marche = !!s.chrono;
  const t = tempsChrono(s);
  flottant.innerHTML = `
    <div class="chrono ${marche ? 'marche' : ''} ${!marche && t ? 'arrete' : ''}">
      <div class="chrono-temps" data-chrono>${chronoTexte(t)}</div>
      <button class="chrono-reset" data-action="chrono-reset" aria-label="Remettre à zéro" ${t ? '' : 'disabled'}>${I.reset}</button>
      <button class="chrono-btn" data-action="chrono" aria-label="${marche ? 'Mettre en pause' : 'Lancer'} le chrono">${marche ? I.pause : I.play}</button>
    </div>`;
  if (marche) requestAnimationFrame(boucleChrono);
}

export function basculerChrono() {
  const s = S.seanceEnCours();
  if (!s) return;
  if (!s.debut) { S.lancer(s); vueSeance(); }
  if (!s.chrono) s.chrono = { depart: Date.now() };
  else { s.chronoCumul = tempsChrono(s); s.chrono = null; }
  S.enregistrer();
  dessinerChrono();
}

export function remettreChrono() {
  const s = S.seanceEnCours();
  if (!s) return;
  s.chrono = null;
  s.chronoCumul = 0;
  S.enregistrer();
  dessinerChrono();
}

const chronoTexte = (ms) => {
  const cs = Math.floor(ms / 10) % 100;
  return `${duree(Math.floor(ms / 1000))}<span class="centiemes">,${String(cs).padStart(2, '0')}</span>`;
};

function boucleChrono() {
  const s = S.seanceEnCours();
  const c = document.querySelector('[data-chrono]');
  if (!s?.chrono || !c) return;
  c.innerHTML = chronoTexte(tempsChrono(s));
  requestAnimationFrame(boucleChrono);
}

export function tic() {
  const s = S.seanceEnCours();
  if (!s || !s.debut || s.passee) return;
  const t = duree(bilan(s).dureeSec);
  document.querySelectorAll('[data-temps-seance]').forEach((el) => { el.textContent = t; });
}

// --- Écran allumé (option) ----------------------------------------------------------

let verrou = null;
export async function gererVeille() {
  const voulu = S.get().reglages.antiVeille && !!S.seanceEnCours() && location.hash.startsWith('#/seance');
  try {
    if (voulu && !verrou && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      verrou = await navigator.wakeLock.request('screen');
      verrou.addEventListener('release', () => { verrou = null; });
    } else if (!voulu && verrou) {
      await verrou.release();
      verrou = null;
    }
  } catch { verrou = null; }
}

/**
 * « Combien de reps pour égaler ou dépasser ? » : la même série, la dernière fois où l'exercice a été fait.
 * Calcul : (tonnage d'alors − paliers dégressifs de maintenant) ÷ charge par rep, arrondi au-dessus.
 * Recalculé à chaque changement de charge ou de paliers ; toucher un nombre le met dans les reps.
 */
function brancherObjectif(s, e, i) {
  const zone = couche.querySelector('[data-objectif]'), form = zone?.closest('form');
  const d = exoDernier(s, e), p = d?.pe.series[i];
  if (!zone || !p?.fait || d.pe.mesure !== e.mesure || ['echauffement', 'cardio'].includes(e.mesure)) return;
  const quand = d.seance.id === S.precedente(s)?.id ? 'Dernière fois' : `Le ${dateCourte(d.seance.date)}`;
  const avant = volumeSerie(e, { ...p, fait: true }, d.seance.date);
  if (!enKg(e, s.date)) { zone.innerHTML = `<p>${quand} : ${texteSerie(d.pe, p)}</p>`; return; }
  const maj = () => {
    const cur = { ...lireMesure(new FormData(form), e.mesure), fait: true };
    if (accepteDegressif(e)) cur.paliers = lirePaliers(couche.querySelector('.degressives [data-paliers]'), e.mesure);
    const parRep = volumeSerie(e, { ...cur, reps: 1, paliers: [] }, s.date);
    const paliers = volumeSerie(e, { ...cur, reps: 0 }, s.date);
    let html = `<p>${quand} : ${texteSerie(d.pe, p)} = <b>${kg(Math.round(avant * 10) / 10)}</b></p>`;
    if (parRep > 0) {
      const besoin = (avant - paliers) / parRep, egal = Math.max(1, Math.ceil(besoin - 1e-9));
      const juste = Math.abs(egal * parRep + paliers - avant) < 0.01;
      const b = (n) => `<button type="button" class="reps-cible" data-reps="${n}">${n}</button>`;
      const charge = e.mesure === 'charge' ? `À ${kg(cur.kg)} kg` : 'Avec cette charge';
      html += `<p>${charge} : ${juste ? `${b(egal)} reps pour égaler · ${b(egal + 1)} pour dépasser` : `${b(egal)} reps pour dépasser (${kg(Math.round((egal * parRep + paliers) * 10) / 10)})`}</p>`;
    }
    zone.innerHTML = html;
  };
  zone.addEventListener('click', (ev) => { const r = ev.target.closest('[data-reps]'); if (r) { form.querySelector('[name="reps"]').value = r.dataset.reps; maj(); } });
  form.addEventListener('input', maj);
  form.addEventListener('click', () => setTimeout(maj)); // boutons + et −, dégressives
  maj();
}

export function fenetreSerie(s, blocId, exoId, i) {
  const { e } = trouver(s, blocId, exoId);
  const v = e.series[i];
  ouvrirFenetre(`
    <form>
      <h2>${esc(e.nom)} <small>série ${i + 1}</small></h2>
      ${v.prevu ? `<p class="aide">Prévu : ${texteSerie(e, v.prevu)}${e.uni ? ' par côté' : ''}</p>` : ''}
      ${champsMesure(e.mesure, v, e)}
      <div class="objectif" data-objectif></div>
      ${accepteDegressif(e) ? `<div class="degressives ${e.assiste ? 'assiste' : ''}">
        <div data-paliers data-boutons="1">${(v.paliers || []).map((p) => lignePalier(e.mesure, p, true)).join('')}</div>
        <button type="button" class="lien" data-f="ajouter-palier">↘ Ajouter une dégressive</button>
      </div>` : ''}
      ${e.mesure === 'temps' ? `<div class="mini-chrono">
        <div class="mini-temps" data-mini>${chronoTexte(0)}</div>
        <button type="button" class="mini-btn" data-f="mini-chrono" aria-label="Chronométrer">${I.play}</button>
      </div>
      <p class="aide mini-aide" data-mini-aide>Lance le chrono : à l'arrêt, la durée s'inscrit dans le champ.</p>` : ''}
      <button class="btn btn-principal btn-large">${v.fait ? 'Enregistrer' : 'Valider la série'}</button>
      <div class="actions-sec">
        ${v.fait ? '<button type="button" class="lien" data-f="defaire">Marquer non faite</button>' : `<button type="button" class="lien" data-f="passer">${v.saute ? 'Ne plus passer cette série' : 'Passer cette série'}</button>`}
        <button type="button" class="lien danger" data-f="supprimer">Retirer cette série</button>
      </div>
    </form>`, (fd) => {
    if (!v.fait) v.faitA = Date.now();
    Object.assign(v, lireMesure(fd, e.mesure), { fait: true });
    delete v.saute;
    reprendreSiPause(s);
    if (accepteDegressif(e)) v.paliers = lirePaliers(couche.querySelector('.degressives [data-paliers]'), e.mesure);
    s.dernierBloc = blocId;
    const fin = () => { majFinBloc(s, s.blocs.find((x) => x.id === blocId)); S.enregistrer(); vueSeance(); };
    fermer();
    if (!s.debut) return fenetreDemarrage(s, fin);
    fin();
  });
  brancherObjectif(s, e, i);
  const deg = couche.querySelector('.degressives');
  if (deg) deg.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-f="ajouter-palier"]')) ajouterPalier(deg.querySelector('[data-paliers]'), e.mesure, lireFacultatif(couche.querySelector('[name="kg"]')?.value));
    const rp = ev.target.closest('[data-f="retirer-palier"]');
    if (rp) rp.closest('[data-palier]').remove();
  });
  // Mini chrono des exercices en temps : à l'arrêt, les secondes s'inscrivent dans le champ.
  const mc = couche.querySelector('[data-f="mini-chrono"]');
  if (mc) {
    let depart = null, minuteur = null;
    const cadre = mc.closest('.mini-chrono');
    const lib = cadre.querySelector('[data-mini]');
    const aide = couche.querySelector('[data-mini-aide]');
    mc.onclick = () => {
      if (!depart) {
        depart = Date.now();
        cadre.classList.add('marche');
        mc.innerHTML = I.stop;
        aide.textContent = 'Arrête quand tu as fini : la durée s\'inscrira dans le champ.';
        minuteur = setInterval(() => {
          if (couche.hidden || !document.contains(mc)) return clearInterval(minuteur);
          lib.innerHTML = chronoTexte(Date.now() - depart);
        }, 50);
      } else {
        const sec = Math.round((Date.now() - depart) / 1000);
        clearInterval(minuteur);
        depart = null;
        cadre.classList.remove('marche');
        mc.innerHTML = I.play;
        couche.querySelector('[name="sec"]').value = sec;
        aide.textContent = `${duree(sec)} inscrit dans le champ. Relancer repart de zéro.`;
      }
    };
  }
  couche.querySelector('[data-f="supprimer"]').onclick = () => {
    e.series.splice(i, 1);
    majFinBloc(s, s.blocs.find((x) => x.id === blocId));
    S.enregistrer(); fermer(); vueSeance();
    toast('Série retirée');
  };
  const ps = couche.querySelector('[data-f="passer"]');
  if (ps) ps.onclick = () => {
    if (v.saute) delete v.saute; else v.saute = true;
    majFinBloc(s, s.blocs.find((x) => x.id === blocId));
    S.enregistrer(); fermer(); vueSeance();
    if (v.saute) toast('Série passée : ni faite, ni due');
  };
  const d = couche.querySelector('[data-f="defaire"]');
  if (d) d.onclick = () => { v.fait = false; delete v.faitA; majFinBloc(s, s.blocs.find((x) => x.id === blocId)); S.enregistrer(); fermer(); vueSeance(); };
}

export function choixMesure(actuelle) {
  return `
    <div class="choix" data-groupe>
      <input type="hidden" name="mesure" value="${actuelle}">
      ${Object.entries(MESURES).map(([k, l]) => `<button type="button" class="puce ${k === actuelle ? 'choisi' : ''}" data-choix="${k}">${l}</button>`).join('')}
    </div>`;
}

/** Conseils pendant la séance : lecture, et « Modifier » qui garde aussi pour les prochaines séances. */
export function conseilsExo(s, blocId, exoId) {
  const { e } = trouver(s, blocId, exoId);
  fenetreConseils(e, () => fenetreModifierConseils(e, () => {
    const modele = e.src && S.exoModele(s.programmeId, s.splitId, e.src);
    if (modele) { modele.note = e.note; modele.liens = copieLiens(e.liens); }
    S.enregistrer(); vueSeance();
  }));
}

export function fenetreExo(s, blocId, exoId) {
  const { b, e } = trouver(s, blocId, exoId);
  ouvrirFenetre(`
    <form>
      <h2>Modifier l'exercice</h2>
      <p class="aide">Nom, mesure et unilatéral : pour cette séance seulement. Les conseils, eux, sont gardés pour les prochaines séances.</p>
      <label class="champ"><span>Nom</span><input name="nom" value="${esc(e.nom)}" required autocapitalize="sentences"></label>
      ${choixMesure(e.mesure)}
      <label class="interrupteur"><input type="checkbox" name="uni" ${e.uni ? 'checked' : ''}><span></span>Unilatéral (valeurs par côté)</label>
      <div data-pct ${e.mesure === 'pdc' ? '' : 'hidden'}>${champPct(e)}</div>
      ${champMuscles(musclesDe(s, e))}
      ${champConseils(e)}
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${e.remplace || e.ponctuel ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="retirer">Retirer cet exercice</button></div>' : ''}
    </form>`, (fd) => {
    const mesure = fd.get('mesure');
    if (mesure !== e.mesure) e.series.forEach((x) => { if (mesure === 'cardio' && x.min == null) x.min = 20; if (mesure === 'temps' && x.sec == null) x.sec = 30; if (mesure !== 'temps' && x.reps == null) x.reps = 10; if (mesure === 'charge' && x.kg == null) x.kg = 0; });
    const pctTxt = String(fd.get('pct') || '').trim();
    Object.assign(e, { nom: majuscule(fd.get('nom')) || e.nom, mesure, uni: fd.get('uni') === 'on', note: fd.get('note').trim(), pct: mesure === 'pdc' && pctTxt ? num(pctTxt) : null, assiste: mesure === 'pdc' && fd.get('assiste') === 'on' });
    e.liens = lireLiens(couche.querySelector('form'));
    e.muscles = lireMuscles(couche.querySelector('form'));
    if (!e.muscles) delete e.muscles;
    // Conseils (note, liens) et muscles sont transversaux : ils repartent dans le modèle et suivent les prochaines séances.
    const modele = e.src && S.exoModele(s.programmeId, s.splitId, e.src);
    if (modele) { modele.note = e.note; modele.liens = copieLiens(e.liens); modele.muscles = copieMuscles(e.muscles); if (!modele.muscles) delete modele.muscles; }
    S.enregistrer(); fermer(); vueSeance();
  });
  const fe = couche.querySelector('form');
  brancherLiens(fe);
  brancherMuscles(fe);
  fe.elements.mesure.addEventListener('change', () => {
    fe.querySelector('[data-pct]').hidden = fe.elements.mesure.value !== 'pdc';
    if (fe.elements.mesure.value === 'pdc' && !fe.elements.pct.value) fe.elements.pct.value = pctSuggere(fe.elements.nom.value) ?? '';
  });
  const r = couche.querySelector('[data-f="retirer"]');
  if (r) r.onclick = () => {
    s.blocs.flatMap((x) => x.exos).forEach((x) => { if (x.remplacePar === e.id) delete x.remplacePar; });
    b.exos = b.exos.filter((x) => x.id !== e.id);
    if (!b.exos.length) s.blocs = s.blocs.filter((x) => x.id !== b.id);
    S.enregistrer(); fermer(); vueSeance();
  };
}

export function fenetreAjout(s) {
  const candidats = s.blocs.flatMap((b) => b.exos.filter((e) => !e.remplace && !e.ponctuel && !e.remplacePar && !e.series.every((x) => x.fait)));
  ouvrirFenetre(`
    <form>
      <h2>Ajouter un exercice</h2>
      <label class="champ"><span>Exercice</span><input name="nom" required placeholder="Fentes marchées" autocomplete="off" autocapitalize="sentences"></label>
      ${choixMesure('charge')}
      <div data-mesure-champs>${champsMesure('charge', { kg: 20, reps: 10 })}</div>
      <div data-pct hidden>${champPct({ nom: '' })}</div>
      <div class="deux">${stepper('nb', 'Séries faites', 3, 1, '')}
        <label class="interrupteur bas"><input type="checkbox" name="uni"><span></span>Unilatéral</label></div>
      <input type="hidden" name="mode" value="">
      <p class="titre-choix">Cet exercice…</p>
      <button class="btn btn-large" data-mode="plus">vient en plus</button>
      ${candidats.length ? `<p class="titre-choix">…ou remplace :</p>
        <div class="choix">${candidats.map((e) => `<button class="puce remplace" data-mode="r:${e.id}">${esc(e.nom)}</button>`).join('')}</div>` : ''}
    </form>`, (fd) => {
    const mode = fd.get('mode');
    const mesure = fd.get('mesure');
    const val = lireMesure(fd, mesure);
    const nb = mesure === 'echauffement' ? 1 : Math.max(1, Math.round(num(fd.get('nb'))));
    const exo = {
      id: uid('e'), src: null, nom: majuscule(fd.get('nom')), mesure, uni: fd.get('uni') === 'on', note: '',
      pct: mesure === 'pdc' && String(fd.get('pct') || '').trim() ? Math.min(200, Math.max(1, num(fd.get('pct')))) : null,
      assiste: mesure === 'pdc' && fd.get('assiste') === 'on',
      series: Array.from({ length: nb }, () => ({ prevu: null, ...val, fait: true, faitA: Date.now() })),
    };
    const bloc = { id: uid('b'), src: null, repos: 60, exos: [exo] };
    if (mode.startsWith('r:')) {
      exo.remplace = mode.slice(2);
      const cible = s.blocs.flatMap((b) => b.exos).find((x) => x.id === exo.remplace);
      if (cible) cible.remplacePar = exo.id;
      bloc.repos = s.blocs.find((b) => b.exos.some((x) => x.id === exo.remplace))?.repos || 60;
    } else {
      exo.ponctuel = true;
    }
    s.blocs.push(bloc);
    s.dernierBloc = bloc.id;
    S.enregistrer(); fermer(); vueSeance();
    toast(exo.remplace ? 'Ajouté en remplacement' : 'Ajouté en plus');
  });
  const f = couche.querySelector('form');
  f.querySelectorAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => { f.elements.mode.value = btn.dataset.mode; }));
  f.elements.mesure.addEventListener('change', () => {
    f.querySelector('[data-mesure-champs]').innerHTML = champsMesure(f.elements.mesure.value, { kg: 20, reps: 10, sec: 30, min: 20 });
    f.querySelector('[data-pct]').hidden = f.elements.mesure.value !== 'pdc';
    if (f.elements.mesure.value === 'pdc' && !f.elements.pct.value) f.elements.pct.value = pctSuggere(f.elements.nom.value) ?? '';
  });
  setTimeout(() => f.elements.nom.focus(), 60);
}

export function fenetreFin(s) {
  const b = bilan(s);
  const restantes = b.series - b.faites;
  ouvrirFenetre(`
    <form>
      <h2>${s.edition ? 'Enregistrer les modifications' : 'Terminer la séance'}</h2>
      ${restantes ? `<p class="aide">${restantes} série${restantes > 1 ? 's' : ''} non validée${restantes > 1 ? 's' : ''} : elle${restantes > 1 ? 's' : ''} ne compte${restantes > 1 ? 'nt' : ''} pas.</p>` : ''}
      <p class="titre-choix">Ressenti</p>
      <div class="choix ressenti" data-groupe>
        <input type="hidden" name="ressenti" value="${s.ressenti || ''}">
        ${Array.from({ length: 10 }, (_, i) => `<button type="button" class="puce ${s.ressenti === i + 1 ? 'choisi' : ''}" data-choix="${i + 1}">${i + 1}</button>`).join('')}
      </div>
      <div class="ressenti-legende"><span>KO</span><span>En forme</span></div>
      <label class="champ"><span>Note</span><textarea name="note" rows="3" placeholder="Fatigué, machine prise…">${esc(s.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">Enregistrer la séance</button>
    </form>`, (fd) => {
    if (s.chrono) basculerChrono();
    const etaitEdition = !!s.edition;
    S.terminer(s, { ressenti: parseInt(fd.get('ressenti'), 10) || null, note: fd.get('note').trim() });
    if (etaitEdition) { toast('Modifications enregistrées'); return aller(`#/recap/${s.id}`); }
    U.recapAOuvrir = s.id;
    aller(`#/p/${s.programmeId}`);
  });
}

const AIDE_TIMING = "Désactivé : la durée de la séance et celle de ses exercices n'entrent ni dans les moyennes ni dans les estimations de fin. Les charges et le tonnage comptent toujours.";

function interrupteurTiming(s) {
  return `<div class="bloc-timing">
    <label class="interrupteur bas"><input type="checkbox" data-f="timing" ${S.horsTiming(s) ? '' : 'checked'}><span></span>Compter dans le timing</label>
    <p class="aide">${AIDE_TIMING}</p></div>`;
}

function brancherTiming(s, apres) {
  const c = (couche.hidden ? app : couche).querySelector('[data-f="timing"]');
  if (c) c.onchange = () => { S.definirTiming(s, c.checked); toast(c.checked ? 'Comptée dans le timing' : 'Hors timing : charges toujours comptées'); if (apres) apres(); };
}

/** Durée d'un exercice corrigée à la main (modification ou saisie après coup). */
export function fenetreDureeBloc(s, b) {
  const noms = actifs(b).map((e) => esc(e.nom)).join(' + ');
  ouvrirFenetre(`
    <form>
      <h2>Durée</h2>
      <p class="aide">${noms}</p>
      <label class="champ"><span>Durée en minutes</span><input name="min" inputmode="numeric" value="${b.duree != null ? Math.round(b.duree / 60) : ''}" placeholder="9"></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${b.duree != null ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="effacer">Effacer la durée</button></div>' : ''}
    </form>`, (fd) => {
    const m = num(fd.get('min'));
    if (m > 0) b.duree = Math.round(m * 60); else { delete b.duree; delete b.finA; }
    S.enregistrer(); fermer(); vueSeance();
    if (m > 0 && S.horsTiming(s)) toast('Séance hors timing : active « Compter dans le timing » (menu ⋯) pour que ces durées comptent');
  });
  const e = couche.querySelector('[data-f="effacer"]');
  if (e) e.onclick = () => { delete b.duree; delete b.finA; S.enregistrer(); fermer(); vueSeance(); };
}

/** Première série cochée d'une séance pas démarrée : démarrer le temps, ou saisir sans minutage. */
export function fenetreDemarrage(s, suite) {
  ouvrirFenetre(`
    <form>
      <h2>Démarrer la séance ?</h2>
      <p class="aide">« Démarrer » lance le temps et le minutage des exercices. Pour ressaisir une séance déjà faite, choisis « Sans minutage » : seules les séries et les charges comptent.</p>
      <button type="button" class="btn btn-principal btn-large" data-f="demarrer">${I.play} Démarrer maintenant</button>
      <p class="titre-choix">Sans minutage</p>
      <label class="champ"><span>Date de la séance</span><input type="date" name="date" value="${aujourdhui()}" max="${aujourdhui()}" required></label>
      <button class="btn btn-large">Saisir sans minutage</button>
    </form>`, (fd) => {
    S.saisieSansMinutage(s, fd.get('date') || aujourdhui());
    fermer(); suite(); toast('Saisie sans minutage');
  });
  couche.querySelector('[data-f="demarrer"]').onclick = () => { S.lancer(s); fermer(); suite(); };
}

export function reprendreSiPause(s) {
  const p = s.pauses?.[s.pauses.length - 1];
  if (p && p.a == null) p.a = Date.now();
}

export function basculerVeille() {
  const r = S.get().reglages;
  r.antiVeille = !r.antiVeille;
  S.enregistrer();
  if (r.antiVeille && !('wakeLock' in navigator)) toast("Ce navigateur ne peut pas garder l'écran allumé");
  else toast(r.antiVeille ? 'Écran gardé allumé' : 'Mise en veille normale');
}

export function fenetreMenuSeance(s) {
  ouvrirFenetre(`
    <h2>${esc(s.nom)}</h2>
    <button class="btn btn-large" data-f="date">${s.passee ? `Séance du ${dateCourte(s.date)} : modifier` : 'Saisir à une autre date'}</button>
    ${S.programme(s.programmeId)?.splits.some((x) => x.id === s.splitId) ? '<button class="btn btn-large" data-f="modele">Modifier le modèle de ce split</button>' : ''}
    <button class="btn btn-large" data-f="veille">${I.ecran} ${S.get().reglages.antiVeille ? "Ne plus garder l'écran allumé" : "Garder l'écran allumé"}</button>
    <div class="deux">
      <button class="btn" data-f="replier">Tout replier</button>
      <button class="btn" data-f="deplier">Tout déplier</button>
    </div>
    ${interrupteurTiming(s)}
    <p class="aide">Pour changer l'ordre des blocs, attrape la poignée ⠿ à gauche d'un bloc.</p>
    <div class="actions-sec"><button class="lien danger" data-f="abandon">${s.edition ? 'Annuler les modifications' : s.debut ? 'Abandonner la séance' : 'Fermer sans démarrer'}</button></div>`);
  const tous = (v) => () => { s.blocs.forEach((b) => { b.replie = v; }); S.enregistrer(); fermer(); vueSeance(); };
  brancherTiming(s, vueSeance);
  couche.querySelector('[data-f="date"]').onclick = () => fenetreDate(s, vueSeance);
  const mo = couche.querySelector('[data-f="modele"]');
  if (mo) mo.onclick = () => { fermer(); aller(`#/split/${s.programmeId}/${s.splitId}`); toast('Le modèle vaut pour les prochaines séances'); };
  couche.querySelector('[data-f="veille"]').onclick = () => { fermer(); basculerVeille(); vueSeance(); };
  couche.querySelector('[data-f="replier"]').onclick = tous(true);
  couche.querySelector('[data-f="deplier"]').onclick = tous(false);
  couche.querySelector('[data-f="abandon"]').onclick = (ev) => {
    if (s.edition) { const id = s.id; S.annulerEdition(s); fermer(); toast('Modifications annulées'); return aller(`#/recap/${id}`); }
    if (!s.debut || confirmerDeux(ev.currentTarget)) { S.abandonner(s); fermer(); aller(`#/p/${s.programmeId}`); }
  };
}
