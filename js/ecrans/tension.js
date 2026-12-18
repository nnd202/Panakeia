// Écran : tension.
import * as S from '../store.js';
import * as G from '../graph.js';
import * as D from '../documents.js';
import * as TA from '../tension.js';
import { aujourdhui, dateCourte, dateNum, duree, uid } from '../calc.js';
import { enteteSante } from '../ecrans/corps.js';
import { I } from '../icones.js';
import { U, actions, aller, app, confirmerDeux, couche, esc, fermer, flottant, maintenantHM, num, ouvrirFenetre, partagerPdf, toast } from '../ui.js';

const texteTA = (m) => (m ? `${m.sys}/${m.dia}` : '–');
const CONTEXTES_TENSION = ['Après café', 'Après séance', 'Bien dormi', 'Mal dormi', 'Stressé', 'Au calme'];
const SYMPTOMES_TA = ['Maux de tête', 'Vertiges', 'Palpitations', 'Oppression', 'Douleur dans la poitrine', 'Vue troublée', 'Malaise', 'Fatigue inhabituelle'];
const URGENTS_TA = ['Douleur dans la poitrine', 'Vue troublée', 'Oppression'];
const NOM_MOMENT = { matin: 'du matin', soir: 'du soir' };

/** Séances et activités par date (pour la bande sous la courbe et les comparaisons) : date → [{ nom, couleur }]. */
function seancesParDate() {
  const m = new Map();
  const add = (date, x) => m.set(date, [...(m.get(date) || []), x]);
  for (const se of S.get().seances) if (se.fin || se.id === S.get().encours) add(se.date, { nom: se.nom, couleur: se.couleur });
  for (const a of S.get().activites || []) add(a.date, { nom: a.nom || 'Activité', couleur: '#a3aab3' });
  return m;
}

/** Chiffre de tension coloré discrètement selon sa zone. */
const chiffreTA = (cle, v) => (v == null ? '–' : `<span class="ta-z z-${TA.zone(cle, v).cle}">${v}</span>`);

// Avant de mesurer : consignes cochées par défaut ; une consigne décochée part dans le contexte.
const CONSIGNES_TA = [
  ['cafe', 'Pas de café ni de thé', 'Après café'], ['alcool', "Pas d'alcool", 'Après alcool'], ['tabac', 'Pas de tabac', 'Après tabac'],
  ['repas', 'Pas de repas', 'Après repas'], ['sport', 'Pas de sport', 'Après séance'], ['douche', 'Pas de douche ou de bain chaud', 'Après douche'],
  ['vessie', 'Vessie vide', 'Vessie pleine'],
];
const POSTURE_TA = 'Assis, dos appuyé, pieds au sol, bras posé à hauteur du cœur, brassard sur la peau nue, sans parler';

/** Consignes avant de mesurer, puis apres(contexte). titre : « Bloc du matin », « Mesure isolée »… */
export function fenetreAvantMesure(titre, apres) {
  ouvrirFenetre(`
    <form class="form-avant">
      <h2>Avant de mesurer</h2>
      <p class="aide">${titre}</p>
      <p class="titre-choix">Dans les 30 dernières minutes</p>
      <div class="consignes">${CONSIGNES_TA.map(([k, t]) => `<label class="consigne"><input type="checkbox" name="${k}" checked><span>${I.check}</span>${t}</label>`).join('')}</div>
      <p class="titre-choix">Posture</p>
      <div class="consignes"><label class="consigne"><input type="checkbox" name="posture" checked><span>${I.check}</span>${POSTURE_TA}</label></div>
      <p class="aide">Décoche ce qui n'est pas le cas : ce sera noté avec la mesure.</p>
      <button class="btn btn-principal btn-large">C'est bon, je mesure</button>
      <button type="button" class="btn btn-large" data-f="plus-tard">Pas maintenant</button>
    </form>`, (fd) => {
    const contexte = CONSIGNES_TA.filter(([k]) => fd.get(k) !== 'on').map(([, , c]) => c);
    if (fd.get('posture') !== 'on') contexte.push('Posture approximative');
    fenetreCalme(() => apres(contexte));
  });
  couche.querySelector('[data-f="plus-tard"]').onclick = () => fermer();
}

