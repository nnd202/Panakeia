// Écran : muscles.
import * as S from '../store.js';
import { copieMuscles, seriesParMuscle } from '../calc.js';
import { I } from '../icones.js';
import { confirmerDeux, couche, esc, fenetreNom, fermer, majuscule, ouvrirFenetre, toast } from '../ui.js';

// --- Muscles d'un exercice : principal (plein) puis secondaire (contour), au toucher ------------

export function champMuscles(m) {
  const etat = (id) => (m?.p?.includes(id) ? 'p' : m?.s?.includes(id) ? 's' : '');
  const resume = () => {
    const nom = (id) => S.muscle(id)?.nom;
    const p = (m?.p || []).map(nom).filter(Boolean), sec = (m?.s || []).map(nom).filter(Boolean);
    return p.length || sec.length ? `${p.join(', ')}${sec.length ? `${p.length ? ' · ' : ''}<span class="m-sec">${sec.join(', ')}</span>` : ''}` : 'Aucun';
  };
  return `<div class="champ-muscles" data-muscles>
    <button type="button" class="ligne-muscles" data-f="ouvrir-muscles">
      <span><span class="titre-choix">Muscles</span><small data-resume-muscles>${resume()}</small></span>
      <span class="chevron-droit">${I.bas}</span>
    </button>
    <div class="grille-muscles" hidden>
      <p class="aide">Une touche : principal. Deux : secondaire (il travaille en soutien). Trois : retiré. La liste se gère dans Gérer → Muscles.</p>
      <div class="choix">${S.muscles().map((x) => `<button type="button" class="puce muscle ${etat(x.id)}" data-m="${x.id}">${esc(x.nom)}</button>`).join('')}</div>
    </div>
  </div>`;
}

export function brancherMuscles(form) {
  const z = form.querySelector('[data-muscles]');
  if (!z) return;
  const maj = () => {
    const l = lireMuscles(form);
    const nom = (id) => S.muscle(id)?.nom;
    z.querySelector('[data-resume-muscles]').innerHTML = l ? `${l.p.map(nom).join(', ')}${l.s.length ? `${l.p.length ? ' · ' : ''}<span class="m-sec">${l.s.map(nom).join(', ')}</span>` : ''}` : 'Aucun';
  };
  z.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-f="ouvrir-muscles"]')) { const g = z.querySelector('.grille-muscles'); g.hidden = !g.hidden; z.classList.toggle('ouvert', !g.hidden); return; }
    const b = ev.target.closest('[data-m]');
    if (!b) return;
    if (b.classList.contains('p')) { b.classList.remove('p'); b.classList.add('s'); } else if (b.classList.contains('s')) b.classList.remove('s'); else b.classList.add('p');
    maj();
  });
}

export function lireMuscles(form) {
  const z = form.querySelector('[data-muscles]');
  if (!z) return undefined;
  const p = [...z.querySelectorAll('[data-m].p')].map((b) => b.dataset.m), sec = [...z.querySelectorAll('[data-m].s')].map((b) => b.dataset.m);
  return p.length || sec.length ? { p, s: sec } : undefined;
}

export const memesMuscles = (a, b) => JSON.stringify([...(a?.p || [])].sort()) + JSON.stringify([...(a?.s || [])].sort()) === JSON.stringify([...(b?.p || [])].sort()) + JSON.stringify([...(b?.s || [])].sort());

/** Après avoir étiqueté un exercice : proposer les mêmes muscles aux exercices du même nom. */
export function proposerHomonymes(exo, apres) {
  const l = S.homonymes(exo).filter((x) => !memesMuscles(x.muscles, exo.muscles));
  if (!exo.muscles || !l.length) return apres();
  ouvrirFenetre(`
    <form>
      <h2>Même nom ailleurs</h2>
      <p>${l.length} autre${l.length > 1 ? 's' : ''} « ${esc(exo.nom)} » (dans tes splits ou tes exos) ${l.length > 1 ? "n'ont" : "n'a"} pas ces muscles.</p>
      <button class="btn btn-principal btn-large">Leur appliquer les mêmes muscles</button>
      <div class="actions-sec"><button type="button" class="lien" data-f="non">Non, seulement celui-ci</button></div>
    </form>`, () => {
    l.forEach((x) => { x.muscles = copieMuscles(exo.muscles); });
    S.enregistrer(); fermer(); toast(`Muscles appliqués à ${l.length} autre${l.length > 1 ? 's' : ''} exercice${l.length > 1 ? 's' : ''}`); apres();
  });
  couche.querySelector('[data-f="non"]').onclick = () => { fermer(); apres(); };
}

