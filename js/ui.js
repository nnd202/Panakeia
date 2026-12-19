// Briques communes de l'interface : textes, fenêtres, messages, saisies, partage de fichiers.
import { aujourdhui, dureeSeance } from './calc.js';
import { aller, entreePanneau, liens, remplacer, retour, sortiePanneau } from './historique.js';
import { I } from './icones.js';

export { aller, remplacer, retour };
liens.panneauOuvert = () => !couche.hidden;
liens.fermerPanneau = (parPrecedent) => fermer(parPrecedent);

/** Ce que plusieurs écrans partagent et modifient. */
export const U = {
  jour: null, // jour choisi sur l'accueil (AAAA-MM-JJ)
  jourVu: null, // date du jour quand il a été choisi
  ensemble: null, // Vue d'ensemble : { vue, jour, x } (x : place du trait, de 0 à 1)
  friseRepere: null, // repère montré sur la frise de la salle (null : affluence)
  recapAOuvrir: null,
  derniersCouloirs: [],
  calMois: null, // « AAAA-MM » affiché
  calMode: null, // id de split, 'libre', 'bloquer' ou null
  isoleesToutes: false,
  comparerVersion: null,
  richesFiltre: 'vegetarien',
  richesPar: 'g',
};

export const majuscule = (t) => { t = String(t || '').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

export const app = document.getElementById('app');
export const flottant = document.getElementById('flottant');
export const couche = document.getElementById('couche');
const toastEl = document.getElementById('toast');

export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Palettes à l'essai : toujours en nuances (dégradé), jamais en aplat.
const COULEURS = {
  C1: { nom: 'Lagon', a: '#62d2c4', b: '#2b97b3' },
  C6: { nom: 'Pétrole', a: '#5cbcb0', b: '#226b7a' },
};
const couleur = () => 'C1';
export const appliquerCouleur = () => { document.documentElement.dataset.couleur = couleur(); };

// --- Zone visible : les fenêtres suivent le clavier et les barres du navigateur ----

export function suivreZoneVisible() {
  const vv = window.visualViewport;
  const maj = () => {
    const h = vv ? vv.height : window.innerHeight;
    const top = vv ? vv.offsetTop : 0;
    const r = document.documentElement.style;
    r.setProperty('--vv-h', `${h}px`);
    r.setProperty('--vv-top', `${top}px`);
    // Clavier ouvert : la zone visible est nettement plus petite que la fenêtre.
    document.body.classList.toggle('clavier', !!vv && window.innerHeight - h > 150);
  };
  maj();
  vv?.addEventListener('resize', maj);
  vv?.addEventListener('scroll', maj);
  window.addEventListener('resize', maj);
}


// --- Accueil ------------------------------------------------------------------------

export function joursDepuis(iso) {
  return Math.round((new Date().setHours(12, 0, 0, 0) - new Date(`${iso}T12:00:00`)) / 864e5);
}

export function dureeHeures(h1, h2) {
  const [a, b] = [h1, h2].map((h) => { const [x, y] = h.split(':').map(Number); return x * 60 + y; });
  return dureeSeance(Math.max(0, b - a) * 60);
}

// Boutons d'action nommés, posés dans le bandeau.
export function actions(liste) {
  return `<nav class="actions-tete" style="grid-template-columns: repeat(${liste.length}, minmax(0, 1fr))">${liste.map(([action, icone, libelle, extra = '']) =>
    `<button class="action-tete" data-action="${action}" ${extra}>${I[icone]}<span>${libelle}</span></button>`).join('')}</nav>`;
}

export function choixRessenti(valeur) {
  return `<div class="choix ressenti" data-groupe>
    <input type="hidden" name="ressenti" value="${valeur || ''}">
    ${Array.from({ length: 10 }, (_, i) => `<button type="button" class="puce ${valeur === i + 1 ? 'choisi' : ''}" data-choix="${i + 1}">${i + 1}</button>`).join('')}
  </div>
  <div class="ressenti-legende"><span>KO</span><span>En forme</span></div>`;
}

export const ajouterJours = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return aujourdhui(d); };
export const ecartJours = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);

