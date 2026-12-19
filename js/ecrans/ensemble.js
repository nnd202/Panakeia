// Écran : Vue d'ensemble (semaine, 4 semaines, année) et la carte « Mon année » du carnet.
import * as E from '../ensemble.js';
import * as M from '../maladies.js';
import * as Q from '../quotidien.js';
import * as S from '../store.js';
import { aujourdhui, dateCourte, dureeSeance } from '../calc.js';
import { APPETIT, BLANC, FOND, ROUGES, TURQUOISES, couleurNote, signe } from '../echelle.js';
import { I } from '../icones.js';
import { U, ajouterJours, app, ecartJours, esc, flottant } from '../ui.js';

// Chaque ligne est un rail gris : pas noté, on voit le rail et un point ; les couleurs viennent de js/echelle.js.
const PROGRAMME = '#62aec3', RAIL = FOND, RAIL_CLAIR = '#eef2f4', FAIT = '#3f4652', LIBRE = '#98a1ab', POUSSEE = '#5d9c8a';
const MALADIES = { malade: '#7a6cc0', convalescence: '#bcb2e2' };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jourMois = (iso) => `${+iso.slice(8)} ${MOIS[+iso.slice(5, 7) - 1]}`;
const PERIODES = { semaine: ['Semaine', 7], mois: ['4 semaines', 28], annee: ['Année', 0] };

/** Période affichée : [début, fin]. La fin de l'année en cours est le 31 décembre, jours à venir laissés vides. */
function bornes() {
  const e = (U.ensemble ||= { periode: 'mois', fin: aujourdhui(), jour: aujourdhui() });
  if (e.periode === 'annee') return [`${e.fin.slice(0, 4)}-01-01`, `${e.fin.slice(0, 4)}-12-31`];
  return [ajouterJours(e.fin, 1 - PERIODES[e.periode][1]), e.fin];
}

/** Tout ce qui se suit, par famille. couleurs(jour) : une ou plusieurs couleurs, ou rien si ce n'est pas noté. */
function familles() {
  const note = (nom, f, double) => ({ nom, sorte: double ? 'double' : 'simple', couleurs: (j) => [couleurNote(f(j), double)].filter(Boolean) });
  const fait = (nom, cle) => ({ nom, couleurs: (j) => (j.journee?.[cle] ? [FAIT] : []) });
  return [
    [{ nom: 'Séances', couleurs: (j) => [...j.seances.map((s) => s.couleur || FAIT), ...j.libres.map(() => LIBRE)] }],
    [note('Nuit', (j) => j.nuit?.note, true), note('Journée', (j) => j.journee?.note, true), note('Forme', (j) => E.duJour(j, 'forme'), true), note('Humeur', (j) => E.duJour(j, 'humeur'), true)],
    [note('Stress', (j) => j.journee?.stress), note('Colère', (j) => j.journee?.colere), note('Douleur', (j) => (j.blessures.length ? E.douleur(j) ?? 0 : null))],
    [{ nom: 'Appétit', sorte: 'appetit', couleurs: (j) => [APPETIT[j.journee?.appetit]].filter(Boolean) }, fait('Sortie', 'sortie'), fait('Cheat meal', 'cheat'), fait('Alcool', 'alcool')],
    [{ nom: 'Maladies', sorte: 'maladie', couleurs: (j) => { const e = E.etatMaladie(j); return e ? [MALADIES[e]] : []; } }, { nom: 'Long cours', couleurs: (j) => (j.poussees.length ? [POUSSEE] : []) }],
  ];
}
/** Les lignes de la grille : les séances, puis seulement ce qui est noté dans la période. */
function lignes(l) {
  return familles().map((g, k) => g.filter((r) => !k || l.some((j) => r.couleurs(j).length))).flatMap((g, k) => { if (k && g[0]) g[0].saut = true; return g; });
}