/** Décompte : « 24 séries » + puces par muscle (principal, + secondaire) + non étiquetées. */
export function blocVolume(exos, { titre = '', faites = null, musclesDe } = {}) {
  const v = seriesParMuscle(exos, { musclesDe });
  if (!v.total) return '';
  const f = faites ? seriesParMuscle(exos, { faites: true, musclesDe }) : null;
  const ordre = S.muscles().filter((m) => v.parMuscle.has(m.id)).map((m) => ({ m, ...v.parMuscle.get(m.id) }))
    .sort((a, b) => b.p - a.p || b.s - a.s);
  const val = (id, k) => (f ? `${f.parMuscle.get(id)?.[k] || 0}/` : '');
  return `<div class="volume">
    <p class="volume-total">${titre ? `<small>${titre}</small>` : ''}<b>${f ? `${f.total}/` : ''}${v.total}</b> série${v.total > 1 ? 's' : ''}${f ? ' faites' : ' au total'}</p>
    ${ordre.length ? `<div class="volume-muscles">${ordre.map((x) => `<span class="vm ${x.p ? '' : 'seul-sec'}"><span>${esc(x.m.nom)}</span><b>${x.p ? `${val(x.m.id, 'p')}${x.p}` : ''}</b>${x.s ? `<small>+${val(x.m.id, 's')}${x.s}</small>` : ''}</span>`).join('')}</div>` : ''}
    ${v.sansMuscle ? `<p class="volume-sans">${v.sansMuscle} série${v.sansMuscle > 1 ? 's' : ''} sans muscle indiqué</p>` : ''}
  </div>`;
}

/** Lien Google Maps de la salle : le bouton Salle de l'accueil l'ouvre directement. */
export function fenetreListeMuscles() {
  const l = S.muscles();
  const nb = new Map();
  for (const e of S.tousLesExos()) for (const id of [...(e.muscles?.p || []), ...(e.muscles?.s || [])]) nb.set(id, (nb.get(id) || 0) + 1);
  ouvrirFenetre(`
    <form>
      <h2>Muscles</h2>
      <p class="aide">Une seule liste pour toute l'appli : renommer un muscle le change partout. Le supprimer le retire des exercices qui l'utilisent.</p>
      <ul class="liste-cats">${l.map((m, k) => `
        <li data-id="${m.id}">
          <button type="button" class="cat-nom" data-f="renommer">${esc(m.nom)}</button>
          <button type="button" class="btn-icone petit" data-f="monter" ${k ? '' : 'disabled'} aria-label="Monter">${I.haut}</button>
          <button type="button" class="btn-icone petit" data-f="descendre" ${k < l.length - 1 ? '' : 'disabled'} aria-label="Descendre">${I.bas}</button>
          <button type="button" class="btn-icone petit" data-f="supprimer" aria-label="Supprimer${nb.get(m.id) ? ` (utilisé par ${nb.get(m.id)} exercices)` : ''}">${I.croix}</button>
        </li>`).join('')}</ul>
      <label class="champ"><span>Nouveau muscle</span><input name="nom" autocomplete="off" autocapitalize="sentences" placeholder="Psoas, grand rond…"></label>
      <button class="btn btn-principal btn-large">Ajouter</button>
    </form>`, (fd) => {
    const n = majuscule(fd.get('nom'));
    if (!n) return fermer();
    S.ajouterMuscle(n); fenetreListeMuscles();
  });
  couche.querySelector('.liste-cats').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-f]');
    if (!b) return;
    const id = b.closest('li').dataset.id;
    const m = l.find((x) => x.id === id);
    const k = l.indexOf(m);
    if (b.dataset.f === 'renommer') return fenetreNom('Muscle', m.nom, '', (n) => { m.nom = majuscule(n); S.enregistrer(); fenetreListeMuscles(); });
    if (b.dataset.f === 'monter' || b.dataset.f === 'descendre') {
      const j = k + (b.dataset.f === 'monter' ? -1 : 1);
      [l[k], l[j]] = [l[j], l[k]];
      S.enregistrer(); return fenetreListeMuscles();
    }
    if (b.dataset.f === 'supprimer') {
      if (!confirmerDeux(b)) return toast(nb.get(id) ? `Utilisé par ${nb.get(id)} exercice${nb.get(id) > 1 ? 's' : ''} : touche encore pour supprimer` : 'Touche encore pour supprimer');
      S.supprimerMuscle(id); fenetreListeMuscles();
    }
  });
}
