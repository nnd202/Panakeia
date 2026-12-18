// Écran : programmes.
import * as S from '../store.js';
import * as X from '../export.js';
import { aujourdhui, dateCourte, kg } from '../calc.js';
import { COULEURS_SPLITS } from '../couleurs.js';
import { corpsPendant } from '../ecrans/corps.js';
import { STATUTS, texteNbSeances } from '../ecrans/programme.js';
import { I } from '../icones.js';
import { U, aller, app, couche, esc, fermer, flottant, ouvrirFenetre, partagerFichier, toast } from '../ui.js';

export function vueProgrammes() {
  flottant.innerHTML = '';
  const tous = S.get().programmes;
  const groupe = (statut) => tous.filter((p) => p.statut === statut);
  const carte = (p) => {
    const b = S.bilanProgramme(p);
    const dates = p.debut ? `${dateCourte(p.debut)}${p.fin ? ` → ${dateCourte(p.fin)}` : ''}` : 'Pas encore commencé';
    return `<li><button class="split ligne-prog" data-action="programme" data-id="${p.id}" data-depuis="gestion" style="--c:var(--b)">
      <span class="split-texte"><strong>${esc(p.nom)}</strong><small>${dates} · ${p.splits.length} split${p.splits.length > 1 ? 's' : ''}${texteNbSeances(p) ? ` · ${texteNbSeances(p)}` : ''}</small></span>
      <span class="chevron-droit">${I.droite}</span>
    </button></li>`;
  };
  const section = (statut) => (groupe(statut).length ? `<h3 class="titre-section">${STATUTS[statut]}</h3><ul class="pool">${groupe(statut).map(carte).join('')}</ul>` : '');
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Configuration</small><h1>Gérer les programmes</h1></div>
      </div>
    </header>
    ${section('en-cours')}${section('preparation')}${section('termine')}
    <button class="ajout" data-action="nouveau-programme">${I.plus} Nouveau programme</button>
    <h3 class="titre-section">Muscles</h3>
    <ul class="pool"><li><button class="split ligne-prog" data-action="gerer-muscles" style="--c:var(--b)">
      <span class="split-texte"><strong>Liste des muscles</strong><small>${S.muscles().length} muscles · ajouter, renommer, réordonner, supprimer</small></span>
      <span class="chevron-droit">${I.droite}</span>
    </button></li></ul>
    <h3 class="titre-section">Mes salles</h3>
    <ul class="pool">${S.salles().map((x) => { const n = S.seancesSalle(x.cle); const act = S.salleActive()?.id === x.id; return `<li><button class="split ligne-prog ${act ? '' : 'salle-close'}" data-action="voir-salle" data-id="${x.id}" style="--c:var(--b)">
      <span class="split-texte"><strong>${esc(x.nom)}${act ? ' <small class="badge-active">active</small>' : ''}</strong><small>${n ? `${n} séance${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''}` : 'pas encore de séance notée'}${act ? '' : ' · close'}</small></span>
      <span class="chevron-droit">${I.droite}</span>
    </button></li>`; }).join('')}</ul>
    <button class="ajout" data-action="nouvelle-salle">${I.plus} Ajouter une salle</button>`;
  window.scrollTo(0, 0);
}

export function vueProgramme(p) {
  flottant.innerHTML = '';
  const b = S.bilanProgramme(p);
  void b;
  const actuel = S.programmeEnCours();
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <button class="bandeau-titre titre-modifiable" data-action="renommer-programme" data-id="${p.id}"><small>Configuration · ${STATUTS[p.statut].toLowerCase()}</small><h1>${esc(p.nom)} <span class="crayon">${I.crayon}</span></h1></button>
      </div>
      <div class="bandeau-chiffres">
        <span>${p.debut ? `${dateCourte(p.debut)}${p.fin ? ` → ${dateCourte(p.fin)}` : ''}` : 'Pas encore commencé'}</span>
        ${p.debut ? `<span><b>${b.seances}</b> séance${b.seances > 1 ? 's' : ''} en <b>${b.jours}</b> j</span>` : ''}
      </div>
      ${p.statut === 'preparation' ? `<button class="btn-demarrer" data-action="basculer" data-id="${p.id}">${I.play} Démarrer ce programme</button>` : ''}
    </header>

    <div class="titre-ligne"><h3 class="titre-section">Splits</h3>
      ${p.splits.length ? `<span class="liens-export"><button class="lien petit" data-action="export-structure" data-id="${p.id}">${I.partage} Structure</button><button class="lien petit" data-action="pdf-structure" data-id="${p.id}">${I.pdf} Structure PDF</button></span>` : ''}</div>
    ${p.splits.length ? `<ul class="pool" data-liste="splits" data-programme="${p.id}">
      ${p.splits.map((sp) => `
        <li class="split" data-id="${sp.id}" style="--c:${sp.couleur}">
          <span class="poignee" data-glisser aria-label="Déplacer">${I.poignee}</span>
          <button class="split-texte" data-action="split" data-programme="${p.id}" data-split="${sp.id}">
            <strong>${esc(sp.nom)}</strong>
            <small>${(() => { const n = sp.blocs.reduce((a, bl) => a + bl.exos.length, 0); return n ? `${n} exercice${n > 1 ? 's' : ''}` : 'Vide : à remplir'; })()}</small>
          </button>
          <span class="chevron-droit">${I.droite}</span>
        </li>`).join('')}
    </ul>` : '<p class="vide">Ajoute les splits de ce programme : Legs, Push, Pull…</p>'}
    <button class="ajout" data-action="nouveau-split" data-programme="${p.id}">${I.plus} Ajouter un split</button>

    <div class="pied">
      ${p.statut === 'termine' && !actuel ? `<button class="lien" data-action="rouvrir" data-id="${p.id}">Rouvrir ce programme</button><br>` : ''}
      <button class="lien danger" data-action="supprimer-programme" data-id="${p.id}">Supprimer ce programme</button>
    </div>`;
  window.scrollTo(0, 0);
}