const texteSvg = (x, t, ancre = 'start') => `<text x="${x}" y="10" font-size="10.5" fill="#5f6873" text-anchor="${ancre}">${t}</text>`;
const svg = (W, h, nom, c) => `<svg class="ens-svg" style="width:${W}px;height:${h}px" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(nom)}, jour par jour">${c}</svg>`;
/** Une case : ses couleurs empilées, ou un point si rien n'est noté. */
const dessinCase = (c, x, y, l, h, r) => (c.length ? c.map((f, q) => `<rect x="${x}" y="${y + (q * h) / c.length}" width="${l}" height="${h / c.length - (c.length > 1 ? 1 : 0)}" rx="${r}" fill="${f}"/>`).join('') : `<circle cx="${x + l / 2}" cy="${y + h / 2}" r="1.4" fill="#98a3ac"/>`);
const contour = (x, y, l, h) => `<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="4" fill="none" stroke="#15323c" stroke-width="1.8"/>`;

const H = 22, HAUT = 17, TETE = 16, SAUT = 7;
/** Semaine et 4 semaines : un rail par donnée, un jour par colonne, un liseré autour du jour choisi. */
function grille(l, rangs, largeur) {
  const n = l.length, ecart = 3.5, pas = (largeur - 2 * ecart) / n, jeu = 1.4, lc = pas - jeu;
  const i0 = l.findIndex((j) => j.date === U.ensemble.jour);
  const X = (i) => i * pas + (i0 < 0 ? 0 : i > i0 ? 2 * ecart : i === i0 ? ecart : 0);
  let bas = TETE;
  const ys = rangs.map((r) => { if (r.saut) bas += SAUT; const y = bas + (H - HAUT) / 2; bas += H; return y; });
  const corps = rangs.map((r, k) => `<rect x="${-jeu / 2}" y="${ys[k]}" width="${X(n - 1) + pas}" height="${HAUT}" rx="3" fill="${RAIL}"/>${l.map((j, i) => dessinCase(r.couleurs(j), X(i), ys[k] + 1, lc, HAUT - 2, 2.5)).join('')}`).join('');
  const reperes = n === 7 ? l.map((j, i) => texteSvg(X(i) + lc / 2, dateCourte(j.date, false).split(' ')[0], 'middle')).join('')
    : [0, 7, 14, 21, 27].map((i) => texteSvg(X(i) + (i === 27 ? lc : 0), i ? +l[i].date.slice(8) : jourMois(l[i].date), i === 27 ? 'end' : 'start')).join('');
  const i = (px) => { let k = n - 1; while (k > 0 && X(k) > px) k -= 1; return k; };
  return { indice: (x) => i(x), svg: svg(largeur, bas + 3, rangs.map((r) => r.nom).join(', '), corps + reperes + (i0 < 0 ? '' : contour(X(i0) - ecart + 0.6, TETE - 1, lc + 2 * ecart - 1.2, bas - TETE + 2))) };
}

const PAS = 19, CASE = 16;
/** Année : une seule donnée, une colonne par semaine, du lundi au dimanche. */
function calendrier(l, rang) {
  const premier = (new Date(`${l[0].date}T12:00:00`).getDay() + 6) % 7; // rang du 1er janvier dans sa semaine
  const ou = (i) => [Math.floor((i + premier) / 7) * PAS + 3, ((i + premier) % 7) * PAS + TETE + 3];
  const W = (Math.floor((l.length - 1 + premier) / 7) + 1) * PAS + 4, h = 7 * PAS + TETE + 4;
  let c = `<rect x="0" y="${TETE}" width="${W}" height="${h - TETE}" rx="8" fill="${RAIL}"/>`;
  l.forEach((j, i) => {
    const [x, y] = ou(i);
    if (j.date.endsWith('-01')) c += texteSvg(x, MOIS[+j.date.slice(5, 7) - 1]);
    if (!j.futur) c += dessinCase(rang.couleurs(j), x, y, CASE, CASE, 4);
    if (j.date === U.ensemble.jour) c += contour(x - 1.5, y - 1.5, CASE + 3, CASE + 3);
  });
  return { x: ou(l.findIndex((j) => j.date === U.ensemble.jour))[0], indice: (x, y) => Math.max(0, Math.min(l.length - 1, Math.floor((x - 1.5) / PAS) * 7 + Math.max(0, Math.min(6, Math.floor((y - TETE - 1.5) / PAS))) - premier)), svg: svg(W, h, rang.nom, c) };
}

