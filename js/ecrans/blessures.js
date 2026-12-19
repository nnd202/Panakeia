// Écran : blessures.
import * as S from '../store.js';
import * as G from '../graph.js';
import { aujourdhui, bilan, dateCourte, kg, uid } from '../calc.js';
import { enteteSante } from '../ecrans/corps.js';
import * as Z from '../zones.js';
import { blocDescription } from '../ecrans/zones.js';
import { I } from '../icones.js';
import { route } from '../navigation.js';
import { actions, ajouterJours, aller, app, confirmerDeux, couche, ecartJours, esc, fermer, flottant, joursDepuis, maintenantHM, majuscule, ouvrirFenetre, toast } from '../ui.js';

// --- Blessures

const dernierPoint = (b) => b.points[b.points.length - 1];
/** « dim 06/12 · 00:10 » (sans heure pour les anciens points). */
const quandPoint = (x) => `${dateCourte(x.date)}${x.heure ? ` · ${x.heure}` : ''}`;
const dureeSuivi = (b) => ecartJours(b.debut, b.fin || aujourdhui()) + 1;
/** Valeurs de la petite courbe : un 0 avant chaque reprise datée (le repos reste plat, la montée franche). */
function valeursMini(b) {
  const sures = new Set((b.periodes || []).filter((x) => x.sure && x.reprise).map((x) => x.reprise));
  return b.points.flatMap((x) => (sures.has(x.id) ? [0, x.intensite] : [x.intensite]));
}
const libellePoint = (x) => (x.type === 'fermeture' ? "Je n'ai plus mal" : x.type === 'reprise' ? 'Reprise de la douleur' : '');

export function rappelsBlessures() {
  const l = S.blessuresActives();
  if (!l.length) return '';
  return `<div class="rappels-blessures">${l.map((b) => {
    const der = dernierPoint(b);
    const j = der ? joursDepuis(der.date) : null;
    return `<button class="rappel-blessure" data-action="blessure" data-id="${b.id}">${I.pansement}
      <span><strong>${esc(b.nom)}</strong>${der ? ` · ${der.intensite}/10` : ''}</span>
      <small>${j == null ? '' : j === 0 ? "noté aujourd'hui" : `noté il y a ${j} j`}</small></button>`;
  }).join('')}</div>`;
}

export function vueBlessures() {
  flottant.innerHTML = '';
  const tout = S.blessures();
  const actives = tout.filter((b) => !b.fin);
  const finies = tout.filter((b) => b.fin).sort((a, b) => b.fin.localeCompare(a.fin));
  const carte = (b) => {
    const der = dernierPoint(b);
    const premier = b.points[0];
    return `<div class="carte-blessure">
      <button class="cb-tete" data-action="blessure" data-id="${b.id}">
        <span class="cb-texte"><strong>${esc(b.nom)}</strong>
          <small>depuis ${dureeSuivi(b)} j${premier && der && b.points.length > 1 ? ` · ${premier.intensite} → ${der.intensite}` : der ? ` · ${der.intensite}/10` : ''}</small>
          ${der?.note ? `<small class="exo-note">${esc(der.note)}</small>` : ''}</span>
        ${b.points.length > 1 ? G.mini(valeursMini(b)) : ''}
        <span class="cb-val">${der ? `<b>${der.intensite}</b><small>/10</small>` : ''}</span>
      </button>
      <button class="cb-point" data-action="point-blessure" data-id="${b.id}">${I.plus} Nouveau point</button>
    </div>`;
  };
  app.innerHTML = `
    ${enteteSante('blessures', [['nouveau-suivi', 'plus', 'Nouveau suivi']])}
    ${Z.zones().length ? `<h3 class="titre-section">Zones</h3><div class="menu">${Z.zones().map((z) => { const l = Z.suivis(z); return `<button class="ligne-menu" data-action="zone" data-id="${z.id}">${I.liste}<span><strong>${esc(z.nom)}</strong><small>${l.map((b) => esc(b.nom)).join(', ')}</small></span><span class="chevron-droit">${I.droite}</span></button>`; }).join('')}</div>` : ''}
    ${tout.length ? `
      ${actives.length ? `<h3 class="titre-section">En cours</h3>${actives.map(carte).join('')}` : '<p class="vide">Aucune douleur en cours.</p>'}
      ${finies.length ? `<h3 class="titre-section">Terminés</h3><ul class="historique">${finies.map((b) => {
        const pic = Math.max(...b.points.map((x) => x.intensite), 0);
        return `<li><button class="ligne-histo" data-action="blessure" data-id="${b.id}">
          <span class="histo-texte"><strong>${esc(b.nom)}</strong><small>${dateCourte(b.debut)} → ${dateCourte(b.fin)} · ${dureeSuivi(b)} j · pic ${pic}/10${(() => { const r = (b.periodes || []).filter((x) => x.reprise).length; return r ? ` · ${r} récidive${r > 1 ? 's' : ''}` : ''; })()}</small></span>
          ${b.points.length > 1 ? G.mini(valeursMini(b)) : ''}
          <span class="chevron-droit">${I.droite}</span></button></li>`;
      }).join('')}</ul>` : ''}
      ${tout.length > 1 ? `<div class="pied"><button class="lien" data-action="regrouper">Regrouper des suivis dans une zone</button></div>` : ''}`
    : `<p class="vide">Une douleur, une gêne, une blessure ? Crée un suivi, note son intensité de 0 à 10 quand tu veux, et termine-le quand tu n'as plus mal. Tu verras son évolution à côté de tes séances.</p>
       <button class="btn btn-principal btn-large" data-action="nouveau-suivi">${I.plus} Nouveau suivi</button>`}`;
  window.scrollTo(0, 0);
}

