// Écran : mes rappels, leur réglage, et la fenêtre qui les montre.
import * as R from '../rappels.js';
import * as S from '../store.js';
import { dureeSeance } from '../calc.js';
import { I } from '../icones.js';
import { actions, app, confirmerDeux, couche, esc, fermer, flottant, majuscule, ouvrirFenetre, toast } from '../ui.js';

const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], NOMS_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const redessiner = () => { const y = window.scrollY; vueRappels(); window.scrollTo(0, y); };

export function vueRappels() {
  flottant.innerHTML = '';
  const ligne = (r) => `<div class="ligne-menu rappel-ligne${r.pause || r.vu?.fini ? ' en-pause' : ''}">
      <button class="rl-texte" data-action="rappel" data-id="${r.id}"><strong>${esc(r.titre)}</strong><small>${r.vu?.fini ? 'Déjà vu (une seule fois)' : esc(R.resume(r))}</small></button>
      ${r.vu?.fini ? `<button class="lien petit" data-reactiver="${r.id}">Réactiver</button>` : `<label class="interrupteur" aria-label="${r.pause ? 'En pause' : 'Actif'}"><input type="checkbox" data-pause="${r.id}" ${r.pause ? '' : 'checked'}><span></span></label>`}</div>`;
  const l = R.liste();
  app.innerHTML = `<header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <div class="bandeau-titre"><small>Seulement dans l'appli</small><h1>Rappels</h1></div></div>${actions([['nouveau-rappel', 'plus', 'Nouveau rappel']])}</header>
    ${l.length ? `<div class="menu premier-menu">${l.map(ligne).join('')}</div>` : '<p class="vide">Un rappel apparaît sur l\'écran que tu choisis, au moment choisi, tant que l\'appli est ouverte. Ni son ni vibration.</p>'}`;
  app.querySelectorAll('[data-pause]').forEach((c) => { c.onchange = () => { const r = R.rappel(c.dataset.pause); R.basculerPause(r); toast(r.pause ? 'En pause' : 'Actif'); redessiner(); }; });
  app.querySelectorAll('[data-reactiver]').forEach((b) => { b.onclick = () => { R.reactiver(R.rappel(b.dataset.reactiver)); toast('Réactivé'); redessiner(); }; });
  window.scrollTo(0, 0);
}

const radio = (nom, valeur, texte, choisi) => `<label class="puce puce-case"><input type="radio" name="${nom}" value="${valeur}" ${choisi ? 'checked' : ''}>${texte}</label>`;