/** Tout ce qui est noté un jour. */
function lecture(j) {
  const d = new Date(`${j.date}T12:00:00`);
  const titre = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const sommeil = Q.dureeNuit(j.nuit);
  const chiffres = [['nuit', j.nuit?.note, true], ['au lit', sommeil ? dureeSeance(sommeil * 60) : null], ['journée', j.journee?.note, true], ['forme', E.duJour(j, 'forme'), true], ['humeur', E.duJour(j, 'humeur'), true], ['stress', j.journee?.stress], ['colère', j.journee?.colere], ['appétit', Q.APPETITS[j.journee?.appetit]?.court]].filter(([, v]) => v != null);
  const faits = [j.journee?.sortie && 'Sortie', j.journee?.cheat && 'Cheat meal', j.journee?.alcool && 'Alcool'].filter(Boolean);
  const ligne = (action, id, couleur, nom, detail) => `<button class="jour-ligne" data-action="${action}" data-id="${id}"><i style="background:${couleur}"></i><strong>${esc(nom)}</strong><small>${detail}</small>${I.droite}</button>`;
  const suites = [
    ...j.seances.map((s) => ligne('recap', s.id, s.couleur || FAIT, s.nom, s.ressenti ? `ressenti ${s.ressenti}/10` : 'séance')),
    ...j.libres.map((x) => ligne('activite', x.id, LIBRE, x.nom, 'activité libre')),
    ...j.blessures.filter((x) => !x.repos).map((x) => ligne('blessure', x.b.id, x.v ? couleurNote(x.v) : `${BLANC};box-shadow:inset 0 0 0 1.5px ${ROUGES[2]}`, x.b.nom, x.note ? `${x.v}/10` : `${x.v}/10 au dernier point`)),
    ...j.maladies.map((x) => ligne('maladie', x.m.id, MALADIES[x.etat], M.nomDe(x.m), M.ETATS[x.etat].toLowerCase())),
    ...j.poussees.map((x) => ligne('condition', x.c.id, POUSSEE, x.c.nom, 'poussée')),
  ];
  const rien = !chiffres.length && !faits.length && !suites.length && !j.journee?.texte;
  const premier = E.premiereDate(), auj = aujourdhui();
  return `<div class="ens-tete"><button class="btn-icone" data-ens="-1" aria-label="Jour précédent" ${j.date <= premier ? 'disabled' : ''}>${I.retour}</button>
      <strong aria-live="polite">${titre.charAt(0).toUpperCase()}${titre.slice(1)}<small>${Q.TYPES[j.type]}</small></strong>
      <button class="btn-icone" data-ens="1" aria-label="Jour suivant" ${j.date >= auj ? 'disabled' : ''}>${I.droite}</button></div>
    ${chiffres.length ? `<div class="ens-chiffres">${chiffres.map(([n, v, double]) => `<span>${typeof v === 'number' ? `<b><i style="background:${couleurNote(v, double)}"></i>${signe(v, double)}${double ? '' : '<em>/10</em>'}</b>` : `<b>${v}</b>`}<small>${n}</small></span>`).join('')}</div>` : ''}
    ${faits.length ? `<p class="ens-faits">${faits.join(' · ')}</p>` : ''}
    ${j.journee?.texte ? `<p class="ens-texte">${esc(j.journee.texte)}</p>` : ''}
    ${suites.join('')}
    ${rien ? '<p class="ens-faits">Rien de noté ce jour-là.</p>' : ''}
    <div class="ens-liens"><button class="lien" data-action="nuit" data-date="${j.date}">${j.nuit ? 'Modifier' : 'Noter'} la nuit</button><button class="lien" data-action="journee" data-date="${j.date}">${j.journee ? 'Modifier' : 'Noter'} la journée</button></div>`;
}

