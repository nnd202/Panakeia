// Écran : accueil.
import * as S from '../store.js';
import { carteIdees } from '../ecrans/exos.js';
import { carteNutrition } from '../ecrans/nutrition.js';
import { carteProgramme } from '../ecrans/programme.js';
import { gererVeille } from '../ecrans/seance.js';
import { boutonImport } from '../ecrans/sauvegarde.js';
import { actions, app, flottant } from '../ui.js';

/** Date et heure du dernier export complet, en petit sous « Exporter » (comme Géo quiz). */
function texteDernierExport() {
  const d = S.get().reglages.dernierExport;
  if (!d) return '<small class="date-export">jamais</small>';
  const t = new Date(d);
  return `<small class="date-export">${t.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} · ${t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>`;
}

export function vueAccueil() {
  gererVeille();
  flottant.innerHTML = '';
  const tous = S.get().programmes;
  const enCours = tous.filter((p) => p.statut === 'en-cours');
  const prep = tous.filter((p) => p.statut === 'preparation');
  const finis = tous.filter((p) => p.statut === 'termine').sort((a, b) => (b.fin || '').localeCompare(a.fin || ''));
  if (S.estVide()) return vueBienvenue();
  const jour = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  app.innerHTML = `
    <header class="bandeau-tete accueil">
      <div class="bandeau-ligne"><div class="bandeau-titre"><small>${jour}</small><h1>Panakeia</h1></div></div>
      ${actions([['programmes', 'reglages', 'Gérer'], ['mensurations', 'coeur', 'Santé'], ['salle', 'lieu', 'Salle'], ['sauvegarder', 'partage', `Exporter${texteDernierExport()}`]])}
    </header>

    <div class="cartes-accueil">${carteNutrition()}${carteIdees()}</div>
    ${enCours.length ? `<h3 class="titre-section">En cours</h3><ul class="liste-programmes">${enCours.map((p) => carteProgramme(p, true)).join('')}</ul>`
      : `<p class="vide">Aucun programme en cours.</p>`}
    ${prep.length ? `<h3 class="titre-section">En préparation</h3><ul class="liste-programmes">${prep.map((p) => carteProgramme(p)).join('')}</ul>` : ''}
    ${finis.length ? `<h3 class="titre-section">Terminés</h3><ul class="liste-programmes">${finis.map((p) => carteProgramme(p)).join('')}</ul>` : ''}
    ${tous.length ? '' : '<button class="btn btn-principal btn-large" data-action="programmes">Créer un programme</button>'}`;
}

/** Premier lancement : l'appli arrive sans aucune donnée. */
function vueBienvenue() {
  app.innerHTML = `
    <header class="bandeau-tete accueil bienvenue"><div class="bandeau-ligne"><div class="bandeau-titre"><small>Bienvenue</small><h1>Panakeia</h1></div></div></header>
    <div class="carte-texte"><p class="graphe-titre">L'appli est vide</p>
      <p>Importe l'export complet de Sport ou une sauvegarde de Panakeia. Tu verras ce que contient le fichier avant de valider, puis l'appli vérifiera que rien ne manque.</p></div>
    ${boutonImport('Importer un fichier', 'btn-principal')}
    <button class="btn btn-large" data-action="commencer-vide">Commencer sans données</button>`;
}