export function fenetreRappel(r) {
  const nouveau = !r;
  r = r || { titre: '', ecran: 'accueil', moment: { type: 'debut', v: 5 }, splits: [], jours: [0, 1, 2, 3, 4, 5, 6], repete: 'jour', toutes: 20, max: 3, snooze: 10 };
  const pc = S.programmeEnCours(), splits = pc?.splits || [];
  const autres = (r.splits || []).filter((id) => !splits.some((s) => s.id === id)); // splits d'un autre programme : gardés tels quels
  ouvrirFenetre(`
    <form class="form-rappel">
      <h2>${nouveau ? 'Nouveau rappel' : 'Rappel'}</h2>
      <label class="champ"><span>Titre</span><input name="titre" value="${esc(r.titre)}" required autocomplete="off" autocapitalize="sentences" maxlength="120"></label>
      <div><p class="titre-choix">Écran</p><div class="choix">${Object.entries(R.ECRANS).map(([k, t]) => radio('ecran', k, t, r.ecran === k)).join('')}</div></div>
      <div data-seance>
        <div><p class="titre-choix">Moment</p><div class="choix">${Object.entries(R.MOMENTS).map(([k, t]) => radio('moment', k, t.replace('x ', '… ').replace(' x', ' …'), (r.moment?.type || 'debut') === k)).join('')}</div></div>
        <label class="champ" data-valeur><span data-unite></span><input name="valeur" inputmode="numeric" value="${r.moment?.v ?? 5}"></label>
        <p class="aide" data-estime></p>
        <div><p class="titre-choix">Splits <small>aucun coché : tous</small></p><div class="choix">${splits.map((s) => `<label class="puce puce-case"><input type="checkbox" name="split" value="${s.id}" ${r.splits?.includes(s.id) ? 'checked' : ''}>${esc(s.nom)}</label>`).join('') || '<p class="aide">Aucun programme en cours : le rappel vaudra pour toute séance.</p>'}</div></div>
      </div>
      <div><p class="titre-choix">Répétition</p><div class="choix">${Object.entries(R.REPETES).map(([k, t]) => `<span data-repete="${k}">${radio('repete', k, t.replace(' x ', ' … '), r.repete === k)}</span>`).join('')}</div></div>
      <div class="deux" data-minutes>
        <label class="champ"><span>Toutes les (min)</span><input name="toutes" inputmode="numeric" value="${r.toutes ?? 20}"></label>
        <label class="champ"><span data-max-texte>Au plus (fois)</span><input name="max" inputmode="numeric" value="${r.max ?? 3}"></label>
      </div>
      <div><p class="titre-choix">Jours</p><div class="choix jours-rappel">${JOURS.map((j, i) => `<label class="puce puce-case" aria-label="${NOMS_JOURS[i]}"><input type="checkbox" name="jour" value="${i}" ${!r.jours?.length || r.jours.includes(i) ? 'checked' : ''}>${j}</label>`).join('')}</div></div>
      <label class="champ"><span>« Plus tard » : revient après (min)</span><input name="snooze" inputmode="numeric" value="${r.snooze ?? 10}"></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouveau ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer ce rappel</button></div>'}
    </form>`, (fd) => {
    const entier = (k, min, def) => { const n = parseInt(fd.get(k), 10); return Number.isFinite(n) && n >= min ? n : def; };
    const ecran = fd.get('ecran'), jours = fd.getAll('jour').map(Number);
    if (!jours.length) return toast('Choisis au moins un jour');
    Object.assign(r, {
      titre: majuscule(String(fd.get('titre')).trim()), ecran, repete: fd.get('repete'),
      moment: ecran === 'seance' ? { type: fd.get('moment'), v: fd.get('moment') === 'debut' ? 0 : entier('valeur', 0, 5) } : { type: 'ouverture' },
      splits: ecran === 'seance' ? [...fd.getAll('split'), ...autres] : [],
      jours, toutes: entier('toutes', 1, 20), max: entier('max', 1, 3), snooze: entier('snooze', 1, 10),
    });
    if (r.moment.type === 'pct') r.moment.v = Math.min(100, r.moment.v);
    // Réglage changé : le rappel repart de zéro.
    delete r.vu;
    R.enregistrer(r); fermer(); redessiner(); toast(nouveau ? 'Rappel créé' : 'Rappel enregistré');
  });
  const f = couche.querySelector('form'), $ = (q) => f.querySelector(q);
  const maj = () => {
    const ecran = f.elements.ecran.value, seance = ecran === 'seance', m = f.elements.moment.value;
    $('[data-seance]').hidden = !seance;
    $('[data-valeur]').hidden = m === 'debut';
    $('[data-unite]').textContent = m === 'pct' ? 'Pourcentage de la séance (%)' : 'Minutes';
    const ok = R.repetesPour(ecran);
    f.querySelectorAll('[data-repete]').forEach((s) => { s.hidden = !ok.includes(s.dataset.repete); });
    if (!ok.includes(f.elements.repete.value)) f.querySelector(`[name=repete][value=${ok[0]}]`).checked = true;
    const min = f.elements.repete.value === 'minutes';
    $('[data-minutes]').hidden = !min;
    $('[data-max-texte]').textContent = seance ? 'Au plus (fois par séance)' : 'Au plus (fois par jour)';
    // La durée estimée, pour savoir ce que veut dire « 10 % » ou « 15 min avant la fin ».
    const coche = [...f.querySelectorAll('[name=split]:checked')].map((c) => c.value);
    const e = pc && (m === 'pct' || m === 'avantFin') ? (coche.length === 1 ? R.dureeEstimee(pc.id, coche[0]) : R.dureeEstimee(pc.id, null)) : null;
    $('[data-estime]').textContent = e ? `Séance estimée à ${dureeSeance(e.sec)} ${{ split: "d'après tes dernières séances de ce split", programme: 'en moyenne sur ce programme', defaut: '(rien de chronométré encore)' }[e.source]}. Chaque séance compte la sienne.` : '';
  };
  f.addEventListener('change', maj); maj();
  const sup = $('[data-f="supprimer"]');
  if (sup) sup.onclick = () => { if (confirmerDeux(sup)) { R.supprimer(r.id); fermer(); redessiner(); toast('Rappel supprimé'); } };
}

// --- La fenêtre du rappel ---------------------------------------------------------------

let voile = null, montre = null;
function cacher() { if (voile) voile.hidden = true; montre = null; document.body.classList.remove('rappel-ouvert'); }

/** Montre le rappel dû sur l'écran affiché, s'il y en a un et si rien d'autre n'est ouvert. */
export function verifierRappels() {
  if (montre || document.hidden || !couche.hidden) return;
  if (document.activeElement?.matches?.('input, textarea, select')) return;
  const r = R.aMontrer(R.ecranDe(location.hash || '#/'));
  if (!r) return;
  if (!voile) {
    voile = document.createElement('div');
    voile.className = 'rappel-voile';
    voile.innerHTML = '<div class="rappel-carte" role="alertdialog" aria-modal="true" aria-labelledby="rappel-titre"><p class="rappel-petit">Rappel</p><h2 id="rappel-titre"></h2><div class="rappel-boutons"><button class="btn" data-plus-tard></button><button class="btn btn-principal" data-bon>C\'est bon</button></div></div>';
    document.body.appendChild(voile);
    voile.querySelector('[data-bon]').onclick = () => { const x = montre; cacher(); R.fait(x); setTimeout(verifierRappels, 400); };
    voile.querySelector('[data-plus-tard]').onclick = () => { const x = montre; cacher(); R.plusTard(x); toast(`Revient dans ${x.snooze} min`); setTimeout(verifierRappels, 400); };
  }
  montre = r;
  voile.querySelector('h2').textContent = r.titre;
  voile.querySelector('[data-plus-tard]').innerHTML = `Plus tard<small>${r.snooze} min</small>`;
  voile.hidden = false;
  document.body.classList.add('rappel-ouvert');
  voile.querySelector('[data-bon]').focus({ preventScroll: true });
}

/** Changer d'écran ferme sans rien noter : le rappel reviendra sur le sien. */
export function suivreRappels() {
  window.addEventListener('hashchange', () => { if (montre && R.ecranDe(location.hash || '#/') !== montre.ecran) cacher(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(verifierRappels, 800); });
  setInterval(verifierRappels, 15000);
}