function resumeAnnee(l, an) {
  const b = E.bilan(l);
  const c = (v, t) => `<span><b>${v}</b><small>${t}</small></span>`;
  const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
  const menu = [
    ...b.blessures.map((x) => `<button class="ligne-menu" data-action="${x.g.zone ? 'zone' : 'blessure'}" data-id="${x.g.id}">${I.pansement}<span><strong>${esc(x.g.nom)}</strong><small>${pl(x.jours, 'jour')} avec douleur · pic ${x.pic}/10${x.g.zone ? ` · zone, ${pl(x.g.l.length, 'suivi')}` : ''}</small></span><span class="chevron-droit">${I.droite}</span></button>`),
    ...b.maladies.map((x) => `<button class="ligne-menu" data-action="maladie" data-id="${x.m.id}">${I.thermometre}<span><strong>${esc(M.nomDe(x.m))}</strong><small>${[x.malade && `${pl(x.malade, 'jour')} malade`, x.convalescence && `${pl(x.convalescence, 'jour')} de convalescence`].filter(Boolean).join(' · ')}</small></span><span class="chevron-droit">${I.droite}</span></button>`),
  ].join('');
  return `<h3 class="titre-section">En ${an}</h3>
    <div class="carte-graphe"><div class="ens-chiffres bilan-annee">${c(b.seances, b.seances > 1 ? 'séances' : 'séance')}${b.libres ? c(b.libres, b.libres > 1 ? 'activités libres' : 'activité libre') : ''}${c(b.douleur, 'jours avec une douleur')}${c(b.malade, 'jours malade')}${b.convalescence ? c(b.convalescence, 'jours de convalescence') : ''}</div></div>
    ${durees(l, b)}
    ${menu ? `<div class="menu">${menu}</div>` : ''}`;
}

/** Regroupe les jours qui se suivent avec la même couleur : [{ c, d, a }]. */
function bandes(l, f) {
  const r = [];
  l.forEach((j, i) => { const c = f(j); if (!c) return; const d = r.at(-1); if (d && d.c === c && d.a === i - 1) d.a = i; else r.push({ c, d: i, a: i }); });
  return r;
}
const douleurFranche = (v) => (v > 0 ? (v >= 5 ? ROUGES[3] : ROUGES[1]) : null);
const programmesDe = (de, a) => S.get().programmes.filter((p) => p.debut && p.debut <= a && (p.fin || aujourdhui()) >= de)
  .map((p) => ({ c: PROGRAMME, d: Math.max(0, ecartJours(de, p.debut)), a: Math.min(ecartJours(de, a), ecartJours(de, p.fin || aujourdhui())) }));
const rangDuree = (nom, total, b) => `<div class="annee-rang"><span>${esc(nom)}</span><svg viewBox="0 0 ${total} 9" preserveAspectRatio="none" aria-hidden="true"><rect width="${total}" height="9" rx="4" fill="${RAIL_CLAIR}"/>${b.map((x) => `<rect x="${x.d}" width="${Math.max(2.5, x.a - x.d + 0.4)}" height="9" fill="${x.c}"/>`).join('')}</svg></div>`;
const lettresMois = `<span class="ca-mois" aria-hidden="true">${[...'JFMAMJJASOND'].map((m) => `<i>${m}</i>`).join('')}</span>`;

/** Ce qui a duré, l'année entière à l'écran : programmes, chaque blessure ou zone, chaque maladie. */
function durees(l, b) {
  const n = l.length, prog = programmesDe(l[0].date, l.at(-1).date);
  const r = [prog.length ? rangDuree('Programmes', n, prog) : '', ...b.blessures.map((x) => rangDuree(x.g.nom, n, bandes(l, (j) => douleurFranche(E.intensite(j, x.g))))),
    ...b.maladies.map((x) => rangDuree(M.nomDe(x.m), n, bandes(l, (j) => MALADIES[j.maladies.find((y) => y.m === x.m)?.etat])))].join('');
  return r ? `<div class="carte-graphe ens-durees"><p class="graphe-titre">Ce qui a duré</p>${lettresMois}${r}<p class="ens-legende"><span>${rail([ROUGES[1]])} douleur</span><span>${rail([ROUGES[3]])} 5 ou plus</span>${b.maladies.length ? `<span>${rail([MALADIES.malade])} malade</span><span>${rail([MALADIES.convalescence])} convalescence</span>` : ''}</p></div>` : '';
}


