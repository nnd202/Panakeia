// Écran : Vue d'ensemble (semaine, 4 semaines, année) et la carte « Mon année » du carnet.
import * as E from '../ensemble.js';
import * as M from '../maladies.js';
import * as Q from '../quotidien.js';
import * as S from '../store.js';
import * as Z from '../zones.js';
import { aujourdhui, dateCourte, dureeSeance } from '../calc.js';
import { I } from '../icones.js';
import { U, ajouterJours, app, ecartJours, esc, flottant } from '../ui.js';

// Une seule teinte, du clair au foncé : plus c'est foncé, plus la note est haute (pas forcément mieux).
const BLEUS = ['#d8ecf1', '#a5d2dd', '#62aec3', '#2a8fb0', '#1f6175'];
const ORANGES = ['#f6dcbc', '#ebb77d', '#da9142', '#b96f1e', '#8a4d10'];
const FOND = '#eef2f4', FAIT = '#3f4652', LIBRE = '#a3aab3';
const MALADIES = { malade: '#7a6cc0', convalescence: '#cdc7e8' };
// Trois états à ne pas confondre : rien de noté (un petit point), zéro noté (une case vide cerclée), 1 à 10 (une teinte).
const ZERO = 'zero';
const teinte = (r) => (v) => (v == null ? null : v <= 0 ? ZERO : r[Math.min(4, Math.ceil(v / 2) - 1)]);
const bleu = teinte(BLEUS), orange = teinte(ORANGES);
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jourMois = (iso) => `${+iso.slice(8)} ${MOIS[+iso.slice(5, 7) - 1]}`;
const PERIODES = { semaine: ['Semaine', 7], mois: ['4 semaines', 28], annee: ['Année', 0] };

/** Période affichée : [début, fin]. La fin de l'année en cours est le 31 décembre, jours à venir laissés vides. */
function bornes() {
  const e = (U.ensemble ||= { periode: 'mois', fin: aujourdhui(), jour: aujourdhui() });
  if (e.periode === 'annee') return [`${e.fin.slice(0, 4)}-01-01`, `${e.fin.slice(0, 4)}-12-31`];
  return [ajouterJours(e.fin, 1 - PERIODES[e.periode][1]), e.fin];
}

/** Les lignes de la grille : une par donnée, seulement celles où il y a quelque chose dans la période. */
function lignes(l, annee) {
  const note = (nom, f) => ({ nom, couleurs: (j) => [bleu(f(j))].filter(Boolean) });
  const fait = (nom, cle) => ({ nom, couleurs: (j) => (j.journee?.[cle] ? [FAIT] : []) });
  const quotidien = [
    note('Nuit', (j) => j.nuit?.note), note('Forme', (j) => E.duJour(j, 'forme')), note('Humeur', (j) => E.duJour(j, 'humeur')),
    note('Stress', (j) => j.journee?.stress), note('Colère', (j) => j.journee?.colere), fait('Sortie', 'sortie'), fait('Cheat meal', 'cheat'), fait('Alcool', 'alcool'),
  ];
  const blessures = annee
    ? Z.groupes().map((g) => ({ nom: g.nom, blessure: true, cercle: ORANGES[2], couleurs: (j) => { const v = E.intensite(j, g); return v > 0 ? [orange(v)] : []; }, repos: (j) => E.intensite(j, g) === 0 }))
    : [{ nom: 'Blessures', blessure: true, cercle: ORANGES[2], couleurs: (j) => { const v = E.douleur(j); return v != null ? [orange(v)] : j.blessures.some((x) => x.note) ? [ZERO] : []; } }];
  const suite = [...blessures, { nom: 'Maladies', couleurs: (j) => { const e = E.etatMaladie(j); return e ? [MALADIES[e]] : []; } }, { nom: 'Long cours', couleurs: (j) => (j.poussees.length ? ['#5d9c8a'] : []) }];
  return [{ nom: 'Séances', couleurs: (j) => [...j.seances.map((s) => s.couleur || FAIT), ...j.libres.map(() => LIBRE)] },
    ...[...quotidien, ...suite].filter((r) => l.some((j) => r.couleurs(j).length))];
}