function grapheBlessure(b) {
  const fin = b.fin || aujourdhui();
  const d0 = ajouterJours(b.debut, -7);
  const d1 = ecartJours(d0, fin) < 13 ? ajouterJours(d0, 13) : fin;
  const jours = ecartJours(d0, d1) + 1;
  const { seances, libres } = S.activiteEntre(d0, d1);
  // Placé à son heure dans la colonne du jour (milieu de journée pour un point sans heure).
  const dansJour = (x) => { if (!x.heure) return 0; const [h, m] = x.heure.split(':').map(Number); return (h * 60 + m) / 1440 - 0.5; };
  const jDe = (x) => ecartJours(d0, x.date) + dansJour(x);
  const points = b.points.map((x) => ({ j: jDe(x), y: x.intensite, fermeture: x.type === 'fermeture', tip: `${x.intensite}/10 · ${quandPoint(x)}${libellePoint(x) ? `\n${libellePoint(x)}` : ''}${x.note ? `\n${x.note}` : ''}` }));
  const traces = S.morceauxBlessure(b, d1).map((m) => ({ style: m.style, pts: m.pts.map((x) => ({ j: Math.min(jours - 0.5, jDe(x) - (x.avant ? 0.0001 : 0)), y: x.intensite })) }));
  const marques = [
    ...seances.map((x) => ({ j: ecartJours(d0, x.date), couleur: x.couleur, tip: `${x.nom} · ${x.programmeNom}\n${dateCourte(x.date)} · ${kg(Math.round(bilan(x).tonnage))} kg` })),
    ...libres.map((x) => ({ j: ecartJours(d0, x.date), libre: true, tip: `${x.nom}\n${dateCourte(x.date)} · activité libre` })),
  ];
  const etiquettes = [{ j: 0, texte: dateCourte(d0) }, ...(ecartJours(d0, b.debut) / jours > 0.25 && ecartJours(b.debut, d1) / jours > 0.25 ? [{ j: ecartJours(d0, b.debut), texte: 'début' }] : []), { j: jours - 1, texte: b.fin ? dateCourte(d1) : "aujourd'hui" }];
  const legende = new Map();
  const plusieurs = new Set(seances.map((x) => x.programmeId)).size > 1;
  seances.forEach((x) => legende.set(`${x.programmeId}|${x.splitId}`, { couleur: x.couleur, nom: plusieurs ? `${x.programmeNom} · ${x.nom}` : x.nom }));
  return `${G.suiviBlessure({ jours, points, traces, ronds: S.get().reglages.pointsBlessure !== false, seances: marques, periode: [ecartJours(d0, b.debut), ecartJours(d0, fin)], etiquettes })}
    ${legende.size || libres.length ? `<p class="legende-splits">${[...legende.values()].map((x) => `<span><i style="--c:${x.couleur}"></i>${esc(x.nom)}</span>`).join('')}${libres.length ? '<span><i class="libre"></i>Activité libre</span>' : ''}</p>` : '<p class="aide">Aucune séance sur cette période.</p>'}`;
}