/** Légende dessinée comme la grille : le même rail, les mêmes cases. null : pas noté. */
const rail = (l) => `<b class="rail">${l.map((c) => `<i ${c ? `style="background:${c}"` : ''}>${c ? '' : '·'}</i>`).join('')}</b>`;
function legende(rangs) {
  const a = (s) => rangs.some((r) => r.sorte === s);
  const p = a('double') && a('simple') ? `<em>${rangs.filter((r) => r.sorte === 'simple').map((r) => r.nom.toLowerCase()).join(', ')}</em>` : '';
  return [a('double') && `<span>${rail([...ROUGES].reverse())}${rail([BLANC])}${rail(TURQUOISES)} −5, 0, +5</span>`, a('simple') && `<span>${rail([BLANC, ...ROUGES])} 0 à 10 ${p}</span>`, `<span>${rail([null])} pas noté</span>`,
    a('appetit') && `<span>${rail(Object.values(APPETIT))} appétit : sans, normal, bon</span>`,
    a('maladie') && `<span>${rail([MALADIES.malade])} malade</span><span>${rail([MALADIES.convalescence])} convalescence</span>`].filter(Boolean).join('');
}

let donnee = 'Séances', gardeX = null; // année : donnée montrée, et défilement gardé quand on en change
export function vueEnsemble() {
  flottant.innerHTML = '';
  const [de, a] = bornes();
  const e = U.ensemble, annee = e.periode === 'annee', auj = aujourdhui();
  if (e.jour < de || e.jour > a || e.jour > auj) e.jour = a > auj ? auj : a;
  const l = E.jours(de, a);
  const rangs = lignes(l);
  // L'année montre une donnée à la fois : la dernière choisie, si elle existe encore.
  const montre = annee ? [rangs.find((r) => r.nom === donnee) || rangs[0]] : rangs;
  const premier = E.premiereDate();
  const titre = annee ? de.slice(0, 4) : `${jourMois(de)} – ${jourMois(a)}`;
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <div class="bandeau-titre"><small>Tout, jour par jour</small><h1>${annee ? 'Mon année' : "Vue d'ensemble"}</h1></div></div></header>
    <div class="etapes ens-periodes">${Object.entries(PERIODES).map(([k, [t]]) => `<button class="${k === e.periode ? 'choisi' : ''}" data-periode="${k}" aria-pressed="${k === e.periode}">${t}</button>`).join('')}</div>
    <div class="ens-nav"><button class="btn-icone" data-page="-1" aria-label="Période précédente" ${de <= premier ? 'disabled' : ''}>${I.retour}</button><strong>${titre}</strong><button class="btn-icone" data-page="1" aria-label="Période suivante" ${a >= auj ? 'disabled' : ''}>${I.droite}</button></div>
    ${annee && rangs.length > 1 ? `<div class="choix defile ens-donnees" role="group" aria-label="Que montrer">${rangs.map((r) => `<button class="puce ${r === montre[0] ? 'choisi' : ''}" data-donnee="${r.nom}" aria-pressed="${r === montre[0]}">${r.nom}</button>`).join('')}</div>` : ''}
    <section class="carte-graphe ens-grille ${annee ? 'annee' : ''}">
      <div class="ens-noms">${annee ? [...'LMMJVSD'].map((x) => `<span>${x}</span>`).join('') : rangs.map((r) => `<span class="${r.saut ? 'saut' : ''}">${esc(r.nom)}</span>`).join('')}</div>
      <div class="ens-zone" data-zone></div>
    </section>
    <div class="ens-legende">${legende(montre)}</div>
    <section class="carte-graphe ens-jour" data-jour-lu></section>
    <div data-resume>${annee ? resumeAnnee(l, de.slice(0, 4)) : ''}</div>
    <p class="aide">${annee ? 'Un carré par jour, une colonne par semaine. ' : ''}Seul ce que tu as noté apparaît. Blessure : entre deux points, la dernière intensité notée est gardée.</p>`;
  const zone = app.querySelector('[data-zone]'), lu = app.querySelector('[data-jour-lu]');
  let g;
  const dessiner = (suivre) => {
    const x = zone.scrollLeft;
    g = annee ? calendrier(l, montre[0]) : grille(l, rangs, zone.clientWidth);
    zone.innerHTML = g.svg;
    lu.innerHTML = lecture(l.find((j) => j.date === e.jour));
    // L'année s'ouvre sur le jour choisi ; ensuite elle ne bouge que s'il sort de la vue.
    if (annee) zone.scrollLeft = suivre === 'centrer' ? (gardeX ?? g.x - zone.clientWidth * 0.8) : g.x < x + 4 || g.x > x + zone.clientWidth - PAS ? g.x - zone.clientWidth * 0.5 : x;
    lu.querySelectorAll('[data-ens]').forEach((b) => { b.onclick = () => choisir(ajouterJours(e.jour, +b.dataset.ens)); });
  };
  const choisir = (iso) => {
    if (iso > auj) return;
    e.jour = iso;
    if (iso < de) { e.fin = annee ? iso : ajouterJours(de, -1); } else if (iso > a) { e.fin = annee ? iso : [auj, ajouterJours(a, PERIODES[e.periode][1])].sort()[0]; } else { dessiner(); return; }
    revoir();
  };
  zone.onclick = (ev) => {
    const r = zone.getBoundingClientRect();
    choisir(l[g.indice(ev.clientX - r.left + zone.scrollLeft, ev.clientY - r.top)].date);
  };
  const revoir = () => { const y = window.scrollY; vueEnsemble(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-periode]').forEach((b) => { b.onclick = () => { e.periode = b.dataset.periode; e.fin = e.periode === 'annee' || ecartJours(e.jour, auj) < PERIODES[e.periode][1] ? (e.periode === 'annee' ? e.jour : auj) : e.jour; revoir(); }; });
  app.querySelectorAll('[data-donnee]').forEach((b) => { b.onclick = () => {
    donnee = b.dataset.donnee; gardeX = zone.scrollLeft; const x = b.parentElement.scrollLeft;
    revoir(); gardeX = null; app.querySelector('.ens-donnees').scrollLeft = x;
  }; });
  app.querySelectorAll('[data-page]').forEach((b) => { b.onclick = () => {
    const s = +b.dataset.page;
    e.fin = annee ? `${+de.slice(0, 4) + s}-12-31` : [auj, ajouterJours(a, s * PERIODES[e.periode][1])].sort()[0];
    e.jour = e.fin > auj ? auj : e.fin; revoir();
  }; });
  window.scrollTo(0, 0);
  dessiner('centrer');
}

/** Ouvre la vue sur aujourd'hui, à la durée voulue. */
export function preparerEnsemble(periode) { const auj = aujourdhui(); U.ensemble = { periode, fin: auj, jour: auj }; }

/** Carte « Mon année » en tête du carnet : programmes, blessures et maladies en trois lignes. */
export function carteAnnee() {
  const an = aujourdhui().slice(0, 4), de = `${an}-01-01`, auj = aujourdhui();
  const l = E.jours(de, auj), total = ecartJours(de, `${an}-12-31`) + 1;
  return `<button class="carte-annee" data-action="mon-annee"><span class="ca-tete"><strong>Mon année</strong><small>${an}</small>${I.droite}</span>
    ${lettresMois}
    ${rangDuree('Sport', total, programmesDe(de, `${an}-12-31`))}${rangDuree('Blessures', total, bandes(l, (j) => douleurFranche(E.douleur(j))))}${rangDuree('Maladies', total, bandes(l, (j) => MALADIES[E.etatMaladie(j)]))}</button>`;
}