const H = 22, HAUT = 16, TETE = 15;
/** La grille en SVG. Le jour choisi est écarté des autres et souligné. */
function grille(l, rangs, largeur, annee) {
  const n = l.length, ecart = annee ? 3 : 4;
  const pas = annee ? 6 : (largeur - 2 * ecart) / n;
  const i0 = l.findIndex((j) => j.date === U.ensemble.jour);
  const X = (i) => i * pas + (i0 < 0 ? 0 : i > i0 ? 2 * ecart : i === i0 ? ecart : 0);
  const W = n * pas + 2 * ecart, bas = TETE + rangs.length * H, total = bas + 6;
  const auj = aujourdhui(), jeu = annee ? 0.8 : 1.6, lc = pas - jeu;
  const cases = rangs.map((r, k) => l.map((j, i) => {
    const y = TETE + k * H + (H - HAUT) / 2, x = X(i);
    if (j.futur) return '';
    const c = r.couleurs(j);
    if (!c.length) return r.repos?.(j) ? `<rect x="${x}" y="${y + HAUT / 2 - 1}" width="${pas}" height="2" fill="#c3c9d0"/>` : annee ? '' : `<circle cx="${x + lc / 2}" cy="${y + HAUT / 2}" r="1.3" fill="#c3c9d0"/>`;
    return c.map((f, q) => {
      const yq = y + (q * HAUT) / c.length, h = HAUT / c.length - (c.length > 1 ? 1 : 0), e = annee ? 0.9 : 1.3;
      return f === ZERO ? `<rect x="${x + e / 2}" y="${yq + e / 2}" width="${lc - e}" height="${h - e}" rx="${annee ? 1 : 2.5}" fill="#fff" stroke="${r.cercle || BLEUS[2]}" stroke-width="${e}"/>`
        : `<rect x="${x}" y="${yq}" width="${lc}" height="${h}" rx="${annee ? 1 : 3}" fill="${f}"/>`;
    }).join('');
  }).join('')).join('');
  const texte = (i, t, ancre) => `<text x="${X(i) + (ancre === 'end' ? lc : ancre === 'middle' ? lc / 2 : 0)}" y="10" font-size="10.5" fill="#69717c" text-anchor="${ancre}">${t}</text>`;
  let reperes = '', fond = '';
  if (annee) {
    l.forEach((j, i) => {
      if (j.date.endsWith('-01')) { reperes += texte(i, MOIS[+j.date.slice(5, 7) - 1], 'start'); fond += `<rect x="${X(i) - 0.9}" y="${TETE}" width="1" height="${bas - TETE}" fill="#d5dbe0"/>`; }
      else if (new Date(`${j.date}T12:00:00`).getDay() === 1) fond += `<rect x="${X(i) - 0.7}" y="${TETE}" width=".6" height="${bas - TETE}" fill="#eef1f3"/>`;
    });
    const ia = l.findIndex((j) => j.date === auj);
    if (ia >= 0) reperes += `<line x1="${X(ia) + pas}" x2="${X(ia) + pas}" y1="${TETE}" y2="${bas}" stroke="#3f4652" stroke-width="1" stroke-dasharray="2 2"/>`;
    // En fond, la durée de chaque programme.
    fond += S.get().programmes.filter((p) => p.debut && p.debut <= l.at(-1).date && (p.fin || auj) >= l[0].date).map((p) => {
      const a = Math.max(0, ecartJours(l[0].date, p.debut)), b = Math.min(n - 1, ecartJours(l[0].date, p.fin || auj));
      return `<rect x="${X(a)}" y="${TETE + 1}" width="${Math.max(pas, X(b) + pas - X(a) - 1.5)}" height="${H - 2}" rx="4" fill="#e9f4f5"/>`;
    }).join('');
  } else if (n === 7) l.forEach((j, i) => { reperes += texte(i, dateCourte(j.date, false).split(' ')[0], 'middle'); });
  else [0, 7, 14, 21, 27].forEach((i) => { reperes += texte(i, i ? +l[i].date.slice(8) : jourMois(l[i].date), i === 27 ? 'end' : 'start'); });
  // Jour choisi : un fond continu qui remplit aussi l'écart, de l'étiquette au trait du bas.
  const marge = ecart - 0.5;
  const choisi = i0 < 0 ? '' : `<rect x="${X(i0) - marge - jeu / 2}" y="0" width="${pas + 2 * marge}" height="${bas + 4}" rx="4" fill="#cfe6ec"/>`;
  const trait = i0 < 0 ? '' : `<rect x="${X(i0) - marge - jeu / 2}" y="${bas + 1}" width="${pas + 2 * marge}" height="3" rx="1.5" fill="#1f7f99"/>`;
  return { pas, X, W, svg: `<svg class="ens-svg" style="width:${W}px;height:${total}px" viewBox="0 0 ${W} ${total}" role="img" aria-label="${rangs.map((r) => esc(r.nom)).join(', ')}, jour par jour">${fond}${choisi}${cases}${reperes}${trait}</svg>` };
}

