// Écran : calendrier.
import * as S from '../store.js';
import { aujourdhui, dateCourte, uid } from '../calc.js';
import { I } from '../icones.js';
import { U, ajouterJours, app, couche, ecartJours, esc, fenetreNom, fermer, flottant, majuscule, toast } from '../ui.js';

export function vueCalendrier(p) {
  flottant.innerHTML = '';
  const pl = S.plan(p);
  const auj = aujourdhui();
  U.calMois ||= auj.slice(0, 7);
  const [an, mo] = U.calMois.split('-').map(Number);
  const premier = `${U.calMois}-01`;
  const decalage = (new Date(`${premier}T12:00:00`).getDay() + 6) % 7; // lundi = 0
  const nbJours = new Date(an, mo, 0).getDate();
  const debutGrille = ajouterJours(premier, -decalage);
  const nbCases = Math.ceil((decalage + nbJours) / 7) * 7;

  // Contenu par jour
  const parJour = {};
  const ajouter = (date, html) => { (parJour[date] ||= []).push(html); };
  for (const s of S.seancesDe(p.id)) ajouter(s.date, `<span class="cal-item fait" style="--c:${s.couleur}">${esc(s.nom)}</span>`);
  for (const a of S.activitesDe(p)) ajouter(a.date, `<span class="cal-item activite">${esc(a.nom)}</span>`);
  for (const sp of p.splits) {
    const date = pl.splits[sp.id];
    if (!date) continue;
    const der = S.derniereDuSplit(p.id, sp.id);
    const j = der ? ecartJours(der.date, date) : null;
    ajouter(date, `<span class="cal-item prevu" style="--c:${sp.couleur}">${esc(sp.nom)}${j != null ? `<em>${j} j</em>` : ''}</span>`);
  }
  for (const l of pl.libres) ajouter(l.date, `<span class="cal-item prevu libre">${esc(l.nom)}</span>`);

  const cases = Array.from({ length: nbCases }, (_, i) => {
    const date = ajouterJours(debutGrille, i);
    const horsMois = date.slice(0, 7) !== U.calMois;
    const cls = [horsMois && 'hors', date === auj && 'auj', date < auj && 'passe', pl.bloques.includes(date) && 'bloque'].filter(Boolean).join(' ');
    return `<button class="cal-jour ${cls}" data-action="cal-jour" data-date="${date}">
      <span class="cal-num">${Number(date.slice(8))}</span>${(parJour[date] || []).join('')}</button>`;
  }).join('');

  const nomMois = new Date(an, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const modeNom = U.calMode === 'libre' ? 'une séance libre' : U.calMode === 'bloquer' ? 'un jour bloqué' : esc(p.splits.find((x) => x.id === U.calMode)?.nom || '');
  const modifie = p.splits.some((sp) => (pl.splits[sp.id] || null) !== (sp.prevu || null));

  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${esc(p.nom)}</small><h1>Calendrier</h1></div>
      </div>
    </header>

    <p class="titre-choix">Placer</p>
    <div class="cal-outils">
      ${p.splits.map((sp) => `<button class="cal-outil ${U.calMode === sp.id ? 'actif' : ''}" data-action="cal-mode" data-mode="${sp.id}" style="--c:${sp.couleur}">
        <i class="${pl.splits[sp.id] ? 'place' : ''}"></i>${esc(sp.nom)}</button>`).join('')}
      <button class="cal-outil autre ${U.calMode === 'libre' ? 'actif' : ''}" data-action="cal-mode" data-mode="libre"><i class="pointille"></i>Séance libre</button>
      <button class="cal-outil autre ${U.calMode === 'bloquer' ? 'actif' : ''}" data-action="cal-mode" data-mode="bloquer"><i class="hachure"></i>Bloquer un jour</button>
    </div>
    <p class="aide cal-aide">${U.calMode ? `Touche un jour pour placer ${modeNom}. Retouche-le pour l'enlever.` : 'Choisis ce que tu veux placer, puis touche un jour. Carré plein : split déjà placé.'}</p>

    <div class="cal">
      <div class="cal-tete">
        <button class="btn-icone" data-action="cal-mois" data-pas="-1" aria-label="Mois précédent">${I.retour}</button>
        <strong>${nomMois}</strong>
        <button class="btn-icone" data-action="cal-mois" data-pas="1" aria-label="Mois suivant">${I.droite}</button>
      </div>
      <div class="cal-semaine">${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((j) => `<span>${j}</span>`).join('')}</div>
      <div class="cal-grille">${cases}</div>
    </div>

    <button class="btn btn-principal btn-large" data-action="cal-appliquer" data-id="${p.id}">Appliquer les dates aux splits à venir</button>
    <p class="aide centre">${modifie ? 'Des changements ne sont pas encore appliqués. ' : ''}Un split sans date placée perd sa date prévue. Les dates restent indicatives : tu ouvres le split que tu veux, quand tu veux.</p>`;
}

export function calToucherJour(p, date) {
  const pl = S.plan(p);
  const auj = aujourdhui();
  if (!U.calMode) {
    const libre = pl.libres.find((l) => l.date === date);
    if (libre) return fenetreLibre(p, libre);
    return toast('Choisis d\'abord quoi placer');
  }
  if (date < auj) return toast('On ne planifie que les jours à venir');
  if (U.calMode === 'bloquer') {
    if (pl.bloques.includes(date)) pl.bloques = pl.bloques.filter((d) => d !== date);
    else {
      pl.bloques = [...pl.bloques, date];
      // Un jour bloqué libère ce qui y était placé.
      const retires = p.splits.filter((sp) => pl.splits[sp.id] === date);
      retires.forEach((sp) => { delete pl.splits[sp.id]; });
      const libres = pl.libres.filter((l) => l.date === date);
      pl.libres = pl.libres.filter((l) => l.date !== date);
      const noms = [...retires.map((sp) => sp.nom), ...libres.map((l) => l.nom)];
      if (noms.length) toast(`Retiré : ${noms.join(', ')}`);
    }
  } else if (U.calMode === 'libre') {
    const deja = pl.libres.find((l) => l.date === date);
    if (deja) pl.libres = pl.libres.filter((l) => l !== deja);
    else pl.libres.push({ id: uid('l'), date, nom: 'Séance libre' });
  } else {
    if (pl.bloques.includes(date)) return toast('Ce jour est bloqué');
    pl.splits[U.calMode] = pl.splits[U.calMode] === date ? null : date;
    if (!pl.splits[U.calMode]) delete pl.splits[U.calMode];
  }
  S.enregistrer();
  vueCalendrier(p);
}

function fenetreLibre(p, libre) {
  fenetreNom('Séance libre', libre.nom, `Prévue le ${dateCourte(libre.date)}. Donne-lui son vrai nom (Rando, Vélo…).`, (n) => {
    libre.nom = majuscule(n); S.enregistrer(); fermer(); vueCalendrier(p);
  });
  const f = couche.querySelector('form');
  f.insertAdjacentHTML('beforeend', '<div class="actions-sec"><button type="button" class="lien danger" data-f="retirer">Retirer du calendrier</button></div>');
  f.querySelector('[data-f="retirer"]').onclick = () => {
    const pl = S.plan(p);
    pl.libres = pl.libres.filter((l) => l !== libre);
    S.enregistrer(); fermer(); vueCalendrier(p);
  };
}
