// Écran : carnet de santé (suivis et mesures), et « Noter » depuis l'accueil ou le carnet.
import * as S from '../store.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { fenetreBlessure, fenetrePointBlessure } from '../ecrans/blessures.js';
import * as M from '../maladies.js';
import { fenetreMaladie, fenetrePointMaladie, fenetrePoussee, resumeEtat } from '../ecrans/maladies.js';
import { carteAnnee } from '../ecrans/ensemble.js';
import { liste } from '../quotidien.js';
import * as V from '../vaccins.js';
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
    ${carteAnnee()}
    <div class="menu">${ligneMenu('ensemble', 'stats', "Vue d'ensemble", 'Tout, jour par jour')}</div>
    <h3 class="titre-section">Quotidien</h3>
    <div class="menu">${ligneMenu('nuits', 'lune', 'Nuits', nuits.length ? `Dernière : ${dateCourte(nuits[0].date)}` : 'Sommeil, forme au réveil')}
      ${ligneMenu('journees', 'soleil', 'Journées', journees.length ? `Dernière : ${dateCourte(journees[0].date)}` : 'Le bilan du soir')}</div>
    <h3 class="titre-section">Suivis</h3>
    <div class="menu">${ligneMenu('blessures', 'pansement', 'Blessures', actives.length ? `${actives.length} en cours · ${actives.map((b) => esc(b.nom)).join(', ')}` : S.blessures().length ? 'Aucune en cours' : 'Douleurs et gênes, jour après jour')}
      ${ligneMenu('maladies', 'thermometre', 'Maladies', M.ouvertes().length ? M.ouvertes().map((m) => `${esc(M.nomDe(m))} · ${resumeEtat(m).toLowerCase()}`).join(', ') : M.maladies().length ? 'Aucune en cours' : 'Rhume, gastro, migraine…')}
      ${ligneMenu('long-cours', 'feuille', 'Au long cours', M.longcours().length ? M.longcours().map((c) => esc(c.nom)).join(', ') : 'Allergies, maladies chroniques')}</div>
    <h3 class="titre-section">Mesures</h3>
    <div class="menu">${ligneMenu('mensurations', 'regle', 'Mensurations', mesures.length ? `Dernière : ${dateCourte(mesures.at(-1).date)}` : 'Poids, tour de taille…')}
      ${ligneMenu('tensions', 'coeur', 'Tension', releve ? 'Relevé en cours' : derniere ? `Dernière mesure : ${dateCourte(derniere.date)}` : 'Relevés à domicile')}</div>
    <h3 class="titre-section">Repères</h3>
    <div class="menu">${ligneMenu('vaccins', 'seringue', 'Vaccins', V.vaccins().doses.length ? `${V.vaccins().doses.length} dose${V.vaccins().doses.length > 1 ? 's' : ''} notée${V.vaccins().doses.length > 1 ? 's' : ''}` : 'Ce qui est fait, ce qui vient')}
      ${ligneMenu('groupe-sanguin', 'goutte', 'Groupe sanguin', V.profil().groupe ? `${V.profil().groupe} · compatibilités` : 'Compatibilités')}</div>`;
  window.scrollTo(0, 0);
}

/** Noter, au jour choisi : un suivi déjà ouvert (en un toucher) ou quelque chose de nouveau. */
export function fenetreNoter(date = aujourdhui()) {
  const depuis = (x) => { if (!x) return 'pas encore de point'; const n = joursDepuis(x.date); return `${x.intensite}/10 ${n === 0 ? "aujourd'hui" : n === 1 ? 'hier' : `il y a ${n} j`}`; };
  const ligne = (genre, id, icone, nom, sous) => `<button class="ligne-menu" data-suivi="${id}" data-genre="${genre}">${I[icone]}<span><strong>${esc(nom)}</strong><small>${sous}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
  const lignes = [
    ...S.blessuresActives().filter((b) => b.debut <= date).map((b) => ligne('blessure', b.id, 'pansement', b.nom, depuis(b.points.at(-1)))),
    ...M.ouvertes().filter((m) => M.debutDe(m) <= date).map((m) => ligne('maladie', m.id, 'thermometre', M.nomDe(m), `${resumeEtat(m).split(' · ')[0]} · ${depuis(m.points.at(-1))}`)),
    ...M.longcours().map((c) => ligne('poussee', c.id, 'feuille', c.nom, M.pousseeEnCours(c) ? 'Poussée en cours' : 'Nouvelle poussée')),
  ];
  ouvrirFenetre(`
    <h2>Noter <small>${date === aujourdhui() ? "aujourd'hui" : dateCourte(date)}</small></h2>
    ${lignes.length ? `<div class="menu dans-fenetre">${lignes.join('')}</div><p class="titre-choix">Nouveau</p>` : ''}
    <div class="types"><button class="type" data-nouveau="blessure">${I.pansement}Blessure</button><button class="type" data-nouveau="maladie">${I.thermometre}Maladie</button></div>`);
  couche.querySelectorAll('[data-suivi]').forEach((el) => { el.onclick = () => {
    const { suivi: id, genre } = el.dataset;
    if (genre === 'blessure') return fenetrePointBlessure(S.blessure(id), null, date);
    if (genre === 'maladie') return fenetrePointMaladie(M.maladie(id), null, date);
    const c = M.condition(id); return fenetrePoussee(c, M.pousseeEnCours(c), date);
  }; });
  couche.querySelectorAll('[data-nouveau]').forEach((el) => { el.onclick = () => (el.dataset.nouveau === 'blessure' ? fenetreBlessure(null, date) : fenetreMaladie(null, date)); });
}
