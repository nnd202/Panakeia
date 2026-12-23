// Écran : accueil. Les jours et ce qu'on y a fait, le programme en cours, les portes vers le reste.
import * as S from '../store.js';
import * as RAP from '../rappels.js';
import { aujourdhui, bilan, dateCourte, duree, dureeSeance, kg } from '../calc.js';
import { boutonsJour, pastilleType } from '../ecrans/quotidien.js';
import { boutonImport } from '../ecrans/sauvegarde.js';
import { gererVeille } from '../ecrans/seance.js';
import { I } from '../icones.js';
import { U, ajouterJours, app, dureeHeures, esc, flottant, joursDepuis } from '../ui.js';

/** Date et heure du dernier export complet, en petit sous « Exporter ». */
export function texteDernierExport() {
  const d = S.get().reglages.dernierExport;
  if (!d) return 'jamais';
  const t = new Date(d);
  return `${t.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} · ${t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

// --- Les jours ----------------------------------------------------------------------

const SEMAINES_MAX = 26;
const lundi = (iso) => ajouterJours(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));

/** Ce qui s'est passé ou est prévu ce jour-là : séances finies, activités libres, splits et activités planifiés. */
function contenuJour(iso) {
  const e = S.get();
  const prevus = iso < aujourdhui() ? [] : e.programmes.filter((p) => p.statut === 'en-cours').flatMap((p) => [
    ...p.splits.filter((sp) => sp.prevu === iso).map((sp) => ({ nom: sp.nom, couleur: sp.couleur, programme: p.id })),
    ...(p.plan?.libres || []).filter((l) => l.date === iso).map((l) => ({ nom: l.nom || 'Activité libre', programme: p.id })),
  ]);
  const seances = e.seances.filter((s) => s.date === iso && s.fin && s.id !== e.encours).sort((a, b) => a.debut.localeCompare(b.debut));
  const activites = (e.activites || []).filter((a) => a.date === iso);
  return { seances, activites, prevus: prevus.filter((p) => ![...seances, ...activites].some((x) => x.nom === p.nom)) };
}

function pointsJour(iso) {
  const c = contenuJour(iso);
  return [
    ...c.seances.map((s) => `<i style="background:${s.couleur}"></i>`),
    ...c.activites.map(() => '<i class="libre"></i>'),
    ...c.prevus.map((p) => `<i class="prevu" style="--c:${p.couleur || 'var(--texte-3)'}"></i>`),
  ].slice(0, 3).join('');
}

function bandeauJours() {
  const auj = aujourdhui();
  const dates = [...S.get().seances.map((s) => s.date), ...(S.get().activites || []).map((a) => a.date)].filter(Boolean).sort();
  const fin = lundi(auj);
  let debut = dates.length ? lundi(dates[0]) : fin;
  const plusTot = ajouterJours(fin, -7 * (SEMAINES_MAX - 1));
  if (debut < plusTot) debut = plusTot;
  const semaines = [];
  for (let l = debut; l <= fin; l = ajouterJours(l, 7)) semaines.push(Array.from({ length: 7 }, (_, i) => ajouterJours(l, i)));
  return `<div class="jours-semaines" data-semaines>${semaines.map((s) => `<div class="jours-semaine">${s.map((iso, i) => {
    const d = new Date(`${iso}T12:00:00`);
    const n = d.getDate();
    return `<button class="jour ${iso === U.jour ? 'choisi' : ''} ${iso === auj ? 'auj' : ''} ${iso > auj ? 'futur' : ''}" data-action="jour" data-date="${iso}" aria-label="${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}">
      <small>${n === 1 ? d.toLocaleDateString('fr-FR', { month: 'short' }) : 'LMMJVSD'[i]}</small><b>${n}</b><span class="jour-points">${pointsJour(iso)}</span></button>`;
  }).join('')}</div>`).join('')}</div>`;
}

function detailJour() {
  const auj = aujourdhui(), iso = U.jour;
  const c = contenuJour(iso);
  const nom = iso === auj ? "Aujourd'hui" : new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' });
  const ligne = (action, id, pastille, titre, infos) => `<button class="jour-ligne" data-action="${action}" data-id="${id}">${pastille}<strong>${esc(titre)}</strong><small>${infos}</small>${I.droite}</button>`;
  const lignes = [
    ...c.seances.map((s) => { const b = bilan(s); return ligne('recap', s.id, `<i style="background:${s.couleur}"></i>`, s.nom, [b.dureeSec >= 60 && dureeSeance(b.dureeSec), b.tonnage && `${kg(Math.round(b.tonnage))} kg`].filter(Boolean).join(' · ')); }),
    ...c.activites.map((a) => ligne('activite', a.id, '<i class="libre"></i>', a.nom, [a.heureDebut && a.heureFin && dureeHeures(a.heureDebut, a.heureFin), a.distance && `${kg(a.distance)} km`, S.allure(a) && `${S.texteAllure(S.allure(a))}/km`].filter(Boolean).join(' · '))),
    ...c.prevus.map((p) => ligne('ouvrir-programme', p.programme, `<i class="prevu" style="--c:${p.couleur || 'var(--texte-3)'}"></i>`, p.nom, iso === auj ? "prévu aujourd'hui" : 'prévu')),
  ];
  const titre = `${nom.charAt(0).toUpperCase()}${nom.slice(1)}`;
  return `<div class="jour-tete">${iso === auj ? `<strong>${titre}</strong>` : `<button class="jour-titre" data-action="jour" data-date="${auj}" aria-label="${titre}, revenir à aujourd'hui"><strong>${titre}</strong><small>Revenir à aujourd'hui</small></button>`}${pastilleType(iso)}</div>
    ${iso > auj ? '' : boutonsJour(iso)}
    ${lignes.join('')}`;
}

/** Montre la semaine du jour choisi, sans animation. */
function caler() {
  const z = app.querySelector('[data-semaines]');
  const s = z?.querySelector('.jour.choisi')?.parentElement;
  if (s) z.scrollLeft = s.offsetLeft - z.offsetLeft;
}

/** Toucher un jour ne change que la carte des jours : le reste de l'écran ne bouge pas. */
export function choisirJour(iso) {
  const retourAuj = iso === aujourdhui() && U.jour !== iso;
  U.jour = iso;
  app.querySelectorAll('.jour').forEach((b) => b.classList.toggle('choisi', b.dataset.date === iso));
  app.querySelector('[data-detail-jour]').innerHTML = detailJour();
  if (retourAuj) caler();
}

// --- Le programme en cours -----------------------------------------------------------

function carteEnCours() {
  const p = S.programmeEnCours();
  if (!p) {
    const prets = S.get().programmes.filter((x) => x.statut === 'preparation').length;
    return `<button class="carte-cours" data-action="programmes"><span class="cc-tete"><span><small>Aucun programme en cours</small><strong>${prets ? 'Choisir le prochain' : 'Créer un programme'}</strong></span>${I.droite}</span></button>`;
  }
  const se = S.seanceEnCours();
  let bas;
  if (se) {
    const b = bilan(se);
    bas = `<span class="cc-seance"><i style="background:${se.couleur}"></i><strong>${esc(se.nom)}</strong><small>${se.debut ? `en cours · ${b.faites}/${b.series} séries` : 'ouverte, pas commencée'}</small>${se.debut && !se.passee ? `<b data-temps-seance>${duree(b.dureeSec)}</b>` : ''}</span>
      ${se.debut ? `<span class="cc-barre"><i style="width:${b.series ? (b.faites / b.series) * 100 : 0}%"></i></span>` : ''}`;
  } else {
    const b = S.bilanProgramme(p);
    const n = b.seances + (b.activites || 0);
    const der = S.seancesDe(p.id).at(-1);
    const j = der ? joursDepuis(der.date) : null;
    const chiffre = (v, t) => `<span><b>${v}</b><small>${t}</small></span>`;
    bas = `<span class="cc-chiffres">${chiffre(n, `séance${n > 1 ? 's' : ''}`)}${n ? chiffre(b.parSemaine.toLocaleString('fr-FR', { maximumFractionDigits: 1 }), 'par semaine') : ''}${der ? chiffre(j === 0 ? "aujourd'hui" : j === 1 ? 'hier' : `il y a ${j} j`, `dernière : ${esc(der.nom)}`) : ''}</span>`;
  }
  return `<button class="carte-cours" data-action="ouvrir-programme" data-id="${p.id}">
    <span class="cc-tete"><span><small>${p.debut ? `En cours depuis le ${dateCourte(p.debut)}` : 'En cours'}</small><strong>${esc(p.nom)}</strong></span>${I.droite}</span>${bas}</button>`;
}

const rappelsActifs = () => { const n = RAP.actifs().length; return n ? `${n} actif${n > 1 ? 's' : ''}` : "Dans l'appli"; };
export const tuile = (action, icone, titre, sous, classe = '') => `<button class="porte ${classe}" data-action="${action}"><span class="porte-icone">${I[icone]}</span><span class="porte-texte"><strong>${titre}</strong><small>${sous}</small></span></button>`;

export function vueAccueil() {
  gererVeille();
  flottant.innerHTML = '';
  if (S.estVide()) return vueBienvenue();
  const auj = aujourdhui();
  // Le jour choisi est gardé le temps d'un aller-retour ; un nouveau jour repart d'aujourd'hui.
  if (!U.jour || U.jourVu !== auj) { U.jour = auj; U.jourVu = auj; }
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const salle = S.salleActive();
  app.innerHTML = `
    <header class="bandeau-tete accueil">
      <div class="bandeau-titre"><small>${date.charAt(0).toUpperCase()}${date.slice(1)}</small><h1>Panakeia</h1></div>
      <div class="accueil-boutons">
        <button class="bouton-tete" data-action="exporter">${I.partage}<span>Exporter<small data-dernier-export>${texteDernierExport()}</small></span></button>
        <button class="bouton-tete rond" data-action="reglages" aria-label="Réglages">${I.roue}</button>
      </div>
    </header>
    <section class="carte-jours" aria-label="Les jours">${bandeauJours()}<div data-detail-jour>${detailJour()}</div></section>
    ${carteEnCours()}
    <div class="portes">
      ${tuile('programmes', 'haltere', 'Programmes', 'Préparer, modifier')}
      ${tuile('carnet', 'carnet', 'Carnet', 'Suivis, mesures')}
      ${tuile('nutrition', 'feuille', 'Nutrition', 'Ma routine', 'verte')}
      ${tuile('salle', 'lieu', 'Salle', salle ? esc(salle.nom) : 'Fréquentation')}
      ${tuile('rappels', 'cloche', 'Rappels', rappelsActifs())}
    </div>`;
  caler();
}

/** Premier lancement : l'appli arrive sans aucune donnée. */
function vueBienvenue() {
  app.innerHTML = `
    <header class="bandeau-tete accueil"><div class="bandeau-titre"><small>Bienvenue</small><h1>Panakeia</h1></div></header>
    <div class="carte-texte"><p class="graphe-titre">L'appli est vide</p>
      <p>Importe l'export complet de Sport ou une sauvegarde de Panakeia. Tu verras ce que contient le fichier avant de valider, puis l'appli vérifiera que rien ne manque.</p></div>
    ${boutonImport('Importer un fichier', 'btn-principal')}
    <button class="btn btn-large" data-action="commencer-vide">Commencer sans données</button>`;
}