/** Cinq minutes de calme avant la mesure, qu'on peut passer. */
function fenetreCalme(apres) {
  const debut = Date.now(), DUREE = 300;
  ouvrirFenetre(`
    <div class="calme">
      <h2>Cinq minutes au calme</h2>
      <p class="aide">Assis, le dos appuyé, sans parler ni regarder ton téléphone. Respire normalement.</p>
      <p class="calme-temps" data-reste>5:00</p>
      <div class="progression calme-barre"><span data-barre></span></div>
      <button class="btn btn-principal btn-large" data-f="mesurer" hidden>${I.check} Mesurer maintenant</button>
      <button class="btn btn-large" data-f="passer">Passer, je suis déjà au calme</button>
    </div>`);
  const el = couche.querySelector('.calme');
  const maj = () => {
    if (!el.isConnected) return clearInterval(t);
    const reste = Math.max(0, DUREE - Math.floor((Date.now() - debut) / 1000));
    el.querySelector('[data-reste]').textContent = reste ? duree(reste) : 'C\'est le moment';
    el.querySelector('[data-barre]').style.width = `${((DUREE - reste) / DUREE) * 100}%`;
    if (!reste) {
      clearInterval(t);
      el.querySelector('[data-f="mesurer"]').hidden = false;
      el.querySelector('[data-f="passer"]').hidden = true;
      navigator.vibrate?.(200);
    }
  };
  const t = setInterval(maj, 500);
  maj();
  el.querySelector('[data-f="passer"]').onclick = () => { clearInterval(t); apres(); };
  el.querySelector('[data-f="mesurer"]').onclick = apres;
}

const COULEURS_TA = { bas: '#d6e4f0', ok: '#d3ebe3', sport: '#dbe9e4', eleve: '#f4e4c3', haut: '#f0d2cc' };
const periodeReleve = (r) => `${dateCourte(r.debut)} → ${r.fin ? dateCourte(r.fin) : 'en cours'}`;
const STATUT_RELEVE = { 'en-cours': 'en cours', complet: 'complet', incomplet: 'incomplet' };

/** Carte « Ta lecture » d'un relevé : jauges, pistes, contextes (relevé seul, jamais les mesures isolées). */
function carteLecture(r) {
  const l = S.mesuresComptees(r);
  if (l.length < 3) return '';
  const par = seancesParDate();
  const lec = TA.lectureListe(l, { toutes: S.tensions().filter((m) => m.releve), aujourdhui: aujourdhui(), joursSeance: new Set(par.keys()) });
  const ligne = (cle, nom, v, unite = 'mmHg') => {
    const z = TA.zone(cle, v), Z = TA.ZONES[cle];
    return `<div class="ta-jauge"><span class="tj-tete"><span>${nom}</span><b class="z-${z.cle}">${v}<small> ${unite}</small></b></span>
      ${G.jauge({ valeur: v, min: Z.min, max: Z.max, zones: Z.z.map((x) => ({ ...x, couleur: COULEURS_TA[x.cle] })) })}<small class="tj-zone">${z.t}</small></div>`;
  };
  return `<div class="carte-graphe lecture">
    <p class="graphe-titre">Ta lecture <small>relevé ${periodeReleve(r)} · ${lec.n} mesures${r.statut === 'en-cours' ? ' pour l\'instant' : ''}</small></p>
    ${lec.alertes.map((a) => `<p class="alerte-ta ${a.grave ? 'grave' : ''}">${I.alerte}<span>${a.t}</span></p>`).join('')}
    <p class="ta-categorie">${texteTA(lec.moy)} mmHg · <b class="z-${lec.categorie.cle}">${lec.categorie.t}</b></p>
    ${ligne('sys', 'Systolique', lec.moy.sys)}
    ${ligne('dia', 'Diastolique', lec.moy.dia)}
    ${ligne('pp', 'Pression pulsée', lec.pp)}
    ${ligne('pam', 'Pression moyenne', lec.pam)}
    ${lec.moy.pouls ? ligne('pouls', 'Pouls', lec.moy.pouls, '/min') : ''}
    <ul class="pistes">${lec.pistes.map((t) => `<li>${t}</li>`).join('')}${lec.variabilite ? `<li>${lec.variabilite}</li>` : ''}</ul>
    ${lec.contextes.length ? `<p class="titre-choix">Selon le contexte</p><ul class="pistes contextes">${lec.contextes.map((c) => `<li><b>${c.nom}</b> : ${c.t}<small>${c.detail}</small></li>`).join('')}</ul>` : ''}
    <p class="aide">Des hypothèses à confronter à ton contexte, pas un diagnostic. Repères à domicile (ESC 2024) : non élevée sous 120/70, hypertension à partir de 135/85.</p>
  </div>`;
}

/** Ligne d'une mesure (relevé ou isolée). */
function ligneMesure(m, { date = false } = {}) {
  return `<li><button class="ligne-histo tension" data-action="tension" data-id="${m.id}">
      <span class="ta-heure${date ? ' avec-date' : ''}">${date ? `${m.date.slice(8, 10)}/${m.date.slice(5, 7)}<br>` : ''}${m.heure}</span>
      <span class="histo-texte"><strong>${chiffreTA('sys', m.sys)}/${chiffreTA('dia', m.dia)} <small class="unite">mmHg</small>${m.irregulier ? `<span class="etiquette alerte">${I.coeur} irrégulier</span>` : ''}</strong>
        <small class="ta-calculs">pulsée ${chiffreTA('pp', TA.pp(m))} · moyenne ${chiffreTA('pam', TA.pam(m))}${m.pouls ? ` · pouls ${chiffreTA('pouls', m.pouls)}` : ''}</small>
        ${m.symptomes?.length ? `<small class="ta-symptomes">${m.symptomes.map(esc).join(' · ')}</small>` : ''}
        <small>${[m.bras ? `bras ${m.bras === 'G' ? 'gauche' : 'droit'}` : '', ...(m.contexte || [])].filter(Boolean).map(esc).join(' · ')}${m.note ? ` · <em>${esc(m.note)}</em>` : ''}</small></span>
      <span class="chevron-droit">${I.droite}</span></button></li>`;
}

