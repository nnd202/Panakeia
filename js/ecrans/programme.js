// Écran : programme.
import * as S from '../store.js';
import { bilan, dateCourte, duree, dureeSeance, kg, seriesExo } from '../calc.js';
import { rappelsBlessures } from '../ecrans/blessures.js';
import { blocVolume } from '../ecrans/muscles.js';
import { gererVeille } from '../ecrans/seance.js';
import { I } from '../icones.js';
import { U, actions, aller, app, dureeHeures, esc, flottant, joursDepuis } from '../ui.js';

function ligneChronologie({ type, item }) {
  if (type === 'seance') {
    const b = bilan(item);
    return `<li><button class="ligne-histo" data-action="recap" data-id="${item.id}" style="--c:${item.couleur}">
      <span class="histo-texte"><strong>${esc(item.nom)}</strong><small>${dateCourte(item.date)}${b.dureeSec >= 60 ? ` · ${dureeSeance(b.dureeSec)}` : ''}${item.ressenti ? ` · ressenti ${item.ressenti}/10` : ''}</small></span>
      <span class="histo-tonnage">${kg(Math.round(b.tonnage))} kg</span>
    </button></li>`;
  }
  const a = item;
  const infos = [a.distance && `${kg(a.distance)} km`, a.deplus && `${kg(a.deplus)} m D+`, S.allure(a) && `${S.texteAllure(S.allure(a))}/km`, a.pas && `${a.pas.toLocaleString('fr-FR')} pas`].filter(Boolean).join(' · ');
  return `<li><button class="ligne-histo activite" data-action="activite" data-id="${a.id}">
    <span class="histo-texte"><strong>${esc(a.nom)}</strong><small>${dateCourte(a.date)}${a.heureDebut && a.heureFin ? ` · ${dureeHeures(a.heureDebut, a.heureFin)}` : ''}${a.lieu ? ` · ${esc(a.lieu)}` : ''}${a.ressenti ? ` · ressenti ${a.ressenti}/10` : ''}</small></span>
    <span class="histo-tonnage activite-infos">${infos || 'activité'}</span>
  </button></li>`;
}

/** « 23 séances dont 4 libres » : séances de split et activités libres du programme. */
export function texteNbSeances(p) {
  const n = S.seancesDe(p.id).length, l = S.activitesDe(p).length, t = n + l;
  if (!t) return '';
  return `${t} séance${t > 1 ? 's' : ''}${l ? ` dont ${l} libre${l > 1 ? 's' : ''}` : ''}`;
}