/** Tout ce qui est noté un jour. */
function lecture(j) {
  const d = new Date(`${j.date}T12:00:00`);
  const titre = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const sommeil = Q.dureeNuit(j.nuit);
  const chiffres = [['nuit', j.nuit?.note], ['au lit', sommeil ? dureeSeance(sommeil * 60) : null], ['forme', E.duJour(j, 'forme')], ['humeur', E.duJour(j, 'humeur')], ['stress', j.journee?.stress], ['colère', j.journee?.colere]].filter(([, v]) => v != null);
  const faits = [j.journee?.sortie && 'Sortie', j.journee?.cheat && 'Cheat meal', j.journee?.alcool && 'Alcool'].filter(Boolean);
  const ligne = (action, id, couleur, nom, detail) => `<button class="jour-ligne" data-action="${action}" data-id="${id}"><i style="background:${couleur}"></i><strong>${esc(nom)}</strong><small>${detail}</small>${I.droite}</button>`;
  const suites = [
    ...j.seances.map((s) => ligne('recap', s.id, s.couleur || FAIT, s.nom, s.ressenti ? `ressenti ${s.ressenti}/10` : 'séance')),
    ...j.libres.map((x) => ligne('activite', x.id, LIBRE, x.nom, 'activité libre')),
    ...j.blessures.filter((x) => !x.repos).map((x) => ligne('blessure', x.b.id, x.v ? orange(x.v) : '#fff;box-shadow:inset 0 0 0 1.5px #da9142', x.b.nom, x.note ? `${x.v}/10` : `${x.v}/10 au dernier point`)),
    ...j.maladies.map((x) => ligne('maladie', x.m.id, MALADIES[x.etat], M.nomDe(x.m), M.ETATS[x.etat].toLowerCase())),
    ...j.poussees.map((x) => ligne('condition', x.c.id, '#5d9c8a', x.c.nom, 'poussée')),
  ];
  const rien = !chiffres.length && !faits.length && !suites.length && !j.journee?.texte;
  const premier = E.premiereDate(), auj = aujourdhui();
  return `<div class="ens-tete"><button class="btn-icone" data-ens="-1" aria-label="Jour précédent" ${j.date <= premier ? 'disabled' : ''}>${I.retour}</button>
      <strong aria-live="polite">${titre.charAt(0).toUpperCase()}${titre.slice(1)}<small>${Q.TYPES[j.type]}</small></strong>
      <button class="btn-icone" data-ens="1" aria-label="Jour suivant" ${j.date >= auj ? 'disabled' : ''}>${I.droite}</button></div>
    ${chiffres.length ? `<div class="ens-chiffres">${chiffres.map(([n, v]) => `<span><b>${v}</b><small>${n}</small></span>`).join('')}</div>` : ''}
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
    ${menu ? `<div class="menu">${menu}</div>` : ''}`;
}

