// Écrans : repères libres (un emoji, noté à un moment).
import * as R from '../reperes.js';
import * as S from '../store.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { I } from '../icones.js';
import { route } from '../navigation.js';
import { actions, aller, app, confirmerDeux, couche, esc, fermer, flottant, maintenantHM, majuscule, ouvrirFenetre, toast } from '../ui.js';

const IDEES = ['💭', '⚡', '😮‍💨', '😤', '😌', '🥱', '🤕', '🎵', '📅', '🔧', '⭐', '❗'];
const revoir = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };

/** Les repères en emojis seuls : un toucher note l'heure. Les titres n'apparaissent que dans Salle → Repères. */
export function fenetreReperes(date = aujourdhui(), seance = null) {
  const auj = date === aujourdhui();
  const l = R.actifs(), notes = R.notesDuJour(date);
  ouvrirFenetre(`
    <h2>Repères <small>${auj ? 'noter maintenant' : dateCourte(date)}</small></h2>
    <div class="grille-reperes">${l.map((t) => `<button data-repere="${t.id}" aria-label="${esc(t.titre)}">${esc(t.emoji)}</button>`).join('')}<button class="nouveau" data-f="nouveau" aria-label="Nouveau repère">${I.plus}</button></div>
    ${l.length ? '' : '<p class="aide">Crée ton premier repère : une pensée, un état, un cours, ce que tu veux retrouver plus tard.</p>'}
    ${notes.length ? `<p class="titre-choix">${auj ? "Aujourd'hui" : 'Ce jour-là'}</p><div class="menu dans-fenetre">${notes.map((n) => `<div class="ligne-repere"><button data-note="${n.id}"><b>${esc(R.repere(n.repere).emoji)}</b><span>${R.quand(n)}${n.note ? ' ✎' : ''}</span></button>${auj && n.heure && !n.fin ? `<button class="btn btn-petit" data-fin="${n.id}">Fin</button>` : ''}</div>`).join('')}</div><p class="aide">« Fin » note l'heure de fin, si ça a duré. Touche une ligne pour corriger ou écrire quelque chose.</p>` : ''}`);
  const noter = (t) => {
    const n = R.noterRepere({ repere: t.id, date, heure: auj ? maintenantHM() : '', seance, salle: seance ? S.salleActive()?.cle : null });
    if (!auj) return fenetreNoteRepere(n); // jour passé : l'heure est à préciser
    fermer(); toast(`${t.emoji} noté à ${n.heure}`); return revoir();
  };
  couche.querySelectorAll('[data-repere]').forEach((b) => { b.onclick = () => noter(R.repere(b.dataset.repere)); });
  couche.querySelectorAll('[data-fin]').forEach((b) => { b.onclick = () => { const n = R.noteRepere(b.dataset.fin); R.noterRepere({ ...n, fin: maintenantHM() }); toast(`${R.repere(n.repere).emoji} jusqu'à ${maintenantHM()}`); revoir(); fenetreReperes(date, seance); }; });
  couche.querySelectorAll('[data-note]').forEach((b) => { b.onclick = () => fenetreNoteRepere(R.noteRepere(b.dataset.note)); });
  couche.querySelector('[data-f="nouveau"]').onclick = () => fenetreMarque(null, () => fenetreReperes(date, seance));
}

export function fenetreNoteRepere(n) {
  const t = R.repere(n.repere);
  const sa = S.salles().find((x) => x.cle === n.salle) || S.salleActive();
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${esc(t.emoji)} <small>noté</small></h2>
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences">${esc(n.note || '')}</textarea></label>
      <label class="champ"><span>Date</span><input type="date" name="date" value="${n.date}" max="${aujourdhui()}" required></label>
      <div class="deux-champs">
        <label class="champ"><span>Heure</span><input type="time" name="heure" value="${n.heure || ''}"></label>
        <label class="champ"><span>Fin <small>si ça a duré</small></span><input type="time" name="fin" value="${n.fin || ''}"></label></div>
      ${sa ? `<label class="interrupteur bas"><input type="checkbox" name="salle" ${n.salle ? 'checked' : ''}><span></span>À la salle (visible sur sa frise)</label>` : ''}
      <button class="btn btn-principal btn-large">Enregistrer</button>
      <div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer</button></div>
    </form>`, (fd) => {
    const date = fd.get('date'), heure = fd.get('heure'), fin = fd.get('fin');
    if (fin && !heure) return toast("Il manque l'heure de début");
    if (fin && fin <= heure) return toast('La fin est avant le début');
    R.noterRepere({ ...n, date, heure, fin, salle: fd.has('salle') ? sa.cle : null, note: String(fd.get('note') || '').trim(), seance: date === n.date ? n.seance : null });
    fermer(); return revoir();
  });
  const b = couche.querySelector('[data-f="supprimer"]');
  b.onclick = () => { if (!confirmerDeux(b)) return; R.retirerNote(n.id); fermer(); revoir(); };
}

export function fenetreMarque(t, apres) {
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${t ? 'Modifier le repère' : 'Nouveau repère'}</h2>
      <div class="emoji-titre">
        <label class="champ"><span>Emoji</span><input name="emoji" required autocomplete="off" value="${esc(t?.emoji || '')}" placeholder="🙂"></label>
        <label class="champ"><span>Titre <small>jamais montré en séance</small></span><input name="titre" required autocomplete="off" autocapitalize="sentences" value="${esc(t?.titre || '')}" placeholder="Idée, coup de fatigue, cours…"></label></div>
      <div class="choix idees-emoji">${IDEES.map((x) => `<button type="button" class="puce" data-emoji="${x}">${x}</button>`).join('')}</div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const emoji = R.premierSigne(fd.get('emoji')), titre = majuscule(fd.get('titre'));
    if (!emoji || !titre) return toast('Il faut un emoji et un titre');
    if (R.actifs().some((x) => x.emoji === emoji && x.id !== t?.id)) return toast('Cet emoji sert déjà');
    const n = R.enregistrerRepere({ id: t?.id, emoji, titre });
    if (apres) return apres(n);
    fermer(); return revoir();
  });
  couche.querySelectorAll('[data-emoji]').forEach((b) => { b.onclick = () => { couche.querySelector('[name=emoji]').value = b.dataset.emoji; }; });
}

/** Dans le récap d'une séance : emojis et heures seulement. */
export const reperesSeance = (id) => { const l = R.notesSeance(id); return l.length ? `<div class="choix notes-reperes recap-reperes">${l.map((n) => `<button class="puce" data-action="note-repere" data-id="${n.id}">${esc(R.repere(n.repere).emoji)} ${R.quand(n)}</button>`).join('')}</div>` : ''; };

const entete = (sous, titre, acts, modifier = '') => `<header class="bandeau-tete">
    <div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      ${modifier ? `<button class="bandeau-titre titre-modifiable" ${modifier}><small>${sous}</small><h1>${titre} <span class="crayon">${I.crayon}</span></h1></button>` : `<div class="bandeau-titre"><small>${sous}</small><h1>${titre}</h1></div>`}
    </div>${actions(acts)}</header>`;

export function vueReperes() {
  flottant.innerHTML = '';
  const ligne = (t) => { const l = R.notesDe(t.id); return `<button class="ligne-menu" data-action="marque" data-id="${t.id}"><span class="emoji-ligne" aria-hidden="true">${esc(t.emoji)}</span><span><strong>${esc(t.titre)}</strong><small>${l.length ? `${l.length} fois · dernière le ${dateCourte(l.at(-1).date)}` : 'jamais noté'}</small></span><span class="chevron-droit">${I.droite}</span></button>`; };
  const actifs = R.actifs(), archives = R.reperes().types.filter((t) => t.archive);
  app.innerHTML = `${entete('Un emoji, un moment', 'Repères', [['reperes-noter', 'check', 'Noter'], ['nouveau-repere', 'plus', 'Nouveau repère']])}
    ${actifs.length ? `<div class="menu premier-menu">${actifs.map(ligne).join('')}</div>` : '<p class="vide">Une pensée, un état, un cours, un imprévu : crée un repère, puis note-le d\'un toucher, ici ou en pleine séance.</p>'}
    ${archives.length ? `<h3 class="titre-section">Archivés</h3><div class="menu">${archives.map(ligne).join('')}</div>` : ''}`;
  window.scrollTo(0, 0);
}

export function vueRepere(t) {
  flottant.innerHTML = '';
  const mois = new Map();
  for (const n of R.notesDe(t.id).reverse()) { const m = n.date.slice(0, 7); if (!mois.has(m)) mois.set(m, []); mois.get(m).push(n); }
  app.innerHTML = `${entete(t.archive ? 'Repère archivé' : 'Repère', `${esc(t.emoji)} ${esc(t.titre)}`, [...(t.archive ? [] : [['noter-repere', 'plus', 'Noter maintenant', `data-id="${t.id}"`]]), ['archiver-repere', 'passer', t.archive ? 'Remettre' : 'Archiver', `data-id="${t.id}"`]], `data-action="modifier-repere" data-id="${t.id}"`)}
    ${[...mois].map(([m, l]) => `<h3 class="titre-section">${new Date(`${m}-15T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} · ${l.length} fois</h3>
      <ul class="historique">${l.map((n) => { const s = n.seance && S.seance(n.seance); return `<li><button class="ligne-histo" data-action="note-repere" data-id="${n.id}"><span class="histo-texte"><strong>${dateCourte(n.date)}${n.heure ? ` · ${R.quand(n)}` : ''}</strong>${s ? `<small>pendant ${esc(s.nom)}</small>` : ''}${n.note ? `<small class="exo-note lj-texte">${esc(n.note)}</small>` : ''}</span><span class="chevron-droit">${I.droite}</span></button></li>`; }).join('')}</ul>`).join('') || '<p class="vide">Pas encore noté.</p>'}
    <div class="pied"><button class="lien danger" data-action="supprimer-repere" data-id="${t.id}">Supprimer ce repère et ses notes</button></div>`;
  window.scrollTo(0, 0);
}
export function noterDirect(id) { const n = R.noterRepere({ repere: id, heure: maintenantHM(), seance: S.seanceEnCours()?.debut ? S.seanceEnCours().id : null }); toast(`Noté à ${n.heure}`); revoir(); }
export function basculerArchive(id) { const t = R.repere(id); R.archiver(id, !t.archive); toast(t.archive ? 'Archivé : il ne sera plus proposé' : 'Remis dans la liste'); revoir(); }
