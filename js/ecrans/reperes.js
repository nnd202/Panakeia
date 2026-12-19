// Écrans : repères libres (un emoji, noté à un moment).
import * as R from '../reperes.js';
import * as S from '../store.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { I } from '../icones.js';
import { route } from '../navigation.js';
import { actions, aller, app, confirmerDeux, couche, esc, fermer, flottant, maintenantHM, ouvrirFenetre, toast } from '../ui.js';

const IDEES = ['💭', '⚡', '😮‍💨', '😤', '😌', '🥱', '🤕', '🎵', '📅', '🔧', '⭐', '❗'];
const revoir = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };

/** Pendant une séance : un toucher note le début, un second la fin. */
export function fenetreReperes(seance) {
  const l = R.actifs(), notes = R.notesSeance(seance);
  ouvrirFenetre(`
    <h2>Repères</h2>
    <div class="grille-reperes">${l.map((t) => { const n = R.ouverte(t.id, seance); return `<button class="${n ? 'ouvert' : ''}" data-repere="${t.id}" aria-label="${esc(t.emoji)}${n ? `, depuis ${n.heure}` : ''}" aria-pressed="${!!n}">${esc(t.emoji)}${n ? `<small>${n.heure}</small>` : ''}</button>`; }).join('')}<button class="nouveau" data-f="nouveau" aria-label="Nouvel emoji">${I.plus}</button></div>
    <p class="aide">${l.length ? 'Un toucher pour le début, un second pour la fin. Sinon, la fin de la séance le ferme.' : 'Ajoute un premier emoji.'}</p>
    ${notes.length ? `<p class="titre-choix">Cette séance</p><div class="choix notes-reperes">${notes.map((n) => `<button class="puce" data-note="${n.id}">${esc(R.repere(n.repere).emoji)} ${R.quand(n)}${n.note ? ' ✎' : ''}</button>`).join('')}</div>` : ''}`);
  const toucher = (t) => {
    const n = R.ouverte(t.id, seance), hm = maintenantHM();
    if (n && n.heure === hm) R.retirerNote(n.id); // rouvert dans la même minute : un faux toucher
    else if (n) R.noterRepere({ ...n, fin: hm > n.heure ? hm : '23:59' });
    else R.noterRepere({ repere: t.id, heure: hm, seance, salle: S.salleActive()?.cle });
    fermer(); toast(n ? (n.heure === hm ? `${t.emoji} annulé` : `${t.emoji} ${n.heure} → ${hm}`) : `${t.emoji} à partir de ${hm}`); revoir();
  };
  couche.querySelectorAll('[data-repere]').forEach((b) => { b.onclick = () => toucher(R.repere(b.dataset.repere)); });
  couche.querySelectorAll('[data-note]').forEach((b) => { b.onclick = () => fenetreNoteRepere(R.noteRepere(b.dataset.note)); });
  couche.querySelector('[data-f="nouveau"]').onclick = () => fenetreMarque(null, () => fenetreReperes(seance));
}