// Écran d'un programme : sa vie au quotidien (séance en cours, splits, chronologie).
export function vuePrincipale(p) {
  gererVeille();
  flottant.innerHTML = '';
  const enCours = S.seanceEnCours();
  const seIci = enCours && enCours.programmeId === p.id;
  const actif = p.statut === 'en-cours';
  const faites = S.seancesDe(p.id);
  const chrono = S.chronologie(p);

  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${STATUTS[p.statut]}</small><h1>${esc(p.nom)}</h1></div>
      </div>
      <div class="bandeau-chiffres">
        <span>${texteNbSeances(p) || '0 séance'}</span>
        <span>${p.debut ? `${p.fin ? `du ${dateCourte(p.debut)} au ${dateCourte(p.fin)}` : `depuis le ${dateCourte(p.debut)}`}` : 'pas encore commencé'}</span>
      </div>
      ${actions([...(p.statut === 'termine' ? [] : [['configurer', 'reglages', 'Configurer', `data-id="${p.id}"`]]), ['calendrier', 'calendrier', 'Calendrier', `data-id="${p.id}"`], ['stats', 'stats', 'Stats', `data-id="${p.id}"`]])}
    </header>

    ${p.statut !== 'termine' ? rappelsBlessures() : ''}
    ${p.statut === 'preparation' ? `
      <p class="aide centre">Ce programme est en préparation : construis ses splits, puis démarre-le le jour J.</p>
      <button class="btn btn-principal btn-large" data-action="basculer" data-id="${p.id}">${I.play} Démarrer ce programme</button>` : ''}

    ${seIci ? `
      <h3 class="titre-section">Séance en cours</h3>
      <button class="split encours" data-action="reprendre" style="--c:${enCours.couleur}">
        <span class="split-texte"><strong>${esc(enCours.nom)}</strong><small>${enCours.debut ? `${bilan(enCours).faites}/${bilan(enCours).series} séries · ${kg(Math.round(bilan(enCours).tonnage))} kg` : 'Ouverte, pas commencée'}</small></span>
        <span class="encours-temps" ${enCours.passee ? '' : 'data-temps-seance'}>${enCours.passee ? dateCourte(enCours.date) : enCours.debut ? duree(bilan(enCours).dureeSec) : 'Reprendre'}</span>
      </button>` : ''}

    ${p.statut !== 'termine' ? `
      <h3 class="titre-section">Splits</h3>
      ${p.splits.length ? '' : `<p class="vide">Ce programme n'a pas encore de split.</p><button class="btn btn-large" data-action="configurer" data-id="${p.id}">Configurer le programme</button>`}
      <ul class="pool" data-liste="splits" data-programme="${p.id}">
        ${p.splits.map((sp) => {
          const der = S.derniereDuSplit(p.id, sp.id);
          const j = der ? joursDepuis(der.date) : null;
          return `
          <li class="split" data-id="${sp.id}" style="--c:${sp.couleur}">
            <span class="poignee" data-glisser aria-label="Déplacer">${I.poignee}</span>
            <span class="split-texte">
              <strong>${esc(sp.nom)}</strong>
              <small>${der ? `${dateCourte(der.date)} · ${j === 0 ? "aujourd'hui" : `il y a ${j} j`}` : 'Pas encore fait'}${(() => { const n = sp.blocs.flatMap((b) => b.exos).reduce((t, e) => t + seriesExo(e), 0); return n ? ` · ${n} séries` : ''; })()}</small>
              ${sp.prevu ? `<small class="prevu-split">${I.calendrier}prévu ${dateCourte(sp.prevu)}${(() => { const e = -joursDepuis(sp.prevu); return e === 0 ? ", aujourd'hui" : e === 1 ? ', demain' : e > 1 ? `, dans ${e} j` : `, il y a ${-e} j`; })()}</small>` : ''}
            </span>
            ${actif ? `<button class="btn btn-petit" data-action="ouvrir" data-split="${sp.id}">Ouvrir</button>` : ''}
          </li>`;
        }).join('')}
      </ul>` : ''}

    ${p.statut === 'termine' && p.splits.length ? `
      <h3 class="titre-section">Splits</h3>
      <ul class="pool">${p.splits.map((sp) => {
        const exos = sp.blocs.flatMap((b) => b.exos), n = exos.reduce((t, e) => t + seriesExo(e), 0);
        return `<li><button class="split split-lecture" data-action="lire-split" data-programme="${p.id}" data-split="${sp.id}" style="--c:${sp.couleur}">
          <span class="split-texte"><strong>${esc(sp.nom)}</strong><small>${exos.length ? `${exos.length} exercice${exos.length > 1 ? 's' : ''}${n ? ` · ${n} séries` : ''}` : 'Vide'}</small></span><span class="chevron-droit">${I.droite}</span></button></li>`;
      }).join('')}</ul>` : ''}

    ${p.splits.some((sp) => sp.blocs.length) ? `<details class="tour-splits"><summary>Séries par muscle <small>un tour de tes ${p.splits.length} splits</small><span class="chevron-droit">${I.bas}</span></summary>
      ${blocVolume(p.splits.flatMap((sp) => sp.blocs.flatMap((b) => b.exos)))}</details>` : ''}
    ${p.debut ? `
      <div class="titre-ligne"><h3 class="titre-section">Séances et activités</h3>
        ${actif ? `<button class="lien petit" data-action="activite">${I.plus} Activité libre</button>` : ''}</div>
      ${chrono.length ? `<ul class="historique">${chrono.slice().reverse().map(ligneChronologie).join('')}</ul>`
        : '<p class="vide">Tes séances terminées et tes activités libres (rando, vélo…) apparaîtront ici, par date.</p>'}` : ''}
    ${p.statut === 'termine' ? `<div class="pied"><button class="lien discret" data-action="configurer" data-id="${p.id}">Modifier ce programme terminé</button></div>` : ''}`;

  if (U.recapAOuvrir) {
    const id = U.recapAOuvrir;
    U.recapAOuvrir = null;
    setTimeout(() => aller(`#/recap/${id}`), 0);
  }
}

// --- Configuration : programmes ---------------------------------------------------

export const STATUTS = { 'en-cours': 'En cours', preparation: 'En préparation', termine: 'Terminé' };