/** Grille du relevé : une colonne par jour, une ligne matin et une ligne soir, 3 pastilles (ou 3 valeurs) par bloc. */
function grilleReleve(r, { valeurs = false } = {}) {
  const dates = [...new Set(r.blocs.map((b) => b.date))].sort();
  const auj = aujourdhui();
  const cellule = (date, moment) => {
    const bs = r.blocs.filter((b) => b.date === date && b.moment === moment);
    if (!bs.length) return '<td class="vide"></td>';
    return `<td>${bs.map((b) => {
      const e = S.etatBloc(r, b);
      const ms = S.mesuresBloc(r, b);
      const dedans = valeurs
        ? `<span class="gr-valeurs">${[0, 1, 2].map((k) => `<i>${ms[k] ? texteTA(ms[k]) : '·'}</i>`).join('')}</span>`
        : `<span class="gr-points">${[0, 1, 2].map((k) => `<i class="${k < e.n ? 'plein' : ''}"></i>`).join('')}</span>`;
      return `<span class="gr-bloc st-${e.statut}${b.remplace ? ' remplace' : ''}">${dedans}${b.remplace ? '<small>remplacé</small>' : e.statut === 'manque' ? '<small>manqué</small>' : ''}</span>`;
    }).join('')}</td>`;
  };
  return `<table class="grille-releve${valeurs ? ' avec-valeurs' : ''}">
    <thead><tr><th></th>${dates.map((d, i) => `<th class="${d === auj ? 'auj' : ''}">J${i + 1}<small>${dateCourte(d)}</small></th>`).join('')}</tr></thead>
    <tbody>${['matin', 'soir'].map((mo) => `<tr><th>${mo === 'matin' ? 'Matin' : 'Soir'}</th>${dates.map((d) => cellule(d, mo)).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

/** Carte du relevé en cours (ou pour en commencer un). */
function carteReleve(r) {
  if (!r) {
    const soir = new Date().getHours() >= 14;
    const dernier = S.releves().filter((x) => x.statut !== 'en-cours').sort((a, b) => (b.fin || '').localeCompare(a.fin || ''))[0];
    const md = dernier && S.moyenneTension(S.mesuresComptees(dernier));
    return `<div class="carte-releve">
      <p class="cr-titre">Relevé 3/3/3</p>
      <p class="aide">Trois mesures le matin, avant le petit-déjeuner et les médicaments, trois le soir avant le coucher, trois jours de suite. C'est ce relevé que ton médecin attend.</p>
      ${md ? `<button class="cr-dernier" data-action="releve" data-id="${dernier.id}"><span>Dernier relevé · ${periodeReleve(dernier)}</span><b>${texteTA(md)}</b>${I.droite}</button>` : ''}
      <button class="btn btn-principal btn-large" data-action="commencer-releve" data-quand="${soir ? 'soir' : 'matin'}">${I.chrono} Commencer ${soir ? 'ce soir' : 'ce matin'}</button>
      <button class="btn btn-large" data-action="commencer-releve" data-quand="demain">Commencer demain matin</button>
    </div>`;
  }
  const ouverts = S.blocsOuverts(r);
  const manques = S.blocsManques(r);
  const comptees = S.mesuresComptees(r);
  const total = r.blocs.filter((b) => !b.remplace).length * 3;
  const faites = r.blocs.filter((b) => !b.remplace).reduce((a, b) => a + Math.min(3, S.mesuresBloc(r, b).length), 0);
  const moy = comptees.length ? S.moyenneTension(comptees) : null;
  // Bloc à mettre en avant : le soir à partir de 14 h, sinon le matin.
  const prefere = ouverts.slice().sort((a, b) => (new Date().getHours() >= 14 ? (a.moment === 'soir' ? -1 : 1) : (a.moment === 'matin' ? -1 : 1)))[0];
  const prochain = r.blocs.find((b) => S.etatBloc(r, b).statut === 'a-venir');
  return `<div class="carte-releve en-cours">
    <p class="cr-titre">Relevé 3/3/3 <small>${faites}/${total} mesures${r.prolonge ? ' · prolongé d\'un jour' : ''}</small><button class="lien" data-action="releve" data-id="${r.id}">Détail</button></p>
    ${grilleReleve(r)}
    ${manques.length ? `<div class="alerte-ta">${I.alerte}<span>${manques.map((b) => `Bloc ${NOM_MOMENT[b.moment]} du ${dateCourte(b.date)} manqué`).join(' · ')}.
      ${S.peutProlonger(r) ? 'Tu peux prolonger le relevé d\'un jour pour le rattraper.' : 'Le relevé ne peut plus être rattrapé : termine-le, sa moyenne portera sur les mesures faites.'}</span></div>
      <div class="cr-actions">${S.peutProlonger(r) ? `<button class="btn btn-principal" data-action="prolonger-releve" data-id="${r.id}">Prolonger d'un jour</button>` : ''}<button class="btn" data-action="terminer-releve" data-id="${r.id}">Terminer incomplet</button></div>` : ''}
    ${prefere ? `<button class="btn btn-principal btn-large" data-action="mesurer-bloc" data-date="${prefere.date}" data-moment="${prefere.moment}">${I.chrono} Mesurer le bloc ${NOM_MOMENT[prefere.moment]}${S.mesuresBloc(r, prefere).length ? ` (${S.mesuresBloc(r, prefere).length}/3 faites)` : ''}</button>` : ''}
    ${ouverts.filter((b) => b !== prefere).map((b) => `<button class="btn btn-large" data-action="mesurer-bloc" data-date="${b.date}" data-moment="${b.moment}">Mesurer le bloc ${NOM_MOMENT[b.moment]}</button>`).join('')}
    ${!ouverts.length && !manques.length && prochain ? `<p class="aide centre">Prochain bloc : ${NOM_MOMENT[prochain.moment].replace('du ', '')} du ${dateCourte(prochain.date)}.</p>` : ''}
    ${moy ? `<p class="cr-moyenne">Moyenne pour l'instant <b>${texteTA(moy)}</b> mmHg${moy.pouls ? ` · pouls ${moy.pouls}` : ''}</p>` : ''}
  </div>`;
}
export function vueTension() {
  flottant.innerHTML = '';
  const enCours = S.releveEnCours();
  if (enCours) S.majReleve(enCours);
  const r = S.releveEnCours();
  const finis = S.releves().filter((x) => x.statut !== 'en-cours').sort((a, b) => (b.fin || b.debut).localeCompare(a.fin || a.debut));
  const iso = S.mesuresIsolees().slice().reverse();
  const derIso = iso[0], hauteIso = iso.reduce((a, m) => (!a || m.sys > a.sys ? m : a), null);
  const pourLecture = r && S.mesuresComptees(r).length >= 3 ? r : finis[0];
  const evolution = finis.filter((x) => S.mesuresComptees(x).length).slice().reverse();
  app.innerHTML = `
    ${enteteSante('tension', S.releves().length || iso.length ? [['pdf-releves', 'pdf', 'PDF']] : [])}
    ${carteReleve(r)}
    ${pourLecture ? carteLecture(pourLecture) : ''}
    ${evolution.length > 1 ? `<div class="carte-graphe">
      <p class="graphe-titre">Moyenne de chaque relevé <small>systolique en bleu, diastolique en gris · pointillés 135 et 85</small></p>
      ${G.courbe({ points: evolution.map((x) => { const m = S.moyenneTension(S.mesuresComptees(x)); return { etiquette: dateCourte(x.debut), y: m.sys, tip: `${texteTA(m)}${m.pouls ? ` · pouls ${m.pouls}` : ''}\n${periodeReleve(x)} · ${m.n} mesures` }; }), reference: evolution.map((x) => S.moyenneTension(S.mesuresComptees(x)).dia), seuils: [135, 85], hauteur: 160 })}
    </div>` : ''}
    ${finis.length ? `<h3 class="titre-section">Mes relevés</h3>
      <ul class="historique">${finis.map((x) => { const m = S.moyenneTension(S.mesuresComptees(x)); return `<li><button class="ligne-histo" data-action="releve" data-id="${x.id}">
        <span class="histo-texte"><strong>${m ? `${texteTA(m)} <small class="unite">mmHg</small>` : 'Aucune mesure'}</strong><small>${periodeReleve(x)} · ${m?.n || 0} mesures${m?.pouls ? ` · pouls ${m.pouls}` : ''}</small></span>
        <span class="etiquette statut-${x.statut}">${STATUT_RELEVE[x.statut]}</span><span class="chevron-droit">${I.droite}</span></button></li>`; }).join('')}</ul>` : ''}
    <section class="encart-isolees">
      <p class="ei-titre">Mesures isolées</p>
      <p class="aide">Hors protocole, par exemple quand tu ne te sens pas bien. Elles ne comptent jamais dans les moyennes des relevés.</p>
      ${iso.length ? `<div class="ei-stats">
        <span><small>Mesures</small><b>${iso.length}</b></span>
        <span><small>Dernière · ${dateCourte(derIso.date)}</small><b>${texteTA(derIso)}</b></span>
        <span><small>Plus haute · ${dateCourte(hauteIso.date)}</small><b>${texteTA(hauteIso)}</b></span>
      </div>
      <ul class="historique">${(U.isoleesToutes ? iso : iso.slice(0, 5)).map((m) => ligneMesure(m, { date: true })).join('')}</ul>
      ${iso.length > 5 ? `<button class="lien" data-action="isolees-toutes">${U.isoleesToutes ? 'Voir moins' : `Voir les ${iso.length - 5} autres`}</button>` : ''}` : ''}
      <button class="btn btn-large" data-action="mesure-isolee">${I.plus} Mesure isolée</button>
    </section>`;
  window.scrollTo(0, 0);
}

export function vueReleve(r) {
  flottant.innerHTML = '';
  if (r.statut === 'en-cours') S.majReleve(r);
  const l = S.mesuresComptees(r);
  const tout = S.mesuresReleve(r);
  const moy = S.moyenneTension(l);
  const parMoment = (mo) => S.moyenneTension(l.filter((m) => m.bloc.endsWith(mo)));
  const matin = parMoment('matin'), soir = parMoment('soir');
  const blocs = r.blocs.filter((b) => S.mesuresBloc(r, b).length);
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${periodeReleve(r)} · ${STATUT_RELEVE[r.statut]}${r.prolonge ? ' · prolongé' : ''}</small><h1>Relevé 3/3/3</h1></div>
      </div>
      ${tout.length ? actions([['pdf-releve', 'pdf', 'PDF', `data-id="${r.id}"`], ['texte-releve', 'partage', 'Texte', `data-id="${r.id}"`]]) : ''}
    </header>
    ${moy ? `<div class="carte-graphe bilan-ta">
      <p class="graphe-titre">Moyenne <small>${moy.n} mesure${moy.n > 1 ? 's' : ''}</small></p>
      <p class="ta-grand"><b>${texteTA(moy)}</b> mmHg${moy.pouls ? `<span>pouls ${moy.pouls}</span>` : ''}</p>
      <div class="ta-moments">
        <span><small>Matin</small><b>${texteTA(matin)}</b>${matin ? `<small>${matin.n} mesures</small>` : ''}</span>
        <span><small>Soir</small><b>${texteTA(soir)}</b>${soir ? `<small>${soir.n} mesures</small>` : ''}</span>
      </div>
      <p class="aide">Pression pulsée ${chiffreTA('pp', moy.sys - moy.dia)} · pression moyenne ${chiffreTA('pam', TA.pam(moy))} · repère en automesure : moins de 135/85.</p>
    </div>` : ''}
    <div class="carte-graphe">${grilleReleve(r, { valeurs: true })}</div>
    ${carteLecture(r)}
    ${l.length > 2 ? `<div class="carte-graphe">
      <p class="graphe-titre">Chaque mesure <small>systolique en bleu, diastolique en gris</small></p>
      ${G.courbe({ points: l.map((m) => ({ etiquette: `${dateCourte(m.bloc.split('|')[0])} ${m.bloc.endsWith('matin') ? 'matin' : 'soir'}`, y: m.sys, tip: `${texteTA(m)}${m.pouls ? ` · pouls ${m.pouls}` : ''}\n${dateCourte(m.date)} · ${m.heure}` })), reference: l.map((m) => m.dia), seuils: [135, 85], hauteur: 160 })}
    </div>` : ''}
    ${blocs.map((b) => `<p class="sous-titre">${b.moment === 'matin' ? 'Matin' : 'Soir'} · ${dateCourte(b.date, true)}${b.remplace ? ' · remplacé, hors moyenne' : ''}</p><ul class="historique">${S.mesuresBloc(r, b).map((m) => ligneMesure(m)).join('')}</ul>`).join('')}
    <div class="pied">
      ${r.statut === 'en-cours' ? `<button class="lien" data-action="terminer-releve" data-id="${r.id}">Terminer ce relevé incomplet</button>` : ''}
      <button class="lien danger" data-action="supprimer-releve" data-id="${r.id}">Supprimer ce relevé et ses mesures</button>
    </div>`;
  window.scrollTo(0, 0);
}

/** Démarre la saisie d'un bloc : consignes, calme, puis les mesures qui manquent (jusqu'à 3). */
export function mesurerBloc(r, bloc) {
  const n = S.mesuresBloc(r, bloc).length;
  if (n >= 3) return toast('Ce bloc est déjà complet');
  fenetreAvantMesure(`Bloc ${NOM_MOMENT[bloc.moment]} · ${3 - n} mesure${3 - n > 1 ? 's' : ''} à faire, à une minute d'écart.`,
    (contexte) => fenetreTension(null, { releve: r.id, bloc: S.cleBloc(bloc), moment: bloc.moment, k: n + 1, contexte }));
}

/**
 * Saisie d'une mesure.
 * serie = { releve, bloc, moment, k, contexte, bras, depuis } : bloc d'un relevé, 3 mesures enchaînées avec une minute d'attente.
 * isolee : mesure hors protocole, avec les symptômes.
 */
export function fenetreTension(m, serie = null, { contexte: contexteDepart = null, isolee = false } = {}) {
  const nouveau = !m;
  const enReleve = !!(serie || m?.releve);
  isolee = isolee || (m && !m.releve);
  const derniere = S.tensions().slice(-1)[0];
  // Séance du jour : ajoutée d'elle-même au contexte d'une nouvelle mesure.
  const duJour = nouveau ? (seancesParDate().get(aujourdhui()) || []).filter((x) => x.couleur !== '#a3aab3') : [];
  const ctxSeance = duJour.length ? `Séance aujourd'hui (${duJour.map((x) => x.nom).join(', ')})` : null;
  const depart = [...(serie?.contexte || contexteDepart || [])];
  if (ctxSeance && !depart.includes(ctxSeance)) depart.push(ctxSeance);
  const v = m || { date: aujourdhui(), heure: maintenantHM(), contexte: depart, symptomes: [], bras: serie?.bras ?? derniere?.bras ?? '', irregulier: false };
  const puces = [...CONTEXTES_TENSION, ...(v.contexte || []).filter((c) => !CONTEXTES_TENSION.includes(c))];
  const titre = serie ? `Bloc ${NOM_MOMENT[serie.moment]} · mesure ${serie.k} sur 3` : nouveau ? 'Mesure isolée' : `Mesure du ${dateCourte(v.date)}`;
  ouvrirFenetre(`
    <form class="form-tension">
      <h2>${titre}</h2>
      ${serie?.depuis ? '<p class="attente" data-attente></p>' : serie ? '<p class="aide">Assis, dos appuyé, brassard au niveau du cœur, sans parler.</p>' : ''}
      <div class="ta-champs">
        <label class="champ"><span>Systolique</span><input name="sys" inputmode="numeric" value="${v.sys ?? ''}" autocomplete="off"></label>
        <label class="champ"><span>Diastolique</span><input name="dia" inputmode="numeric" value="${v.dia ?? ''}" autocomplete="off"></label>
        <label class="champ"><span>Pouls</span><input name="pouls" inputmode="numeric" value="${v.pouls ?? ''}" autocomplete="off"></label>
      </div>
      <p class="ta-calculs" data-calculs></p>
      <label class="interrupteur"><input type="checkbox" name="irregulier" ${v.irregulier ? 'checked' : ''}><span></span>Battement irrégulier signalé</label>
      ${isolee ? `<p class="titre-choix">Ce que tu ressens</p>
        <div class="choix" data-symptomes>${[...SYMPTOMES_TA, ...(v.symptomes || []).filter((x) => !SYMPTOMES_TA.includes(x))].map((c) => `<button type="button" class="puce ${v.symptomes?.includes(c) ? 'choisi' : ''}" data-sym="${c}">${c}</button>`).join('')}</div>
        <p class="alerte-ta grave" data-urgence hidden>${I.alerte}<span>Douleur dans la poitrine, gêne pour respirer, vue troublée, paralysie ou trouble de la parole : appelle le 15 (ou le 112) sans attendre.</span></p>` : ''}
      <p class="titre-choix">Contexte</p>
      <div class="choix" data-contexte>${puces.map((c) => `<button type="button" class="puce ${v.contexte?.includes(c) ? 'choisi' : ''}" data-ctx="${c}">${c}</button>`).join('')}</div>
      <p class="titre-choix">Bras</p>
      <div class="choix" data-groupe>
        <input type="hidden" name="bras" value="${v.bras || ''}">
        ${[['', 'Non précisé'], ['G', 'Gauche'], ['D', 'Droit']].map(([k, n]) => `<button type="button" class="puce ${(v.bras || '') === k ? 'choisi' : ''}" data-choix="${k}">${n}</button>`).join('')}
      </div>
      <label class="champ"><span>Note</span><textarea name="note" rows="3" autocapitalize="sentences" placeholder="${isolee ? 'Ce que tu faisais, depuis quand…' : 'Mal dormi, après 2 cafés…'}">${esc(v.note || '')}</textarea></label>
      ${enReleve ? `<p class="aide">${nouveau ? 'Date et heure notées automatiquement.' : `Mesurée le ${dateCourte(v.date)} à ${v.heure}.`}</p>` : `<div class="deux-champs">
        <label class="champ"><span>Date</span><input type="date" name="date" value="${v.date}" max="${aujourdhui()}"></label>
        <label class="champ"><span>Heure</span><input type="time" name="heure" value="${v.heure}"></label>
      </div>`}
      <button class="btn btn-principal btn-large">${serie && serie.k < 3 ? 'Enregistrer et passer à la suivante' : 'Enregistrer'}</button>
      ${nouveau ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cette mesure</button></div>'}
    </form>`, (fd, form) => {
    const sys = Math.round(num(fd.get('sys'))), dia = Math.round(num(fd.get('dia'))), pouls = Math.round(num(fd.get('pouls')));
    if (!(sys >= 60 && sys <= 260) || !(dia >= 30 && dia <= 160) || sys <= dia) return toast('Vérifie les valeurs : systolique puis diastolique, en mmHg');
    const contexte = [...form.querySelectorAll('[data-ctx].choisi')].map((b) => b.dataset.ctx);
    const symptomes = [...form.querySelectorAll('[data-sym].choisi')].map((b) => b.dataset.sym);
    const mesure = {
      ...(m || {}),
      id: m?.id || uid('t'),
      // En relevé : vraie date et heure de l'enregistrement ; sinon celles du formulaire (heure non touchée = maintenant).
      date: enReleve ? (m?.date || aujourdhui()) : fd.get('date') || aujourdhui(),
      heure: enReleve ? (m?.heure || maintenantHM()) : (nouveau && fd.get('heure') === v.heure ? maintenantHM() : fd.get('heure')) || maintenantHM(),
      sys, dia, pouls: pouls >= 25 && pouls <= 240 ? pouls : null, irregulier: fd.get('irregulier') === 'on',
      bras: fd.get('bras') || null, contexte, note: String(fd.get('note') || '').trim(),
      ...(serie ? { releve: serie.releve, bloc: serie.bloc } : {}),
      ...(isolee ? { symptomes } : {}),
    };
    S.enregistrerTension(mesure);
    if (sys >= 180 || dia >= 110) { fermer(); return fenetreTresHaute(mesure, serie); }
    if (serie && serie.k < 3) return fenetreTension(null, { ...serie, k: serie.k + 1, contexte, bras: mesure.bras || '', depuis: Date.now() });
    fermer();
    if (serie) {
      const r = S.releve(serie.releve);
      const moyBloc = S.moyenneTension(S.tensions().filter((x) => x.releve === serie.releve && x.bloc === serie.bloc));
      S.majReleve(r);
      toast(r.statut === 'complet' ? `Relevé terminé · moyenne ${texteTA(S.moyenneTension(S.mesuresComptees(r)))}` : `Bloc ${NOM_MOMENT[serie.moment]} fait · ${texteTA(moyBloc)}`);
    } else toast('Mesure enregistrée');
    if (location.hash.startsWith('#/sante/releve/') && m?.releve) return vueReleve(S.releve(m.releve));
    if (location.hash === '#/sante/tension') vueTension(); else aller('#/sante/tension');
  });
  const form = couche.querySelector('form');
  form.querySelector('[data-contexte]').addEventListener('click', (ev) => { const b = ev.target.closest('[data-ctx]'); if (b) b.classList.toggle('choisi'); });
  const sy = form.querySelector('[data-symptomes]');
  if (sy) {
    const urg = form.querySelector('[data-urgence]');
    const majUrg = () => { urg.hidden = ![...sy.querySelectorAll('.choisi')].some((b) => URGENTS_TA.includes(b.dataset.sym)); };
    sy.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sym]'); if (b) { b.classList.toggle('choisi'); majUrg(); } });
    majUrg();
  }
  const sp = form.querySelector('[data-f="supprimer"]');
  if (sp) sp.onclick = () => {
    if (!confirmerDeux(sp)) return;
    S.supprimerTension(m.id); fermer(); toast('Mesure supprimée');
    if (m.releve && location.hash.startsWith('#/sante/releve/')) vueReleve(S.releve(m.releve)); else vueTension();
  };
  const calc = form.querySelector('[data-calculs]');
  const majCalculs = () => {
    const sys = Math.round(num(form.elements.sys.value)), dia = Math.round(num(form.elements.dia.value));
    calc.innerHTML = sys > dia && dia >= 30 ? `Pression pulsée ${chiffreTA('pp', sys - dia)} · moyenne ${chiffreTA('pam', TA.pam({ sys, dia }))}` : '';
  };
  form.elements.sys.addEventListener('input', majCalculs);
  form.elements.dia.addEventListener('input', majCalculs);
  majCalculs();
  const att = form.querySelector('[data-attente]');
  if (att) {
    const maj = () => {
      if (!att.isConnected) return clearInterval(t);
      const reste = 60 - Math.floor((Date.now() - serie.depuis) / 1000);
      att.classList.toggle('prete', reste <= 0);
      att.innerHTML = reste > 0 ? `${I.chrono}<span>Patiente encore <b>${duree(reste)}</b>, bras au repos</span>` : `${I.check}<span>Tu peux mesurer</span>`;
      if (reste <= 0) clearInterval(t);
    };
    const t = setInterval(maj, 500);
    maj();
  }
}

/** Mesure à 180/110 ou plus : la refaire au calme, puis consulter si elle se confirme. */
function fenetreTresHaute(m, serie) {
  ouvrirFenetre(`
    <div>
      <h2>Mesure très haute : ${texteTA(m)}</h2>
      <p class="alerte-ta grave">${I.alerte}<span>Refais une mesure après quelques minutes de repos, assis et au calme. Si elle se confirme, consulte rapidement un médecin. En cas de maux de tête violents, de douleur dans la poitrine ou de troubles de la vue : appelle le 15 (ou le 112).</span></p>
      <button class="btn btn-principal btn-large" data-f="refaire">${I.chrono} ${serie && serie.k < 3 ? 'Continuer le bloc après 5 minutes' : 'Refaire après 5 minutes'}</button>
      <button class="btn btn-large" data-f="ok">Fermer</button>
    </div>`);
  couche.querySelector('[data-f="refaire"]').onclick = () => fenetreCalme(() => (serie && serie.k < 3
    ? fenetreTension(null, { ...serie, k: serie.k + 1, depuis: null })
    : fenetreTension(null, null, { contexte: m.contexte, isolee: true })));
  couche.querySelector('[data-f="ok"]').onclick = () => { fermer(); if (serie) S.majReleve(S.releve(serie.releve)); if (location.hash === '#/sante/tension') vueTension(); else aller('#/sante/tension'); };
}

/** Export texte d'un relevé. */
export function texteReleveTension(r) {
  const l = S.mesuresComptees(r);
  const moy = S.moyenneTension(l);
  const ligne = (x) => (x ? `${texteTA(x)} mmHg${x.pouls ? ` · pouls ${x.pouls}` : ''} (${x.n} mesure${x.n > 1 ? 's' : ''})` : '–');
  let t = `Relevé d'automesure tensionnelle (règle des 3)\nDu ${dateNum(r.debut)} au ${dateNum(r.fin || aujourdhui())} · ${STATUT_RELEVE[r.statut]}${r.prolonge ? ', prolongé d\'un jour' : ''}\nGénéré le ${dateNum(aujourdhui())}\n\n`;
  t += `Moyenne : ${ligne(moy)}\n  Matin : ${ligne(S.moyenneTension(l.filter((m) => m.bloc.endsWith('matin'))))}\n  Soir : ${ligne(S.moyenneTension(l.filter((m) => m.bloc.endsWith('soir'))))}\n\n`;
  t += 'Repère en automesure : moins de 135/85 mmHg.\n';
  for (const b of r.blocs) {
    const ms = S.mesuresBloc(r, b);
    if (!ms.length) continue;
    t += `\n${b.moment === 'matin' ? 'Matin' : 'Soir'} · ${dateCourte(b.date, true)}${b.remplace ? ' (remplacé, hors moyenne)' : ''}\n`;
    for (const m of ms) t += `  ${m.heure}  ${texteTA(m)}${m.pouls ? `  pouls ${m.pouls}` : ''}${m.bras ? `  bras ${m.bras === 'G' ? 'gauche' : 'droit'}` : ''}${m.irregulier ? '  [battement irrégulier]' : ''}${m.contexte?.length ? `  ${m.contexte.join(', ')}` : ''}${m.note ? `  « ${m.note} »` : ''}\n`;
  }
  return t;
}

/** Démarrer un relevé : ce matin, ce soir ou demain matin. */
export function commencerReleve(quand) {
  if (S.releveEnCours()) return toast('Un relevé est déjà en cours');
  const demain = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return aujourdhui(d); })();
  const r = quand === 'demain' ? S.commencerReleve(demain, false) : S.commencerReleve(S.jourDuBloc(quand), quand === 'soir');
  if (quand === 'demain') { toast('Relevé prêt : premier bloc demain matin'); return vueTension(); }
  const bloc = r.blocs.find((b) => b.moment === quand && b.date === S.jourDuBloc(quand));
  vueTension();
  mesurerBloc(r, bloc);
}

