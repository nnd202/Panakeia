// Écran : Vue d'ensemble (une courbe par donnée, un point par jour, semaine ou mois) et la carte « Mon année » du carnet.
import * as E from '../ensemble.js';
import * as M from '../maladies.js';
import * as Q from '../quotidien.js';
import * as S from '../store.js';
import { aujourdhui, dateCourte, dureeSeance } from '../calc.js';
import { BLANC, ROUGES, TURQUOISES, couleurNote, signe } from '../echelle.js';
import { I } from '../icones.js';
import { U, ajouterJours, app, ecartJours, esc, flottant } from '../ui.js';

const PROGRAMME = '#62aec3', RAIL_CLAIR = '#eef2f4', FAIT = '#3f4652', LIBRE = '#98a1ab', POUSSEE = '#5d9c8a';
const MALADIES = { malade: '#7a6cc0', convalescence: '#bcb2e2' };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jourMois = (iso) => `${+iso.slice(8)} ${MOIS[+iso.slice(5, 7) - 1]}`;
const VUES = { jour: 'Jours', semaine: 'Semaines', mois: 'Mois' };
const BIEN = TURQUOISES[2], MAL = ROUGES[2], SOMMEIL = '#6b8fb8';
/** 7,42 → « 7 h 25 » */
export const heures = (x) => { const m = Math.round(x * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

/** Une courbe par donnée. double : −5 à +5 autour d'une ligne ; sinon 0 à 10 depuis le bas. */
const COURBES = [
  { nom: 'Humeur', double: true, v: (j) => E.duJour(j, 'humeur') },
  { nom: 'Forme', double: true, v: (j) => E.duJour(j, 'forme') },
  { nom: 'Nuit', double: true, v: (j) => j.nuit?.note },
  // Sommeil : temps entre le coucher et le lever, en heures (v26). Ni bien ni mal : une couleur à part.
  { nom: 'Sommeil', sommeil: true, v: (j) => { const m = Q.dureeNuit(j.nuit); return m ? m / 60 : null; } },
  { nom: 'Journée', double: true, v: (j) => j.journee?.note },
  { nom: 'Stress', v: (j) => j.journee?.stress },
  { nom: 'Colère', v: (j) => j.journee?.colere },
  // Sans suivi en cours il n'y a rien à noter : pas de croix.
  { nom: 'Douleur', v: (j) => (j.blessures.length ? E.douleur(j) ?? 0 : null), sansCroix: true },
];

const lundi = (iso) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;
/** Les points de la frise : un par jour, semaine ou mois. n[k] : moyenne de la courbe k, et nombre de jours marquants. */
function points(l, vue, courbes) {
  const r = [];
  l.forEach((j, i) => {
    if (!i || vue === 'jour' || (vue === 'semaine' ? !lundi(j.date) : j.date.endsWith('-01'))) r.push({ jours: [] });
    r.at(-1).jours.push(j);
  });
  for (const p of r) {
    p.de = p.jours[0].date; p.a = p.jours.at(-1).date;
    p.n = courbes.map((c) => {
      const v = p.jours.map(c.v).filter((x) => x != null);
      return v.length ? { m: v.reduce((t, x) => t + x, 0) / v.length, forts: v.filter((x) => (c.sommeil ? x < 6 : c.double ? x <= -3 : x >= 6)).length } : null;
    });
    p.seances = p.jours.flatMap((j) => [...j.seances.map((s) => s.couleur || FAIT), ...j.libres.map(() => LIBRE)]);
  }
  return r;
}

const DATES = 18, NOM = 22, ECART = 12, HAUT_DOUBLE = 44, HAUT_SIMPLE = 34, HAUT_SEANCES = 22, HAUT_REPERE = 16, REPERE = '#8d7bb8', REPERE_NUIT = '#3f5f96';
const f1 = (x) => Math.round(x * 10) / 10;
/** Le dessin entier, plus large que l'écran : on le fait défiler. ys : haut de chaque nom. */
function frise(pts, courbes, vue, largeur, reps = []) {
  const pas = vue === 'jour' ? largeur / 28 : vue === 'semaine' ? largeur / 22 : largeur / 12;
  // Peu de points : ils commencent à gauche, le reste est vide.
  const W = Math.max(largeur, pts.length * pas), X = (i) => f1((i + 0.5) * pas);
  const traits = []; // débuts de semaine, de mois ou d'année
  let tete = '', corps = '', y = DATES;
  // Trop près du bord, la date se cale à droite pour ne pas être coupée.
  const etiquette = (i, t) => { const x = f1(i * pas + 3); tete += x + 40 > W ? texteSvg(W - 3, t, 'end') : texteSvg(x, t); };
  pts.forEach((p, i) => {
    const mois = MOIS[+p.de.slice(5, 7) - 1], nouveau = !i || p.de.slice(0, 7) !== pts[i - 1].de.slice(0, 7);
    if (vue === 'jour' && !lundi(p.de)) { traits.push(i); etiquette(i, jourMois(p.de)); }
    if (vue === 'semaine' && nouveau) { traits.push(i); etiquette(i, mois); }
    if (vue === 'mois') { tete += texteSvg(X(i), 'JFMAMJJASOND'[+p.de.slice(5, 7) - 1], 'middle'); if (i && p.de.slice(5, 7) === '01') traits.push(i); }
  });
  const ys = [];
  const bande = (h) => { ys.push(y); const a = y + NOM; y = a + h + ECART; corps += traits.map((i) => `<line x1="${f1(i * pas)}" x2="${f1(i * pas)}" y1="${a - 3}" y2="${a + h + 3}" stroke="#e1e6ea"/>`).join(''); return a; };
  courbes.forEach((c, k) => {
    const h = c.double ? HAUT_DOUBLE : HAUT_SIMPLE, a = bande(h), b = a + h, axe = c.double ? a + h / 2 : b;
    // Sommeil : de 4 h (en bas) à 10 h (en haut), un trait léger à 8 h.
    const Y = (v) => f1(c.double ? axe - (v / 5) * (h / 2) : c.sommeil ? b - Math.max(0, Math.min(1, (v - 4) / 6)) * h : b - (v / 10) * h);
    if (c.sommeil) corps += `<line x1="0" x2="${W}" y1="${Y(8)}" y2="${Y(8)}" stroke="#d6dee6" stroke-dasharray="3 4"/><text x="${W - 2}" y="${Y(8) - 3}" font-size="9" fill="#97a3ad" text-anchor="end">8 h</text>`;
    corps += `<line x1="0" x2="${W}" y1="${axe}" y2="${axe}" stroke="#dde3e7"/>`;
    const debut = pts.findIndex((p) => p.n[k]);
    let ligne = '', aire = '', croix = '', suite = [];
    const finir = () => {
      if (suite.length === 1) { const v = pts[suite[0]].n[k].m; corps += `<circle cx="${X(suite[0])}" cy="${Y(v)}" r="2.2" fill="${c.sommeil ? SOMMEIL : c.double && v >= 0 ? BIEN : MAL}"/>`; }
      if (suite.length > 1) {
        // Passe exactement par les notes, sans jamais les dépasser.
        const d = suite.map((i, q) => { const v = Y(pts[i].n[k].m); if (!q) return `M${X(i)} ${v}`; const m = f1(X(i) - pas / 2); return `C${m} ${Y(pts[i - 1].n[k].m)} ${m} ${v} ${X(i)} ${v}`; }).join('');
        ligne += d; aire += `${d}L${X(suite.at(-1))} ${axe}L${X(suite[0])} ${axe}Z`;
      }
      suite = [];
    };
    pts.forEach((p, i) => {
      if (p.n[k]) { suite.push(i); return; }
      finir();
      // Avant la première note, et aujourd'hui tant que rien n'est noté, une croix n'apprendrait rien.
      if (!c.sansCroix && i > debut && p.a !== aujourdhui()) croix += `M${f1(X(i) - 1.7)} ${f1(axe - 1.7)}l3.4 3.4m0 -3.4l-3.4 3.4`;
    });
    finir();
    const moitie = (id, y0, y1, couleur) => `<clipPath id="${id}"><rect x="0" y="${y0}" width="${W}" height="${y1 - y0}"/></clipPath><g clip-path="url(#${id})"><path d="${aire}" fill="${couleur}" fill-opacity=".16"/><path d="${ligne}" fill="none" stroke="${couleur}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    if (ligne) corps += c.double ? moitie(`ens-h${k}`, a - 3, axe, BIEN) + moitie(`ens-b${k}`, axe, b + 3, MAL) : moitie(`ens-h${k}`, a - 3, b + 3, c.sommeil ? SOMMEIL : MAL);
    if (croix) corps += `<path d="${croix}" fill="none" stroke="#98a3ac" stroke-width="1.1" stroke-linecap="round"/>`;
  });
  // Repères d'état : une perle les jours où c'est noté ; par semaine ou par mois, une barre selon la part des jours.
  reps.forEach((t, k) => {
    const a = bande(HAUT_REPERE);
    corps += `<line x1="0" x2="${W}" y1="${a + HAUT_REPERE}" y2="${a + HAUT_REPERE}" stroke="#eef1f3"/>`;
    // Deux couleurs (v28) : journée et nuit. « Nuit et journée » : moitié gauche la nuit, moitié droite la journée.
    const deux = Q.quandDe(t) === 'deux', cy = a + HAUT_REPERE / 2;
    pts.forEach((p, i) => {
      const r = p.reps[k];
      if (!r.n) return;
      const x = X(i);
      if (vue === 'jour') {
        if (!deux) { corps += `<circle cx="${x}" cy="${cy}" r="4.2" fill="${r.nuit ? REPERE_NUIT : REPERE}"/>`; return; }
        corps += `<circle cx="${x}" cy="${cy}" r="4.2" fill="none" stroke="#d9dee3" stroke-width="1"/>`;
        if (r.nuit) corps += `<path d="M${x} ${f1(cy - 4.2)}A4.2 4.2 0 0 0 ${x} ${f1(cy + 4.2)}Z" fill="${REPERE_NUIT}"/>`;
        if (r.jour) corps += `<path d="M${x} ${f1(cy - 4.2)}A4.2 4.2 0 0 1 ${x} ${f1(cy + 4.2)}Z" fill="${REPERE}"/>`;
        return;
      }
      const h = (m) => f1(Math.max(3, (m / p.jours.length) * HAUT_REPERE));
      if (!deux) { const t2 = h(r.n); corps += `<rect x="${f1(x - 3.5)}" y="${f1(a + HAUT_REPERE - t2)}" width="7" height="${t2}" rx="2.5" fill="${r.nuit && !r.jour ? REPERE_NUIT : REPERE}"/>`; return; }
      if (r.nuit) { const t2 = h(r.nuit); corps += `<rect x="${f1(x - 4)}" y="${f1(a + HAUT_REPERE - t2)}" width="3.6" height="${t2}" rx="1.6" fill="${REPERE_NUIT}"/>`; }
      if (r.jour) { const t2 = h(r.jour); corps += `<rect x="${f1(x + 0.4)}" y="${f1(a + HAUT_REPERE - t2)}" width="3.6" height="${t2}" rx="1.6" fill="${REPERE}"/>`; }
    });
  });
  // Séances : une perle par séance ; par semaine ou par mois, une barre selon leur nombre.
  const a = bande(HAUT_SEANCES), max = Math.max(1, ...pts.map((p) => p.seances.length));
  pts.forEach((p, i) => {
    const n = p.seances.length;
    if (vue === 'jour') p.seances.slice(0, 3).forEach((c, q) => { corps += `<circle cx="${X(i)}" cy="${f1(a + HAUT_SEANCES / 2 + (q - (Math.min(3, n) - 1) / 2) * 8)}" r="${n > 1 ? 3.6 : 4.4}" fill="${c}"/>`; });
    else if (n) { const t = f1(Math.max(4, (n / max) * HAUT_SEANCES)); corps += `<rect x="${f1(X(i) - 3.5)}" y="${f1(a + HAUT_SEANCES - t)}" width="7" height="${t}" rx="2.5" fill="${PROGRAMME}"/>`; }
  });
  return { W, X, pas, ys, h: y, svg: `<svg class="ens-svg" style="width:${W}px;height:${y}px" viewBox="0 0 ${W} ${y}" role="img" aria-label="${[...courbes.map((c) => c.nom), ...reps.map((t) => t.nom || t.emoji), 'Séances'].join(', ')}">${tete}${corps}</svg>` };
}
const texteSvg = (x, t, ancre = 'start') => `<text x="${x}" y="11" font-size="10.5" fill="#5f6873" text-anchor="${ancre}">${t}</text>`;

/**
 * Moyennes de sommeil autour du point choisi : sa semaine (lundi à dimanche), son mois, et tout ce qui est noté.
 * Une nuit sans coucher ou sans lever ne compte pas.
 */
function moyennesSommeil(iso) {
  const tous = E.jours(E.premiereDate(), aujourdhui()).map((j) => ({ date: j.date, h: Q.dureeNuit(j.nuit) / 60 })).filter((x) => x.h);
  if (!tous.length) return '';
  const moy = (l) => (l.length ? `<b>${heures(l.reduce((t, x) => t + x.h, 0) / l.length)}</b><small>${pluriel(l.length, 'nuit')}</small>` : '<small>rien de noté</small>');
  const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const lun = d.toISOString().slice(0, 10); d.setDate(d.getDate() + 6); const dim = d.toISOString().slice(0, 10);
  const mois = new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return `<section class="carte-graphe ens-sommeil"><h3>Sommeil moyen</h3>
    <div><span>Semaine du ${jourMois(lun)}</span>${moy(tous.filter((x) => x.date >= lun && x.date <= dim))}</div>
    <div><span>${mois.charAt(0).toUpperCase() + mois.slice(1)}</span>${moy(tous.filter((x) => x.date.slice(0, 7) === iso.slice(0, 7)))}</div>
    <div><span>Depuis le ${jourMois(tous[0].date)}</span>${moy(tous)}</div>
    <p class="aide">Du coucher au lever, sans retirer les réveils.</p></section>`;
}

const pluriel = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
/** Ce qu'on lit à droite de chaque nom. */
function valeur(p, c, k, vue) {
  const n = p.n[k];
  if (!n) return c.sansCroix ? '–' : '<small class="seul">pas noté</small>';
  if (c.sommeil) return vue === 'jour' || !n.forts ? heures(n.m) : `<small>${pluriel(n.forts, 'nuit')} courte${n.forts > 1 ? 's' : ''}</small>${heures(n.m)}`;
  const v = Math.abs(n.m) < 0.05 ? 0 : f1(n.m);
  const t = signe(v, c.double).replace('.', ',') + (c.double ? '' : '<em>/10</em>');
  return vue === 'jour' || !n.forts ? t : `<small>${n.forts} ${n.forts > 1 ? 'jours' : 'jour'} ${c.double ? 'dur' : 'fort'}${n.forts > 1 ? 's' : ''}</small>${t}`;
}
function titrePoint(p, vue) {
  const d = (iso, o) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', o);
  const t = vue === 'jour' ? d(p.de, { weekday: 'long', day: 'numeric', month: 'long' }) : vue === 'mois' ? d(p.de, { month: 'long', year: 'numeric' }) : p.de === p.a ? d(p.de, { day: 'numeric', month: 'long' }) : `${jourMois(p.de)} – ${jourMois(p.a)}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Tout ce qui est noté un jour. */
function lecture(j) {
  const d = new Date(`${j.date}T12:00:00`);
  const titre = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const sommeil = Q.dureeNuit(j.nuit);
  const chiffres = [['nuit', j.nuit?.note, true], ['au lit', sommeil ? dureeSeance(sommeil * 60) : null], ['journée', j.journee?.note, true], ['forme', E.duJour(j, 'forme'), true], ['humeur', E.duJour(j, 'humeur'), true], ['stress', j.journee?.stress], ['colère', j.journee?.colere], ['appétit', Q.APPETITS[j.journee?.appetit]?.court]].filter(([, v]) => v != null);
  const faits = [j.journee?.sortie && 'Sortie', j.journee?.cheat && 'Cheat meal', j.journee?.alcool && 'Alcool', ...Q.etiquettes().map((t) => { const r = Q.repereLe(j, t.id); if (!r.nuit && !r.jour) return null; const quand = Q.quandDe(t) === 'deux' || (r.nuit && Q.quandDe(t) !== 'nuit') || (r.jour && Q.quandDe(t) === 'nuit') ? ` ${r.nuit && r.jour ? 'nuit et journée' : r.nuit ? 'la nuit' : 'dans la journée'}` : ''; return esc(Q.texteEtiquette(t, t.montrerNom)) + quand; })].filter(Boolean);
  const ligne = (action, id, couleur, nom, detail) => `<button class="jour-ligne" data-action="${action}" data-id="${id}"><i style="background:${couleur}"></i><strong>${esc(nom)}</strong><small>${detail}</small>${I.droite}</button>`;
  const suites = [
    ...j.seances.map((s) => ligne('recap', s.id, s.couleur || FAIT, s.nom, s.ressenti ? `ressenti ${s.ressenti}/10` : 'séance')),
    ...j.libres.map((x) => ligne('activite', x.id, LIBRE, x.nom, 'activité libre')),
    ...j.blessures.filter((x) => !x.repos).map((x) => ligne('blessure', x.b.id, x.v ? couleurNote(x.v) : `${BLANC};box-shadow:inset 0 0 0 1.5px ${ROUGES[2]}`, x.b.nom, x.note ? `${x.v}/10` : `${x.v}/10 au dernier point`)),
    ...j.maladies.map((x) => ligne('maladie', x.m.id, MALADIES[x.etat], M.nomDe(x.m), M.ETATS[x.etat].toLowerCase())),
    ...j.poussees.map((x) => ligne('condition', x.c.id, POUSSEE, x.c.nom, 'poussée')),
  ];
  const rien = !chiffres.length && !faits.length && !suites.length && !j.journee?.texte && !j.nuit?.texte;
  const premier = E.premiereDate(), auj = aujourdhui();
  return `<div class="ens-tete"><button class="btn-icone" data-ens="-1" aria-label="Jour précédent" ${j.date <= premier ? 'disabled' : ''}>${I.retour}</button>
      <strong aria-live="polite">${titre.charAt(0).toUpperCase()}${titre.slice(1)}<small>${Q.TYPES[j.type]}</small></strong>
      <button class="btn-icone" data-ens="1" aria-label="Jour suivant" ${j.date >= auj ? 'disabled' : ''}>${I.droite}</button></div>
    ${chiffres.length ? `<div class="ens-chiffres">${chiffres.map(([n, v, double]) => `<span>${typeof v === 'number' ? `<b><i style="background:${couleurNote(v, double)}"></i>${signe(v, double)}${double ? '' : '<em>/10</em>'}</b>` : `<b>${v}</b>`}<small>${n}</small></span>`).join('')}</div>` : ''}
    ${faits.length ? `<p class="ens-faits">${faits.join(' · ')}</p>` : ''}
    ${j.nuit?.texte ? `<p class="ens-texte"><small>Nuit</small>${esc(j.nuit.texte)}</p>` : ''}
    ${j.journee?.texte ? `<p class="ens-texte">${j.nuit?.texte ? '<small>Journée</small>' : ''}${esc(j.journee.texte)}</p>` : ''}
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
    ...b.maladies.map((x) => rangDuree(M.nomDe(x.m), n, bandes(l, (j) => MALADIES[j.maladies.find((y) => y.m === x.m)?.etat]))),
    ...M.longcours().filter((c) => l.some((j) => j.poussees.some((x) => x.c === c))).map((c) => rangDuree(c.nom, n, bandes(l, (j) => (j.poussees.some((x) => x.c === c) ? POUSSEE : null))))].join('');
  return r ? `<div class="carte-graphe ens-durees"><p class="graphe-titre">Ce qui a duré</p>${lettresMois}${r}<p class="ens-legende"><span>${rail([ROUGES[1]])} douleur</span><span>${rail([ROUGES[3]])} 5 ou plus</span>${b.maladies.length ? `<span>${rail([MALADIES.malade])} malade</span><span>${rail([MALADIES.convalescence])} convalescence</span>` : ''}${l.some((j) => j.poussees.length) ? `<span>${rail([POUSSEE])} poussée</span>` : ''}</p></div>` : '';
}

/** Petite case de légende. */
const rail = (l) => `<b class="rail">${l.map((c) => `<i style="background:${c}"></i>`).join('')}</b>`;

export function vueEnsemble() {
  flottant.innerHTML = '';
  const e = (U.ensemble ||= { vue: 'jour', jour: aujourdhui(), x: null }), auj = aujourdhui();
  // Une seule frise jusqu'à aujourd'hui, trois années au plus.
  const de = [E.premiereDate(), `${+auj.slice(0, 4) - 2}-01-01`].sort()[1];
  if (e.jour > auj) e.jour = auj; else if (e.jour < de) e.jour = de;
  const l = E.jours(de, auj);
  const courbes = COURBES.filter((c) => l.some((j) => c.v(j) != null));
  const pts = points(l, e.vue, courbes);
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <div class="bandeau-titre"><small>Tout, au fil des jours</small><h1>Vue d'ensemble</h1></div></div></header>
    <div class="etapes ens-periodes">${Object.entries(VUES).map(([k, t]) => `<button class="${k === e.vue ? 'choisi' : ''}" data-vue="${k}" aria-pressed="${k === e.vue}">${t}</button>`).join('')}</div>
    <section class="carte-graphe ens-carte">
      <div class="ens-tete"><button class="btn-icone" data-pas="-1" aria-label="Précédent">${I.retour}</button><button class="ens-date" data-vers-jour aria-live="polite"></button><button class="btn-icone" data-pas="1" aria-label="Suivant">${I.droite}</button></div>
      <div class="ens-frise"><div class="ens-trait" data-trait></div><div class="ens-zone" data-zone></div><div data-noms></div></div>
      <div class="ens-curseur" data-curseur role="slider" tabindex="0" aria-label="Se déplacer" aria-valuemin="1" aria-valuemax="${pts.length}"><i></i></div>
    </section>
    <section class="carte-graphe ens-jour" data-jour-lu></section>
    <div data-sommeil></div>
    <div data-resume></div>
    <p class="aide">Au-dessus de la ligne, ça va ; en dessous, ça ne va pas. Stress, colère et douleur partent du bas et montent quand c'est fort. Petite croix : pas noté.${e.vue === 'jour' ? ' Blessure : entre deux points, la dernière intensité notée est gardée.' : ' Chaque point est une moyenne.'}</p>`;
  const $ = (q) => app.querySelector(q);
  const zone = $('[data-zone]'), trait = $('[data-trait]'), curseur = $('[data-curseur]'), bouton = curseur.firstElementChild, lu = $('[data-jour-lu]');
  // Repères d'état notés au moins une fois sur la période.
  const reps = Q.etiquettes().filter((t) => l.some((j) => { const r = Q.repereLe(j, t.id); return r.nuit || r.jour; }));
  // Pour chaque point : jours avec le repère (n), dont la nuit, dont la journée.
  pts.forEach((p) => { p.reps = reps.map((t) => { const r = p.jours.map((j) => Q.repereLe(j, t.id)); return { n: r.filter((x) => x.nuit || x.jour).length, nuit: r.filter((x) => x.nuit).length, jour: r.filter((x) => x.jour).length }; }); });
  const large = zone.clientWidth, f = frise(pts, courbes, e.vue, large, reps);
  zone.innerHTML = f.svg;
  $('[data-noms]').innerHTML = [...courbes.map((c) => c.nom), ...reps.map((t) => esc(Q.texteEtiquette(t, t.montrerNom))), 'Séances'].map((n, k) => `<div class="ens-nom" style="top:${f.ys[k]}px"><strong>${n}</strong><span></span></div>`).join('');
  const valeurs = [...app.querySelectorAll('.ens-nom span')];
  let i = Math.max(0, pts.findIndex((p) => e.jour <= p.a)), x = 0, annee = null;

  const placer = () => { trait.style.transform = bouton.style.transform = `translateX(${x}px)`; };
  /** Ce qui suit le doigt : la date et les valeurs. */
  const ecrire = () => {
    const p = pts[i];
    $('[data-vers-jour]').textContent = titrePoint(p, e.vue);
    courbes.forEach((c, k) => { valeurs[k].innerHTML = valeur(p, c, k, e.vue); });
    reps.forEach((t, k) => {
      const r = p.reps[k], deux = Q.quandDe(t) === 'deux';
      valeurs[courbes.length + k].innerHTML = !r.n ? '–' : e.vue === 'jour' ? (deux ? (r.nuit && r.jour ? 'nuit et journée' : r.nuit ? 'la nuit' : 'dans la journée') : 'oui')
        : `${deux ? `<small>${pluriel(r.nuit, 'nuit')}, ${pluriel(r.jour, 'journée')}</small>` : ''}${r.n} j<em>/${p.jours.length}</em>`;
    });
    valeurs.at(-1).innerHTML = e.vue === 'jour' ? p.jours[0].seances.map((s) => esc(s.nom)).concat(p.jours[0].libres.map((s) => esc(s.nom))).join(' · ') || '–' : p.seances.length || '–';
    $('[data-pas="-1"]').disabled = !i; $('[data-pas="1"]').disabled = i === pts.length - 1;
    curseur.setAttribute('aria-valuenow', i + 1); curseur.setAttribute('aria-valuetext', titrePoint(p, e.vue));
  };
  /** Ce qui se lit dessous, une fois le geste fini. */
  const lire = () => {
    const p = pts[i];
    if (e.jour < p.de || e.jour > p.a) e.jour = p.a;
    e.x = x / large;
    if (e.vue === 'jour') {
      lu.innerHTML = lecture(p.jours[0]);
      lu.querySelectorAll('[data-ens]').forEach((b) => { b.onclick = () => choisir(i + +b.dataset.ens); });
    } else {
      lu.innerHTML = `<div class="ens-liens seuls">${e.vue === 'mois' ? '<button class="lien" data-vers="semaine">Voir par semaine</button>' : ''}<button class="lien" data-vers="jour">Voir jour par jour</button></div>`;
      lu.querySelectorAll('[data-vers]').forEach((b) => { b.onclick = () => changer(b.dataset.vers); });
    }
    const an = p.a.slice(0, 4);
    $('[data-sommeil]').innerHTML = moyennesSommeil(p.a);
    if (an !== annee) { annee = an; $('[data-resume]').innerHTML = resumeAnnee(E.jours(`${an}-01-01`, `${an}-12-31`), an); }
  };
  const borne = (k) => Math.max(0, Math.min(pts.length - 1, k));
  const sous = (px) => borne(Math.floor((px + zone.scrollLeft) / f.pas));
  /** Choisit un point ; la frise ne bouge que s'il est hors de l'écran. */
  const choisir = (k, ou) => {
    i = borne(k);
    const px = f.X(i) - zone.scrollLeft;
    if (ou != null || px < 0 || px > large) zone.scrollLeft = f.X(i) - (ou ?? (px < 0 ? 0.2 : 0.8)) * large;
    x = f.X(i) - zone.scrollLeft; placer(); ecrire(); lire();
  };
  // La frise glisse sous le trait, qui reste en place ; à l'arrêt, il se cale sur le point.
  let calage = 0;
  const caler = () => { calage = 0; if (!zone.isConnected) return; x = f.X(i) - zone.scrollLeft; placer(); lire(); };
  zone.addEventListener('scroll', () => {
    const k = sous(x);
    if (k === i && !calage && Math.abs(f.X(i) - zone.scrollLeft - x) < 1) return; // déplacé par choisir()
    if (k !== i) { i = k; ecrire(); }
    clearTimeout(calage); calage = setTimeout(caler, 140);
  }, { passive: true });
  zone.onclick = (ev) => choisir(sous(ev.clientX - zone.getBoundingClientRect().left));
  let tenu = false;
  const suivre = (ev) => {
    const k = sous(Math.max(0, Math.min(large - 1, ev.clientX - zone.getBoundingClientRect().left)));
    if (k === i) return;
    i = k; x = f.X(i) - zone.scrollLeft; placer(); ecrire();
  };
  curseur.onpointerdown = (ev) => { tenu = true; curseur.setPointerCapture(ev.pointerId); suivre(ev); };
  curseur.onpointermove = (ev) => { if (tenu) suivre(ev); };
  curseur.onpointerup = curseur.onpointercancel = () => { if (tenu) { tenu = false; choisir(i); } };
  curseur.onkeydown = (ev) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (s) { ev.preventDefault(); choisir(i + s); } };
  const changer = (vue) => { e.vue = vue; const y = window.scrollY; vueEnsemble(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-vue]').forEach((b) => { b.onclick = () => changer(b.dataset.vue); });
  app.querySelectorAll('[data-pas]').forEach((b) => { b.onclick = () => choisir(i + +b.dataset.pas); });
  $('[data-vers-jour]').onclick = () => lu.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.scrollTo(0, 0);
  choisir(i, e.x ?? 0.9); // 0.9 : la frise va au bout, aujourd'hui se voit en entier
}

/** Ouvre la vue sur aujourd'hui, un point par jour, semaine ou mois. */
export function preparerEnsemble(vue) { U.ensemble = { vue, jour: aujourdhui(), x: null }; }

/** Carte « Mon année » en tête du carnet : programmes, blessures et maladies en trois lignes. */
export function carteAnnee() {
  const an = aujourdhui().slice(0, 4), de = `${an}-01-01`, auj = aujourdhui();
  const l = E.jours(de, auj), total = ecartJours(de, `${an}-12-31`) + 1;
  return `<button class="carte-annee" data-action="mon-annee"><span class="ca-tete"><strong>Mon année</strong><small>${an}</small>${I.droite}</span>
    ${lettresMois}
    ${rangDuree('Sport', total, programmesDe(de, `${an}-12-31`))}${rangDuree('Blessures', total, bandes(l, (j) => douleurFranche(E.douleur(j))))}${rangDuree('Maladies', total, bandes(l, (j) => MALADIES[E.etatMaladie(j)]))}</button>`;
}
