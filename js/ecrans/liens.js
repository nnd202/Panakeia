// Écran : liens.
import { I } from '../icones.js';
import { esc, fermer, ouvrirFenetre } from '../ui.js';

// --- Liens d'un exercice (vidéo, article, autre) ----------------------------------

const TYPES_LIEN = { video: ['Vidéo', 'video'], article: ['Article', 'article'], autre: ['Autre', 'maillon'] };
const ORDRE_TYPES = ['video', 'article', 'autre'];
const typeDeLien = (url) => (/youtu\.?be|instagram\.com|tiktok\.com|vimeo\.com|dailymotion|fb\.watch|facebook\.com\/(watch|reel)/i.test(url) ? 'video' : 'article');
const iconeLien = (t) => I[(TYPES_LIEN[t] || TYPES_LIEN.autre)[1]];

function ligneLienEdit(l = {}) {
  const type = l.type || 'video';
  return `<div class="ligne-lien" data-lien data-type="${type}" ${l.url ? '' : 'data-auto="1"'}>
    <button type="button" class="type-lien" data-f="type-lien" aria-label="Type de lien : ${TYPES_LIEN[type][0]}">${iconeLien(type)}</button>
    <input name="l-url" inputmode="url" autocomplete="off" value="${esc(l.url || '')}" placeholder="Coller un lien">
    <button type="button" class="btn-icone petit" data-f="retirer-lien" aria-label="Retirer ce lien">${I.croix}</button>
  </div>`;
}

export function champLiens(liens = []) {
  return `<div class="liens-edit" data-liens-edit>
    <p class="titre-choix">Liens <small>touche l'icône pour changer le type</small></p>
    <div data-liens>${liens.map(ligneLienEdit).join('')}</div>
    <button type="button" class="lien" data-f="ajouter-lien">${I.plus} lien</button>
  </div>`;
}

export function brancherLiens(form) {
  const z = form.querySelector('[data-liens-edit]');
  if (!z) return;
  const majType = (ligne, t) => {
    ligne.dataset.type = t;
    const b = ligne.querySelector('.type-lien');
    b.innerHTML = iconeLien(t); b.setAttribute('aria-label', `Type de lien : ${TYPES_LIEN[t][0]}`);
  };
  z.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-f="ajouter-lien"]')) {
      z.querySelector('[data-liens]').insertAdjacentHTML('beforeend', ligneLienEdit());
      z.querySelector('[data-lien]:last-child input').focus();
      return;
    }
    const r = ev.target.closest('[data-f="retirer-lien"]');
    if (r) return r.closest('[data-lien]').remove();
    const t = ev.target.closest('[data-f="type-lien"]');
    if (t) {
      const ligne = t.closest('[data-lien]');
      delete ligne.dataset.auto;
      majType(ligne, ORDRE_TYPES[(ORDRE_TYPES.indexOf(ligne.dataset.type) + 1) % ORDRE_TYPES.length]);
    }
  });
  z.addEventListener('input', (ev) => {
    const ligne = ev.target.closest('[data-lien]');
    if (ligne?.dataset.auto && ev.target.value.trim()) majType(ligne, typeDeLien(ev.target.value));
  });
}

export function lireLiens(form) {
  return [...form.querySelectorAll('[data-lien]')].map((l) => {
    let url = l.querySelector('input').value.trim();
    const m = url.match(/https?:\/\/\S+/);
    if (m) url = m[0]; else if (url && !/^https?:/i.test(url)) url = `https://${url}`;
    return url ? { url, type: l.dataset.type || typeDeLien(url) } : null;
  }).filter(Boolean);
}

/** Une seule pastille par exercice : icône du premier lien + nombre. */
export function pastilleLiens(e, attributs = '') {
  const l = e.liens || [];
  if (!l.length) return '';
  const contenu = `${iconeLien(l[0].type)}${l.length > 1 ? `<span>${l.length}</span>` : ''}`;
  return attributs
    ? `<button type="button" class="pastille-liens" ${attributs} aria-label="${l.length > 1 ? `${l.length} liens` : 'Ouvrir le lien'}">${contenu}</button>`
    : `<span class="pastille-liens inerte">${contenu}</span>`;
}