export function fenetreNoteRepere(n) {
  const t = R.repere(n.repere);
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${esc(t.emoji)} <small>noté</small></h2>
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences">${esc(n.note || '')}</textarea></label>
      <label class="champ"><span>Date</span><input type="date" name="date" value="${n.date}" max="${aujourdhui()}" required></label>
      <div class="deux-champs">
        <label class="champ"><span>Heure</span><input type="time" name="heure" value="${n.heure || ''}" required></label>
        <label class="champ"><span>Fin</span><input type="time" name="fin" value="${n.fin || ''}"></label></div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      <div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer</button></div>
    </form>`, (fd) => {
    const date = fd.get('date'), heure = fd.get('heure'), fin = fd.get('fin');
    if (fin && !heure) return toast("Il manque l'heure de début");
    if (fin && fin <= heure) return toast('La fin est avant le début');
    R.noterRepere({ ...n, date, heure, fin, finAuto: n.finAuto && fin === n.fin, note: String(fd.get('note') || '').trim(), seance: date === n.date ? n.seance : null });
    fermer(); return revoir();
  });
  const b = couche.querySelector('[data-f="supprimer"]');
  b.onclick = () => { if (!confirmerDeux(b)) return; R.retirerNote(n.id); fermer(); revoir(); };
}

export function fenetreMarque(t, apres) {
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${t ? 'Modifier le repère' : 'Nouvel emoji'}</h2>
      <label class="champ champ-emoji"><span>Emoji</span><input name="emoji" required autocomplete="off" value="${esc(t?.emoji || '')}" placeholder="🙂"></label>
      <div class="choix idees-emoji">${IDEES.map((x) => `<button type="button" class="puce" data-emoji="${x}">${x}</button>`).join('')}</div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const emoji = R.premierSigne(fd.get('emoji'));
    if (!emoji) return toast('Choisis un emoji');
    if (R.actifs().some((x) => x.emoji === emoji && x.id !== t?.id)) return toast('Cet emoji sert déjà');
    const n = R.enregistrerRepere({ id: t?.id, emoji });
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
  const ligne = (t) => { const l = R.notesDe(t.id); return `<button class="ligne-menu" data-action="marque" data-id="${t.id}"><span class="emoji-ligne">${esc(t.emoji)}</span><span><strong>${l.length ? `${l.length} fois` : 'Jamais noté'}</strong>${l.length ? `<small>dernière le ${dateCourte(l.at(-1).date)}</small>` : ''}</span><span class="chevron-droit">${I.droite}</span></button>`; };
  const actifs = R.actifs(), archives = R.reperes().types.filter((t) => t.archive);
  app.innerHTML = `${entete('À noter pendant une séance', 'Repères', [['nouveau-repere', 'plus', 'Nouvel emoji']])}
    ${actifs.length ? `<div class="menu premier-menu">${actifs.map(ligne).join('')}</div>` : '<p class="vide">Ajoute un emoji, puis touche-le pendant une séance : début, puis fin. Il apparaîtra sur le planning de la salle.</p>'}
    ${archives.length ? `<h3 class="titre-section">Archivés</h3><div class="menu">${archives.map(ligne).join('')}</div>` : ''}`;
  window.scrollTo(0, 0);
}

export function vueRepere(t) {
  flottant.innerHTML = '';
  const mois = new Map();
  for (const n of R.notesDe(t.id).reverse()) { const m = n.date.slice(0, 7); if (!mois.has(m)) mois.set(m, []); mois.get(m).push(n); }
  app.innerHTML = `${entete(t.archive ? 'Repère archivé' : 'Repère', esc(t.emoji), [['archiver-repere', 'passer', t.archive ? 'Remettre' : 'Archiver', `data-id="${t.id}"`]], `data-action="modifier-repere" data-id="${t.id}"`)}
    ${[...mois].map(([m, l]) => `<h3 class="titre-section">${new Date(`${m}-15T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} · ${l.length} fois</h3>
      <ul class="historique">${l.map((n) => { const s = n.seance && S.seance(n.seance); return `<li><button class="ligne-histo" data-action="note-repere" data-id="${n.id}"><span class="histo-texte"><strong>${dateCourte(n.date)}${n.heure ? ` · ${R.quand(n)}` : ''}</strong>${n.finAuto ? '<small>jusqu\'à la fin de ta séance</small>' : ''}${s ? `<small>pendant ${esc(s.nom)}</small>` : ''}${n.note ? `<small class="exo-note lj-texte">${esc(n.note)}</small>` : ''}</span><span class="chevron-droit">${I.droite}</span></button></li>`; }).join('')}</ul>`).join('') || '<p class="vide">Pas encore noté.</p>'}
    <div class="pied"><button class="lien danger" data-action="supprimer-repere" data-id="${t.id}">Supprimer ce repère et ses notes</button></div>`;
  window.scrollTo(0, 0);
}
export function basculerArchive(id) { const t = R.repere(id); R.archiver(id, !t.archive); toast(t.archive ? 'Archivé : il ne sera plus proposé' : 'Remis dans la liste'); revoir(); }