export function vueEnsemble() {
  flottant.innerHTML = '';
  const [de, a] = bornes();
  const e = U.ensemble, annee = e.periode === 'annee', auj = aujourdhui();
  if (e.jour < de || e.jour > a || e.jour > auj) e.jour = a > auj ? auj : a;
  const l = E.jours(de, a);
  const rangs = lignes(l, annee);
  const premier = E.premiereDate();
  const titre = annee ? de.slice(0, 4) : `${jourMois(de)} – ${jourMois(a)}`;
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <div class="bandeau-titre"><small>Tout, jour par jour</small><h1>${annee ? 'Mon année' : "Vue d'ensemble"}</h1></div></div></header>
    <div class="etapes ens-periodes">${Object.entries(PERIODES).map(([k, [t]]) => `<button class="${k === e.periode ? 'choisi' : ''}" data-periode="${k}" aria-pressed="${k === e.periode}">${t}</button>`).join('')}</div>
    <div class="ens-nav"><button class="btn-icone" data-page="-1" aria-label="Période précédente" ${de <= premier ? 'disabled' : ''}>${I.retour}</button><strong>${titre}</strong><button class="btn-icone" data-page="1" aria-label="Période suivante" ${a >= auj ? 'disabled' : ''}>${I.droite}</button></div>
    <section class="carte-graphe ens-grille ${annee ? 'annee' : ''}">
      <div class="ens-noms">${rangs.map((r) => `<span>${esc(r.nom)}</span>`).join('')}</div>
      <div class="ens-zone" data-zone></div>
    </section>
    <section class="carte-graphe ens-jour" data-jour-lu></section>
    <div class="ens-legende"><span>Note <i class="zero"></i> 0 &nbsp;${BLEUS.map((c) => `<i style="background:${c}"></i>`).join('')} 1 à 10</span><span><i class="rien"></i> rien de noté</span>${rangs.some((r) => r.blessure) ? `<span>Douleur ${ORANGES.map((c) => `<i style="background:${c}"></i>`).join('')} 1 à 10</span>` : ''}${rangs.some((r) => r.nom === 'Maladies') ? `<span><i style="background:${MALADIES.malade}"></i> malade <i style="background:${MALADIES.convalescence}"></i> convalescence</span>` : ''}</div>
    <div data-resume>${annee ? resumeAnnee(l, de.slice(0, 4)) : ''}</div>
    <p class="aide">Seules les lignes où tu as noté quelque chose apparaissent. Pour une blessure, entre deux points, la dernière intensité notée est gardée.</p>`;
  const zone = app.querySelector('[data-zone]'), lu = app.querySelector('[data-jour-lu]');
  let g;
  const dessiner = (suivre) => {
    const x = zone.scrollLeft;
    g = grille(l, rangs, zone.clientWidth, annee);
    zone.innerHTML = g.svg;
    lu.innerHTML = lecture(l.find((j) => j.date === e.jour));
    const p = g.X(l.findIndex((j) => j.date === e.jour));
    // L'année s'ouvre sur le jour choisi ; ensuite elle ne bouge que s'il sort de la vue.
    if (annee) zone.scrollLeft = suivre === 'centrer' || p < x + 10 || p > x + zone.clientWidth - 16 ? p - zone.clientWidth * (suivre === 'centrer' ? 0.8 : 0.5) : x;
    lu.querySelectorAll('[data-ens]').forEach((b) => { b.onclick = () => choisir(ajouterJours(e.jour, +b.dataset.ens)); });
  };
  const choisir = (iso) => {
    if (iso > auj) return;
    e.jour = iso;
    if (iso < de) { e.fin = annee ? iso : ajouterJours(de, -1); } else if (iso > a) { e.fin = annee ? iso : [auj, ajouterJours(a, PERIODES[e.periode][1])].sort()[0]; } else { dessiner(); return; }
    revoir();
  };
  zone.onclick = (ev) => {
    const px = ev.clientX - zone.getBoundingClientRect().left + zone.scrollLeft;
    let i = l.length - 1; while (i > 0 && g.X(i) > px) i -= 1;
    choisir(l[i].date);
  };
  const revoir = () => { const y = window.scrollY; vueEnsemble(); window.scrollTo(0, y); };
  app.querySelectorAll('[data-periode]').forEach((b) => { b.onclick = () => { e.periode = b.dataset.periode; e.fin = e.periode === 'annee' || ecartJours(e.jour, auj) < PERIODES[e.periode][1] ? (e.periode === 'annee' ? e.jour : auj) : e.jour; revoir(); }; });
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
  const bandes = (f) => { // regroupe les jours qui se suivent avec la même couleur
    const r = []; l.forEach((j, i) => { const c = f(j); if (!c) return; const d = r.at(-1); if (d && d.c === c && d.a === i - 1) d.a = i; else r.push({ c, d: i, a: i }); }); return r;
  };
  const prog = S.get().programmes.filter((p) => p.debut && (p.fin || auj) >= de).map((p) => ({ c: '#62aec3', d: Math.max(0, ecartJours(de, p.debut)), a: ecartJours(de, p.fin || auj) }));
  const rang = (nom, b) => `<div class="annee-rang"><span>${nom}</span><svg viewBox="0 0 ${total} 9" preserveAspectRatio="none" aria-hidden="true"><rect width="${total}" height="9" rx="4" fill="${FOND}"/>${b.map((x) => `<rect x="${x.d}" width="${Math.max(2.5, x.a - x.d + 0.4)}" height="9" fill="${x.c}"/>`).join('')}</svg></div>`;
  return `<button class="carte-annee" data-action="mon-annee"><span class="ca-tete"><strong>Mon année</strong><small>${an}</small>${I.droite}</span>
    <span class="ca-mois" aria-hidden="true">${[...'JFMAMJJASOND'].map((m) => `<i>${m}</i>`).join('')}</span>
    ${rang('Sport', prog)}${rang('Blessures', bandes((j) => { const v = E.douleur(j); return v == null ? null : v >= 5 ? '#b96f1e' : '#ebb77d'; }))}${rang('Maladies', bandes((j) => MALADIES[E.etatMaladie(j)]))}</button>`;
}