export function vueBlessure(b) {
  flottant.innerHTML = '';
  const pic = Math.max(...b.points.map((x) => x.intensite), 0);
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <button class="bandeau-titre titre-modifiable" data-action="modifier-blessure" data-id="${b.id}">
          <small>${b.fin ? `Terminé · ${dureeSuivi(b)} j` : `En cours depuis ${dureeSuivi(b)} j`}${b.points.length ? ` · pic ${pic}/10` : ''}</small>
          <h1>${esc(b.nom)} <span class="crayon">${I.crayon}</span></h1></button>
      </div>
      ${actions([...(b.fin ? [['rouvrir-blessure', 'pansement', 'Rouvrir', `data-id="${b.id}"`]]
        : [['point-blessure', 'plus', 'Nouveau point', `data-id="${b.id}"`], ['terminer-blessure', 'check', "Je n'ai plus mal", `data-id="${b.id}"`]]), ['pdf-blessure', 'pdf', 'PDF', `data-id="${b.id}"`]])}
    </header>
    ${b.note ? `<p class="note-seance">${esc(b.note)}</p>` : ''}
    <div class="carte-graphe">
      <p class="graphe-titre graphe-titre-bascule"><span>Intensité et séances <small>${dateCourte(b.debut)} → ${b.fin ? dateCourte(b.fin) : "aujourd'hui"}</small></span>
        <button class="bascule-mini ${S.get().reglages.pointsBlessure !== false ? 'actif' : ''}" data-action="bascule-points-blessure" data-id="${b.id}" aria-pressed="${S.get().reglages.pointsBlessure !== false}"><i></i>Points</button></p>
      ${grapheBlessure(b)}
      ${(b.periodes || []).length ? '<p class="aide">Trait clair : au repos (0) entre « Je n\'ai plus mal » et la reprise ; pointillés : moment de la reprise inconnu.</p>' : ''}
    </div>
    ${blocDescription(b)}
    <h3 class="titre-section">Points</h3>
    <ul class="historique">${b.points.slice().reverse().map((x) => `<li><button class="ligne-histo" data-action="editer-point" data-id="${b.id}" data-point="${x.id}">
      <span class="intensite" style="--i:${x.intensite}"><b>${x.intensite}</b></span>
      <span class="histo-texte"><strong>${quandPoint(x)}${libellePoint(x) ? ` · ${libellePoint(x)}` : ''}</strong><small>${x.note ? esc(x.note) : 'sans note'}</small></span>
      <span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>
    <div class="pied"><button class="lien" data-action="repos-passe" data-id="${b.id}">Ajouter une période au repos passée</button><br>
      <button class="lien danger" data-action="supprimer-blessure" data-id="${b.id}">Supprimer ce suivi</button></div>`;
  window.scrollTo(0, 0);
}

/** Rouvrir : la douleur est revenue quand, et à combien. */
export function fenetreReprise(b) {
  const hier = ajouterJours(aujourdhui(), -1);
  const fermeture = b.points.filter((x) => x.type === 'fermeture').pop();
  ouvrirFenetre(`
    <form class="form-reprise">
      <h2>${esc(b.nom)} : reprise</h2>
      <p class="titre-choix">La douleur est revenue quand ?</p>
      <div class="choix" data-groupe><input type="hidden" name="quand" value="maintenant">
        ${[['maintenant', 'Maintenant'], ['aujourdhui', "Aujourd'hui"], ['hier', 'Hier'], ['autre', 'Autre date'], ['inconnu', 'Je ne sais pas trop']].map(([k, t]) => `<button type="button" class="puce ${k === 'maintenant' ? 'choisi' : ''}" data-choix="${k}">${t}</button>`).join('')}
      </div>
      <div class="deux-champs" data-f="dateheure" hidden>
        <label class="champ" data-f="date"><span>Date</span><input type="date" name="date" value="${aujourdhui()}" min="${fermeture?.date || b.debut}" max="${aujourdhui()}"></label>
        <label class="champ"><span>Heure <small>à peu près</small></span><input type="time" name="heure" value="${maintenantHM()}"></label>
      </div>
      <p class="titre-choix">À combien c'était à ce moment-là ?</p>
      ${pucesIntensite(null)}
      <p class="aide">Jusqu'à ce moment, la courbe reste à 0 (tu n'avais plus mal), puis elle monte d'un coup. Si tu ne sais pas quand c'est revenu, le point est mis maintenant et la liaison est en pointillés.</p>
      <button class="btn btn-principal btn-large">Rouvrir le suivi</button>
    </form>`, (fd) => {
    const i = fd.get('intensite');
    if (i === '' || i == null) return toast("Choisis l'intensité, de 0 à 10");
    if (+i === 0) return toast('Une reprise est au-dessus de 0');
    const quand = fd.get('quand');
    let date = aujourdhui(), heure = maintenantHM();
    if (quand === 'hier') { date = hier; heure = fd.get('heure') || '12:00'; }
    else if (quand === 'aujourdhui') heure = fd.get('heure') || heure;
    else if (quand === 'autre') { date = fd.get('date') || date; heure = fd.get('heure') || '12:00'; }
    const t = `${date} ${heure}`;
    if (fermeture && t < `${fermeture.date} ${fermeture.heure || '12:00'}`) return toast('La reprise doit être après « Je n\'ai plus mal »');
    S.rouvrirBlessure(b, { date, heure, intensite: +i, sure: quand !== 'inconnu' });
    fermer(); toast('Suivi rouvert'); vueBlessure(b);
  });
  const f = couche.querySelector('.form-reprise');
  const maj = () => {
    const q = f.querySelector('[name="quand"]').value;
    f.querySelector('[data-f="dateheure"]').hidden = !['aujourdhui', 'hier', 'autre'].includes(q);
    f.querySelector('[data-f="date"]').hidden = q !== 'autre';
  };
  f.addEventListener('click', () => setTimeout(maj));
}

/** Période au repos passée : fermeture et reprise datées, pour un suivi rouvert avant cette version. */
export function fenetreReposPasse(b) {
  ouvrirFenetre(`
    <form>
      <h2>Période au repos passée</h2>
      <p class="aide">Pour un suivi fermé puis rouvert dont la fermeture n'a pas été gardée : la courbe restera à 0 entre les deux.</p>
      <p class="titre-choix">Plus mal depuis le</p>
      <div class="deux-champs"><label class="champ"><span>Date</span><input type="date" name="d1" max="${aujourdhui()}" required></label>
        <label class="champ"><span>Heure</span><input type="time" name="h1" value="20:00"></label></div>
      <p class="titre-choix">Revenue le</p>
      <div class="deux-champs"><label class="champ"><span>Date</span><input type="date" name="d2" max="${aujourdhui()}" required></label>
        <label class="champ"><span>Heure</span><input type="time" name="h2" value="12:00"></label></div>
      <label class="interrupteur"><input type="checkbox" name="incertain"><span></span>Date de reprise approximative (pointillés)</label>
      <p class="titre-choix">À combien quand c'est revenu ?</p>
      ${pucesIntensite(null)}
      <p class="aide">Tu pourras ensuite effacer les points à 0 posés à la main pour imiter le repos.</p>
      <button class="btn btn-principal btn-large">Ajouter</button>
    </form>`, (fd) => {
    const i = fd.get('intensite');
    const d1 = fd.get('d1'), d2 = fd.get('d2'), h1 = fd.get('h1') || '12:00', h2 = fd.get('h2') || '12:00';
    if (!d1 || !d2) return toast('Indique les deux dates');
    if (`${d2} ${h2}` <= `${d1} ${h1}`) return toast('La reprise doit être après la fermeture');
    if (i === '' || i == null || +i === 0) return toast("Choisis l'intensité de la reprise (au moins 1)");
    S.ajouterRepos(b, { fin: { date: d1, heure: h1 }, reprise: { date: d2, heure: h2 }, intensite: +i, sure: !fd.get('incertain') });
    fermer(); toast('Période au repos ajoutée'); vueBlessure(b);
  });
}

const pucesIntensite = (v) => `<div class="choix intensites" data-groupe>
    <input type="hidden" name="intensite" value="${v ?? ''}">
    ${Array.from({ length: 11 }, (_, i) => `<button type="button" class="puce ${v === i ? 'choisi' : ''}" data-choix="${i}">${i}</button>`).join('')}
  </div>
  <p class="aide intensite-aide"><span>0 aucune douleur</span><span>10 insupportable</span></p>`;

export function fenetreBlessure(b, jour = aujourdhui()) {
  const nouveau = !b;
  ouvrirFenetre(`
    <form>
      <h2>${nouveau ? 'Nouveau suivi' : 'Modifier le suivi'}</h2>
      <label class="champ"><span>Quoi ?</span><input name="nom" autocomplete="off" autocapitalize="sentences" value="${esc(b?.nom || '')}" placeholder="Épaule droite, genou gauche, lombaires…" required></label>
      ${nouveau ? `<p class="titre-choix">Intensité${jour === aujourdhui() ? " aujourd'hui" : ` le ${dateCourte(jour)}`}</p>${pucesIntensite(null)}
        <label class="champ"><span>Depuis le</span><input type="date" name="date" value="${jour}" max="${aujourdhui()}"></label>
        ${Z.zones().length ? `<p class="titre-choix">Dans une zone déjà suivie ? <small>facultatif</small></p><div class="choix" data-groupe><input type="hidden" name="zone" value="">${Z.zones().map((z) => `<button type="button" class="puce" data-choix="${z.id}" data-efface>${esc(z.nom)}</button>`).join('')}</div>` : ''}` : ''}
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" placeholder="Quand ça tire, ce qui soulage, ce qu'a dit le kiné…">${esc(b?.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">${nouveau ? 'Commencer le suivi' : 'Enregistrer'}</button>
    </form>`, (fd) => {
    const nom = majuscule(fd.get('nom'));
    if (!nom) return toast('Donne un nom au suivi');
    if (!nouveau) { b.nom = nom; b.note = String(fd.get('note') || '').trim(); S.enregistrer(); fermer(); return vueBlessure(b); }
    const i = fd.get('intensite');
    if (i === '' || i == null) return toast("Choisis l'intensité, de 0 à 10");
    const date = fd.get('date') || aujourdhui();
    const nb = { id: uid('bl'), nom, debut: date, fin: null, note: String(fd.get('note') || '').trim(), points: [{ id: uid('pt'), date, ...(date === aujourdhui() ? { heure: maintenantHM() } : {}), intensite: +i, note: '' }] };
    if (fd.get('zone')) nb.zone = fd.get('zone');
    S.ajouterBlessure(nb);
    fermer(); aller(`#/blessure/${nb.id}`);
  });
}

export function fenetrePointBlessure(b, point, jour = aujourdhui()) {
  const nouveau = !point;
  const v = point || { date: jour, heure: jour === aujourdhui() ? maintenantHM() : '', intensite: dernierPoint(b)?.intensite ?? null, note: '' };
  ouvrirFenetre(`
    <form>
      <h2>${esc(b.nom)}</h2>
      <p class="titre-choix">Intensité</p>
      ${pucesIntensite(v.intensite)}
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences" placeholder="Mieux après l'échauffement, tire en fin de séance…">${esc(v.note || '')}</textarea></label>
      <div class="deux-champs">
        <label class="champ"><span>Date</span><input type="date" name="date" value="${v.date}" max="${aujourdhui()}"></label>
        <label class="champ"><span>Heure</span><input type="time" name="heure" value="${v.heure || ''}"></label>
      </div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouveau ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer ce point</button></div>'}
    </form>`, (fd) => {
    const i = fd.get('intensite');
    if (i === '' || i == null) return toast("Choisis l'intensité, de 0 à 10");
    const heure = fd.get('heure') || '';
    S.pointBlessure(b, { id: point?.id || uid('pt'), date: fd.get('date') || aujourdhui(), ...(heure ? { heure } : {}), intensite: +i, note: String(fd.get('note') || '').trim(), ...(point?.type ? { type: point.type } : {}) });
    fermer(); toast('Point noté');
    if (location.hash === `#/blessure/${b.id}`) vueBlessure(b); else route();
  });
  const sp = couche.querySelector('[data-f="supprimer"]');
  if (sp) sp.onclick = () => {
    if (!confirmerDeux(sp)) return;
    if (b.points.length <= 1) return toast('Un suivi garde au moins un point : supprime plutôt le suivi');
    S.retirerPointBlessure(b, point.id); fermer(); vueBlessure(b);
  };
}