export function blocBilan(b) {
  if (!b.seances) return '<p class="vide">Aucune séance terminée pour l\'instant.</p>';
  const f = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `
    <div class="tuiles">
      <div class="tuile"><small>Séances</small><strong>${b.seances + b.activites} <em>${b.activites ? `dont ${b.activites} libre${b.activites > 1 ? 's' : ''} · ` : ''}en ${b.jours} j</em></strong></div>
      <div class="tuile"><small>Rythme</small><strong>${f(b.parSemaine)} <em>par semaine</em></strong></div>
      <div class="tuile"><small>Tonnage moyen</small><strong>${kg(Math.round(b.moyenne))} kg <em>/ séance</em></strong></div>
      <div class="tuile"><small>Ressenti moyen</small><strong>${b.ressenti ? `${f(b.ressenti)}/10` : '–'}</strong></div>
    </div>
    <div class="progressions">
      <p class="titre-choix">Progression du tonnage par split</p>
      ${b.parSplit.map((x) => `
        <div class="progression-split" style="--c:${x.split.couleur}">
          <span class="nom">${esc(x.split.nom)}</span>
          ${x.nb ? `<span class="valeurs">${kg(Math.round(x.debut))} → ${kg(Math.round(x.fin))} kg</span>
            <span class="evolution ${x.evolution > 0 ? 'hausse' : x.evolution < 0 ? 'baisse' : ''}">${x.nb > 1 && x.evolution != null ? `${x.evolution > 0 ? '+' : ''}${Math.round(x.evolution * 100)} %` : '–'}</span>` : '<span class="valeurs">pas encore fait</span>'}
        </div>`).join('')}
      <p class="anecdote">Total soulevé : ${kg(Math.round(b.tonnage / 100) / 10)} t</p>
    </div>`;
}

export function choixCouleurSplit(actuelle) {
  return `<p class="titre-choix">Couleur</p>
    <div class="choix couleurs-split" data-groupe>
      <input type="hidden" name="couleur" value="${actuelle}">
      ${COULEURS_SPLITS.map((c) => `<button type="button" class="pastille-couleur ${c === actuelle ? 'choisi' : ''}" data-choix="${c}" style="--c:${c}" aria-label="Couleur"></button>`).join('')}
    </div>`;
}

export function fenetreBascule(p) {
  if (S.seanceEnCours()) return toast("Termine d'abord la séance en cours");
  const ancien = S.programmeEnCours();
  const date = aujourdhui();
  const bil = ancien ? S.bilanProgramme(ancien, date) : null;
  ouvrirFenetre(`
    <form>
      <h2>Démarrer ${esc(p.nom)}</h2>
      <label class="champ"><span>Date de début</span><input type="date" name="date" value="${date}" required></label>
      ${ancien ? `
        <p class="aide">${esc(ancien.nom)} sera clôturé à cette date :</p>
        <div class="tuiles">
          <div class="tuile"><small>Séances</small><strong>${bil.seances}</strong></div>
          <div class="tuile"><small>Durée</small><strong data-jours>${bil.jours} j</strong></div>
        </div>
        <button type="button" class="btn btn-large" data-f="export">${I.partage} Exporter les données de ${esc(ancien.nom)}</button>` : ''}
      ${p.splits.length ? '' : '<p class="aide">Ce programme n\'a pas encore de split.</p>'}
      <button class="btn btn-principal btn-large">Démarrer le programme</button>
    </form>`, (fd) => {
    S.basculer(p, fd.get('date'));
    fermer();
    toast(`${p.nom} démarré`);
    aller(`#/p/${p.id}`);
  });
  const champ = couche.querySelector('[name=date]');
  const ex = couche.querySelector('[data-f="export"]');
  if (ex) ex.onclick = () => {
    const fin = { ...ancien, fin: champ.value };
    partagerFichier(X.nomDonnees(ancien), X.texteDonnees(fin, S.seancesDe(ancien.id), S.bilanProgramme(ancien, champ.value), S.activitesDe(fin), corpsPendant(fin)));
  };
  if (ancien) champ.addEventListener('change', () => {
    couche.querySelector('[data-jours]').textContent = `${S.bilanProgramme(ancien, champ.value).jours} j`;
  });
}