export function fenetreNom(titre, valeur, aide, onOk, extra = '') {
  ouvrirFenetre(`
    <form>
      <h2>${titre}</h2>
      <label class="champ"><span>Nom</span><input name="nom" value="${esc(valeur)}" required autocomplete="off" autocapitalize="sentences"></label>
      ${extra}
      ${aide ? `<p class="aide">${aide}</p>` : ''}
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => { const n = fd.get('nom').trim(); if (n) onOk(n, fd); });
  setTimeout(() => couche.querySelector('[name=nom]')?.select(), 60);
}

export const valChamp = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
export const lireFacultatif = (t, entier = false) => {
  const x = String(t ?? '').trim();
  if (!x) return null;
  const n = Math.max(0, num(x));
  return entier ? Math.round(n) : n;
};

export const aaaammjj = () => aujourdhui().replace(/-/g, '');
export const maintenantHM = () => new Date().toTimeString().slice(0, 5);
export const nombreFr = (v) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
export const sansAccents = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const vide = (v) => v == null || v === '';
export const nb = (v, f = (x) => x) => (vide(v) ? '–' : f(v));

// --- Fenêtres -----------------------------------------------------------------------

export function ouvrirFenetre(html, onSubmit) {
  if (couche.hidden) entreePanneau();
  couche.innerHTML = `<div class="fenetre" role="dialog" aria-modal="true"><div class="poignee-fenetre"></div>${html}</div>`;
  couche.hidden = false;
  document.body.classList.add('fige');
  couche.onclick = (ev) => { if (ev.target === couche) fermer(); };
  const f = couche.querySelector('form');
  if (f && onSubmit) f.onsubmit = (ev) => { ev.preventDefault(); onSubmit(new FormData(f), f); };
  // Case « Avec assistance » : le lest devient une assistance (signe −) dans tout le formulaire.
  const ca = f?.querySelector('[name="assiste"]');
  if (ca) { f.classList.toggle('assiste', ca.checked); ca.addEventListener('change', () => f.classList.toggle('assiste', ca.checked)); }
}

export function fermer(parPrecedent = false) {
  if (!couche.hidden && !parPrecedent) sortiePanneau();
  couche.hidden = true;
  couche.innerHTML = '';
  document.body.classList.remove('fige');
}

let toastMinuteur;
export function toast(t) {
  toastEl.textContent = t;
  toastEl.hidden = false;
  clearTimeout(toastMinuteur);
  toastMinuteur = setTimeout(() => { toastEl.hidden = true; }, 2600);
}

export const num = (v) => {
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function stepper(nom, libelle, valeur, pas, unite) {
  return `
    <div class="stepper">
      <span class="stepper-lib">${libelle}</span>
      <div class="stepper-ligne">
        <button type="button" class="btn-icone" data-pas="-${pas}" data-champ="${nom}" aria-label="Moins">${I.moins}</button>
        <label class="stepper-champ"><input name="${nom}" inputmode="decimal" value="${valeur == null ? '' : String(valeur).replace('.', ',')}" placeholder="0" autocomplete="off"><span>${unite}</span></label>
        <button type="button" class="btn-icone" data-pas="${pas}" data-champ="${nom}" aria-label="Plus">${I.plus}</button>
      </div>
    </div>`;
}

export function champsMesure(mesure, v, e) {
  if (mesure === 'temps') return stepper('sec', 'Durée', v.sec, 5, 's');
  if (mesure === 'cardio') return stepper('min', 'Durée', v.min ?? 20, 1, 'min');
  if (mesure === 'echauffement') return '';
  if (mesure === 'pdc') return `<div class="deux">${stepper('reps', 'Répétitions', v.reps, 1, 'reps')}${stepper('lest', e?.assiste ? 'Assistance (aide)' : '<span class="lib-lest"></span>', v.lest || 0, 2.5, 'kg')}</div>`;
  return `<div class="deux">${stepper('kg', 'Charge', v.kg, 2.5, 'kg')}${stepper('reps', 'Répétitions', v.reps, 1, 'reps')}</div>`;
}

export function lireMesure(fd, mesure) {
  if (mesure === 'temps') return { sec: Math.max(0, Math.round(num(fd.get('sec')))) };
  if (mesure === 'cardio') return { min: Math.max(0, num(fd.get('min'))) };
  if (mesure === 'echauffement') return {};
  if (mesure === 'pdc') return { reps: Math.max(0, Math.round(num(fd.get('reps')))), lest: fd.has('lest') ? Math.max(0, num(fd.get('lest'))) : 0 };
  return { kg: Math.max(0, num(fd.get('kg'))), reps: Math.max(0, Math.round(num(fd.get('reps')))) };
}

couche.addEventListener('click', (ev) => {
  const p = ev.target.closest('[data-pas]');
  if (p) {
    const input = (p.closest('[data-palier]') || couche).querySelector(`[name="${p.dataset.champ}"]`);
    const v = Math.max(0, Math.round((num(input.value) + num(p.dataset.pas)) * 100) / 100);
    input.value = String(v).replace('.', ',');
    return;
  }
  const choix = ev.target.closest('[data-choix]');
  if (choix) {
    const groupe = choix.closest('[data-groupe]');
    const retire = 'efface' in choix.dataset && choix.classList.contains('choisi'); // facultatif : un second toucher enlève
    groupe.querySelectorAll('[data-choix]').forEach((x) => x.classList.toggle('choisi', x === choix && !retire));
    const cache = groupe.querySelector('input[type=hidden]');
    if (cache) { cache.value = retire ? '' : choix.dataset.choix; cache.dispatchEvent(new Event('change', { bubbles: true })); }
  }
});

// Confirmation sans boîte de dialogue du navigateur : un second toucher confirme.
export function confirmerDeux(btn) {
  if (btn.dataset.arme) return true;
  btn.dataset.arme = '1';
  const t = btn.textContent;
  btn.textContent = 'Toucher encore pour confirmer';
  setTimeout(() => { delete btn.dataset.arme; btn.textContent = t; }, 3000);
  return false;
}

// --- Sauvegarde par le menu de partage ----------------------------------------------

/** Partage ou télécharge un fichier. Renvoie false si l'utilisateur a refermé le menu de partage. */
export async function partagerFichier(nom, contenu, type = 'text/plain') {
  const fichier = new File([contenu], nom, { type });
  try {
    if (navigator.canShare?.({ files: [fichier] })) {
      await navigator.share({ files: [fichier], title: nom });
      toast('Fichier partagé');
      return true;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return false;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fichier);
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Fichier téléchargé');
  return true;
}

// --- PDF : générés au toucher, partagés, jamais gardés par l'appli ----------------------

const nomFichier = (t) => t.replace(/[\\/:*?"<>|]/g, '').trim();
export function partagerPdf(titre, fabriquer) {
  let octets;
  try { octets = fabriquer(); } catch (e) { console.error(e); return toast('Le PDF n\'a pas pu être créé'); }
  return partagerFichier(`${aaaammjj()} - ${nomFichier(titre)}.pdf`, octets, 'application/pdf');
}
