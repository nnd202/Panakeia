// Écran : carnet de santé (suivis et mesures), et « Noter » depuis l'accueil ou le carnet.
import * as S from '../store.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { fenetreBlessure, fenetrePointBlessure } from '../ecrans/blessures.js';
import { liste } from '../quotidien.js';
import { I } from '../icones.js';
import { app, couche, esc, flottant, joursDepuis, ouvrirFenetre } from '../ui.js';

/** Une ligne de menu : icône, titre, précision. */
export const ligneMenu = (action, icone, titre, sous = '', extra = '') => `<button class="ligne-menu" data-action="${action}" ${extra}>${I[icone]}<span><strong>${titre}</strong>${sous ? `<small>${sous}</small>` : ''}</span><span class="chevron-droit">${I.droite}</span></button>`;

export function vueCarnet() {
  flottant.innerHTML = '';
  const actives = S.blessuresActives();
  const nuits = liste('nuit'), journees = liste('journee');
  const mesures = S.corps().mesures;
  const releve = S.releveEnCours();
  const derniere = S.tensions().at(-1);
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Suivis et mesures</small><h1>Carnet de santé</h1></div>
        <button class="bouton-tete court" data-action="noter">${I.plus} Noter</button>
      </div>
    </header>
    <h3 class="titre-section">Quotidien</h3>
    <div class="menu">${ligneMenu('nuits', 'lune', 'Nuits', nuits.length ? `Dernière : ${dateCourte(nuits[0].date)}` : 'Sommeil, forme au réveil')}
      ${ligneMenu('journees', 'soleil', 'Journées', journees.length ? `Dernière : ${dateCourte(journees[0].date)}` : 'Le bilan du soir')}</div>
    <h3 class="titre-section">Suivis</h3>
    <div class="menu">${ligneMenu('blessures', 'pansement', 'Blessures', actives.length ? `${actives.length} en cours · ${actives.map((b) => esc(b.nom)).join(', ')}` : S.blessures().length ? 'Aucune en cours' : 'Douleurs et gênes, jour après jour')}</div>
    <h3 class="titre-section">Mesures</h3>
    <div class="menu">${ligneMenu('mensurations', 'regle', 'Mensurations', mesures.length ? `Dernière : ${dateCourte(mesures.at(-1).date)}` : 'Poids, tour de taille…')}
      ${ligneMenu('tensions', 'coeur', 'Tension', releve ? 'Relevé en cours' : derniere ? `Dernière mesure : ${dateCourte(derniere.date)}` : 'Relevés à domicile')}</div>`;
  window.scrollTo(0, 0);
}

/** Noter une douleur : un suivi en cours (un point de plus) ou un nouveau. */
export function fenetreNoter(date = aujourdhui()) {
  const l = S.blessuresActives().filter((b) => b.debut <= date);
  if (!l.length) return fenetreBlessure(null, date);
  const quand = date === aujourdhui() ? "aujourd'hui" : dateCourte(date);
  ouvrirFenetre(`
    <h2>Noter <small>${quand}</small></h2>
    <div class="menu dans-fenetre">${l.map((b) => {
      const der = b.points.at(-1);
      const j = der ? joursDepuis(der.date) : null;
      return `<button class="ligne-menu" data-suivi="${b.id}">${I.pansement}<span><strong>${esc(b.nom)}</strong><small>${der ? `${der.intensite}/10 ${j === 0 ? "aujourd'hui" : j === 1 ? 'hier' : `il y a ${j} j`}` : 'pas encore de point'}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
    }).join('')}</div>
    <button class="btn btn-large" data-nouveau>${I.plus} Nouvelle douleur ou blessure</button>`);
  couche.querySelectorAll('[data-suivi]').forEach((el) => { el.onclick = () => fenetrePointBlessure(S.blessure(el.dataset.suivi), null, date); });
  couche.querySelector('[data-nouveau]').onclick = () => fenetreBlessure(null, date);
}
