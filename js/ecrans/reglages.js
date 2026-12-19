// Écran : réglages.
import * as S from '../store.js';
import { texteDernierExport } from '../ecrans/accueil.js';
import { ligneMenu } from '../ecrans/carnet.js';
import { CHOIX_FICHIER } from '../ecrans/sauvegarde.js';
import { I } from '../icones.js';
import { app, flottant } from '../ui.js';

export const VERSION = 10;

export function vueReglages() {
  flottant.innerHTML = '';
  const r = S.get().reglages;
  const origine = S.get().importe;
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Panakeia</small><h1>Réglages</h1></div>
      </div>
    </header>
    <h3 class="titre-section">Séance</h3>
    <div class="menu"><label class="ligne-menu interrupteur">${I.ecran}<span class="lm-texte"><strong>Garder l'écran allumé</strong><small>Pendant une séance</small></span><input type="checkbox" data-reglage="antiVeille" ${r.antiVeille ? 'checked' : ''}><span class="lm-bascule"></span></label></div>
    <h3 class="titre-section">Carnet</h3>
    <div class="menu">${ligneMenu('ce-que-je-note', 'carnet', 'Ce que je note', 'Choisir les éléments proposés')}
      ${ligneMenu('types-de-jour', 'calendrier', 'Types de jour', 'Ma semaine habituelle')}</div>
    <h3 class="titre-section">Données</h3>
    <div class="menu">${ligneMenu('exporter', 'partage', 'Exporter', `Dernier : <span data-dernier-export>${texteDernierExport()}</span>`)}
      <label class="ligne-menu fichier">${I.article}<span><strong>Importer une sauvegarde</strong><small>Panakeia ou Sport, remplace tout après vérification</small></span><span class="chevron-droit">${I.droite}</span>${CHOIX_FICHIER}</label>
      ${S.copieDisponible() ? ligneMenu('annuler-import', 'reset', "Revenir avant le dernier import", "Remet les données d'avant") : ''}</div>
    <p class="aide centre version">Version ${VERSION}${origine ? ` · données venues de ${origine.de}` : ''}<br>Tout reste sur cet appareil : pense à exporter.</p>`;
  window.scrollTo(0, 0);
}