/** PDF : choisir les relevés (le dernier par défaut) et, en option, les mesures isolées. */
export function fenetrePdfReleves() {
  const l = S.releves().filter((r) => S.mesuresReleve(r).length).sort((a, b) => b.debut.localeCompare(a.debut));
  const iso = S.mesuresIsolees();
  ouvrirFenetre(`
    <form>
      <h2>Relevés de tension en PDF</h2>
      <p class="aide">Plusieurs relevés : une page compare leurs moyennes, puis chaque relevé suit. Le PDF est créé maintenant puis partagé ; l'appli n'en garde pas de copie.</p>
      ${l.length ? `<div class="consignes">${l.map((r, i) => { const m = S.moyenneTension(S.mesuresComptees(r)); return `<label class="consigne"><input type="checkbox" name="r" value="${r.id}" ${i === 0 ? 'checked' : ''}><span>${I.check}</span>${periodeReleve(r)} · ${m ? texteTA(m) : '–'} · ${STATUT_RELEVE[r.statut]}</label>`; }).join('')}</div>` : '<p class="aide">Pas encore de relevé.</p>'}
      ${iso.length ? `<p class="titre-choix">Hors protocole</p><div class="consignes"><label class="consigne"><input type="checkbox" name="isolees"><span>${I.check}</span>Ajouter les mesures isolées (${iso.length}), dans une section à part</label></div>` : ''}
      <button class="btn btn-principal btn-large">${I.pdf} Créer le PDF</button>
    </form>`, (fd) => {
    const ids = fd.getAll('r');
    const isolees = fd.get('isolees') === 'on';
    if (!ids.length && !isolees) return toast('Choisis au moins un relevé');
    fermer();
    partagerPdf(ids.length > 1 ? 'Relevés tension' : 'Relevé tension', () => D.pdfReleves(ids, { isolees }));
  });
}