export function ouvrirLiens(e) {
  const l = e.liens || [];
  if (l.length === 1) return window.open(l[0].url, '_blank', 'noopener');
  ouvrirFenetre(`
    <h2>${esc(e.nom)}</h2>
    <div class="liste-liens">${l.map((x, i) => `<a class="ligne-lien-ouvrir" href="${esc(x.url)}" target="_blank" rel="noopener">${iconeLien(x.type)}<span>Lien ${i + 1}</span><small>${TYPES_LIEN[x.type]?.[0] || 'Autre'}</small></a>`).join('')}</div>`);
}

export const copieLiens = (l) => (l || []).map((x) => ({ ...x }));

// --- Conseils d'un exercice : la note et les liens, réunis derrière un bouton ------------
// Rien n'est déplacé dans les données : la note reste e.note, les liens e.liens. Seul l'affichage change (v20).

export const aDesConseils = (e) => !!(e?.note?.trim() || e?.liens?.length);

/** Bouton « Conseils », seulement s'il y a quelque chose à lire. Sans attributs : simple marque (dans un bouton). */
export function boutonConseils(e, attributs = '') {
  if (!aDesConseils(e)) return '';
  const n = (e.liens || []).length;
  const dedans = `${I.ampoule}${n ? `<span class="nb-liens">${I.maillon}${n > 1 ? n : ''}</span>` : ''}`; // icônes seules : l'ampoule, et le lien s'il y en a
  return attributs ? `<button type="button" class="conseils" ${attributs} aria-label="Conseils${n ? `, ${n} lien${n > 1 ? 's' : ''}` : ''}">${dedans}</button>` : `<span class="conseils inerte" title="Conseils">${dedans}</span>`;
}

/** Le texte, avec ses adresses rendues cliquables. */
const lier = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)}${u.length > 56 ? '…' : ''}</a>`);
const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/** La fenêtre qu'on fait défiler : le texte, puis les liens. modifier : fonction, ou rien pour une lecture seule. */
export function fenetreConseils(e, modifier) {
  const l = e.liens || [];
  ouvrirFenetre(`
    <div class="conseils-fenetre">
      <h2>${esc(e.nom)} <small>Conseils</small></h2>
      ${e.note?.trim() ? `<div class="conseil-texte">${lier(e.note.trim())}</div>` : ''}
      ${l.length ? `<div class="liste-liens">${l.map((x) => `<a class="ligne-lien-ouvrir" href="${esc(x.url)}" target="_blank" rel="noopener">${iconeLien(x.type)}<span>${esc(hote(x.url))}</span><small>${TYPES_LIEN[x.type]?.[0] || 'Autre'}</small></a>`).join('')}</div>` : ''}
      ${modifier ? `<button type="button" class="btn btn-large" data-modifier-conseils>${I.crayon} Modifier</button>` : ''}
    </div>`);
  if (modifier) document.querySelector('[data-modifier-conseils]').onclick = modifier;
}

/** Ne modifier que les conseils. enregistrer() est appelé une fois e.note et e.liens mis à jour. */
export function fenetreModifierConseils(e, enregistrer) {
  ouvrirFenetre(`
    <form>
      <h2>Conseils <small>${esc(e.nom)}</small></h2>
      ${champConseils(e)}
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd, form) => {
    e.note = String(fd.get('note') || '').trim();
    e.liens = lireLiens(form);
    enregistrer(); fermer();
  });
  brancherLiens(document.querySelector('.fenetre form'));
}

/** Texte et liens, tels qu'ils apparaissent dans tous les formulaires d'exercice. */
export const champConseils = (e, exemple = 'Bras opposé en tension, demi-reps en fin de série… Une adresse collée ici devient un lien.') => `
  <div class="champ-conseils">
    <label class="champ"><span>Conseils <small>texte libre, lu en séance avec le bouton Conseils</small></span><textarea name="note" rows="5" placeholder="${exemple}">${esc(e.note || '')}</textarea></label>
    ${champLiens(e.liens)}
  </div>`;
