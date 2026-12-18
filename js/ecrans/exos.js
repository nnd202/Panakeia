// Écran : exos.
import * as S from '../store.js';
import { MESURES, aujourdhui, copieMuscles, dateCourte, duree, uid } from '../calc.js';
import { copieLiens, pastilleLiens } from '../ecrans/liens.js';
import { fenetreModeleExo, texteModele } from '../ecrans/split.js';
import { I } from '../icones.js';
import { actions, aller, app, confirmerDeux, couche, esc, fenetreNom, fermer, flottant, majuscule, ouvrirFenetre, sansAccents, toast } from '../ui.js';

// --- Base d'idées d'exercices -----------------------------------------------------
// Une idée = un bloc (1 à 4 exercices) rangé à part, avec une catégorie et un matériel facultatifs.
// Piocher une idée en recopie les exercices : l'idée et les programmes ne s'influencent jamais.

export const filtreIdees = { cat: 'toutes', q: '' };
export const nomIdee = (i) => i.nom || i.exos.map((e) => e.nom).join(' + ') || 'Exo sans nom';
export const reposDefaut = (ex) => (['cardio', 'echauffement'].includes(ex.mesure) ? 0 : 90);

function copieExo(e) {
  return {
    id: uid('e'), nom: e.nom, mesure: e.mesure, uni: !!e.uni, note: e.note || '', pct: e.pct ?? null, assiste: !!e.assiste,
    liens: copieLiens(e.liens),
    muscles: copieMuscles(e.muscles),
    series: (e.series || []).map((x) => ({ ...(x.prevu || x), paliers: (x.paliers || x.prevu?.paliers)?.map((p) => ({ ...p })) })).map(({ fait, faitA, saute, prevu, ...v }) => v),
  };
}

export function cxIdee(idee) {
  const nouvelle = !S.idee(idee.id);
  return {
    porteur: { get blocs() { return idee.exos.length ? [idee] : []; }, set blocs(v) { if (!v.includes(idee)) idee.exos = []; } },
    titreNouveau: nouvelle ? 'Nouvel exo' : null,
    titre: 'Exercice de mes exos',
    rafraichir: () => {
      if (!idee.exos.length) { if (!nouvelle) { S.supprimerIdee(idee.id); toast('Exo supprimé'); } return aller('#/idees'); }
      if (nouvelle && !S.idee(idee.id)) {
        idee.repos = reposDefaut(idee.exos[0]);
        S.ajouterIdee(idee);
        return aller(`#/idee/${idee.id}`);
      }
      vueIdee(idee);
    },
  };
}

export function nouvelleIdee() {
  const cat = filtreIdees.cat !== 'toutes' && filtreIdees.cat !== 'sans' ? filtreIdees.cat : null;
  const idee = { id: uid('i'), nom: null, categorie: cat, materiel: '', repos: 90, exos: [] };
  fenetreModeleExo(cxIdee(idee), idee, null);
}

export function carteIdees() {
  const { liste, notes } = S.idees();
  return `<button class="carte-idees" data-action="idees">
    <span class="icone-idees">${I.ampoule}</span>
    <span class="texte-idees"><strong>Mes exos</strong><small>${liste.length || notes.length ? [liste.length ? `${liste.length} exo${liste.length > 1 ? 's' : ''}` : '', notes.length ? `${notes.length} note${notes.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') : 'Tes exercices à piocher'}</small></span>
    <span class="chevron-droit">${I.droite}</span>
  </button>`;
}

function resumeIdee(i) {
  const n = i.exos.length;
  const quoi = n > 1 ? `${n} exercices` : (i.exos[0] ? texteModele(i.exos[0]) + (i.exos[0].mesure !== 'charge' ? ` · ${MESURES[i.exos[0].mesure].toLowerCase()}` : '') : '');
  return [quoi, i.materiel].filter(Boolean).map(esc).join(' · ');
}

/** Notes en vrac : affichées en tête (catégorie « Toutes » ou « Notes »), filtrées par la recherche. */
function listeNotes({ q = '', cat = 'toutes' } = {}) {
  if (cat !== 'toutes' && cat !== 'notes') return '';
  const qq = sansAccents(q).trim();
  const l = S.idees().notes.filter((n) => !qq || sansAccents(n.texte).includes(qq));
  if (!l.length) return cat === 'notes' ? '<p class="vide">Aucune note ne correspond.</p>' : '';
  return `<h3 class="titre-section">Notes</h3>
    <div class="notes-exos">${l.map((n) => `<button class="note-exo" data-action="editer-note" data-id="${n.id}">
      <span class="ne-texte">${esc(n.texte)}</span>
      <small>${dateCourte(n.maj || n.date)}${n.maj && n.maj !== n.date ? ' · modifiée' : ''}</small></button>`).join('')}</div>`;
}

export function fenetreNote(n) {
  const nouvelle = !n;
  ouvrirFenetre(`
    <form>
      <h2>${nouvelle ? 'Nouvelle note' : 'Note'}</h2>
      <label class="champ"><textarea name="texte" rows="6" autocapitalize="sentences" placeholder="Une réflexion sur un exo, une façon de le faire, une piste à tester…">${esc(n?.texte || '')}</textarea></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouvelle ? '' : `<p class="aide centre">Écrite le ${dateCourte(n.date, true)}</p><div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cette note</button></div>`}
    </form>`, (fd) => {
    const texte = String(fd.get('texte') || '').trim();
    if (!texte) return toast('La note est vide');
    S.enregistrerNote(nouvelle ? { id: uid('n'), texte, date: aujourdhui() } : { ...n, texte, maj: aujourdhui() });
    fermer(); vueIdees();
  });
  const t = couche.querySelector('textarea');
  if (nouvelle) setTimeout(() => t.focus(), 50);
  const sp = couche.querySelector('[data-f="supprimer"]');
  if (sp) sp.onclick = () => { if (!confirmerDeux(sp)) return; S.supprimerNote(n.id); fermer(); toast('Note supprimée'); vueIdees(); };
}

/** Liste des idées filtrée (recherche + catégorie), groupée par catégorie dans l'ordre choisi. */
function listeIdees({ q = '', cat = 'toutes', choisir = false, max = 4 } = {}) {
  const { categories, liste } = S.idees();
  const qq = sansAccents(q).trim();
  const ok = (i) => (!qq || sansAccents([nomIdee(i), i.materiel, ...i.exos.map((e) => e.nom)].join(' ')).includes(qq))
    && (cat === 'toutes' || (cat === 'sans' ? !categories.some((c) => c.id === i.categorie) : i.categorie === cat));
  const groupes = [...categories.map((c) => ({ nom: c.nom, items: liste.filter((i) => i.categorie === c.id) })),
    { nom: 'Sans catégorie', items: liste.filter((i) => !categories.some((c) => c.id === i.categorie)) }]
    .map((g) => ({ ...g, items: g.items.filter(ok).sort((a, b) => nomIdee(a).localeCompare(nomIdee(b), 'fr')) })).filter((g) => g.items.length);
  if (!groupes.length) return S.idees().notes.length && !qq ? '' : `<p class="vide">${liste.length ? 'Aucun exo ne correspond.' : 'Aucun exo pour l\'instant.'}</p>`;
  return groupes.map((g) => `
    <h3 class="titre-section">${esc(g.nom)}</h3>
    <ul class="pool idees">${g.items.map((i) => {
      const trop = choisir && i.exos.length > max;
      return `<li><button class="idee ${trop ? 'trop' : ''}" ${choisir ? `type="button" data-f="choisir" data-id="${i.id}"` : `data-action="ouvrir-idee" data-id="${i.id}"`} ${trop ? 'disabled' : ''}>
        <span class="idee-texte"><strong>${esc(nomIdee(i))}${i.exos.some((e) => e.liens?.length) ? pastilleLiens(i.exos.find((e) => e.liens?.length)) : ''}</strong>
        <small>${trop ? `${i.exos.length} exercices : maximum ${max} ici` : resumeIdee(i)}</small></span>
        ${choisir ? (trop ? '' : `<span class="ajout-idee">${I.plus}</span>`) : `<span class="chevron-droit">${I.droite}</span>`}
      </button></li>`;
    }).join('')}</ul>`).join('');
}

function pucesCategories(cat, attr, avecNotes = false) {
  const { categories, liste, notes } = S.idees();
  const sans = liste.some((i) => !categories.some((c) => c.id === i.categorie));
  const l = [['toutes', 'Toutes'], ...(avecNotes && notes.length ? [['notes', 'Notes']] : []), ...categories.map((c) => [c.id, c.nom]), ...(sans && categories.length ? [['sans', 'Sans catégorie']] : [])];
  return l.length > 1 ? `<div class="choix defile">${l.map(([id, n]) => `<button type="button" class="puce ${id === cat ? 'choisi' : ''}" ${attr}="${id}" data-cat="${id}">${esc(n)}</button>`).join('')}</div>` : '';
}

export function vueIdees() {
  flottant.innerHTML = '';
  const { liste, notes } = S.idees();
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${[liste.length || !notes.length ? `${liste.length} exo${liste.length > 1 ? 's' : ''}` : '', notes.length ? `${notes.length} note${notes.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}</small><h1>Mes exos</h1></div>
      </div>
      ${actions([['nouvelle-idee', 'plus', 'Nouvel exo'], ['nouvelle-note', 'crayon', 'Note'], ['categories-idees', 'reglages', 'Catégories']])}
    </header>
    ${liste.length || notes.length ? `<label class="recherche">${I.loupe || ''}<input type="search" data-recherche placeholder="Chercher un exo, une machine, une note…" value="${esc(filtreIdees.q)}" autocomplete="off"></label>` : ''}
    ${pucesCategories(filtreIdees.cat, 'data-action="filtre-idees"', true)}
    <div data-liste-idees>${listeNotes(filtreIdees)}${filtreIdees.cat === 'notes' ? '' : listeIdees(filtreIdees)}</div>
    ${liste.length ? '' : '<p class="aide centre">Ajoute un exercice seul ou un enchaînement tout prêt. Depuis un split, le bouton « mes exos » d\'un bloc l\'envoie aussi ici. Pour une réflexion en vrac, écris une note.</p>'}`;
  const r = app.querySelector('[data-recherche]');
  if (r) r.addEventListener('input', () => { filtreIdees.q = r.value; app.querySelector('[data-liste-idees]').innerHTML = listeNotes(filtreIdees) + (filtreIdees.cat === 'notes' ? '' : listeIdees(filtreIdees)); });
  window.scrollTo(0, 0);
}

export function vueIdee(idee) {
  flottant.innerHTML = '';
  const cat = S.idees().categories.find((c) => c.id === idee.categorie);
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <button class="bandeau-titre titre-modifiable" data-action="renommer-idee" data-id="${idee.id}">
          <small>Mes exos${cat ? ` · ${esc(cat.nom)}` : ''}</small>
          <h1>${esc(nomIdee(idee))} <span class="crayon">${I.crayon}</span></h1></button>
      </div>
    </header>
    <ul class="pool"><li><button class="split ligne-prog" data-action="infos-idee" data-id="${idee.id}" style="--c:var(--b)">
      <span class="split-texte"><strong>${cat ? esc(cat.nom) : 'Sans catégorie'}</strong><small>${idee.materiel ? `Matériel : ${esc(idee.materiel)}` : 'Matériel : non précisé'}</small></span>
      <span class="chevron-droit">${I.droite}</span>
    </button></li></ul>
    <div class="blocs">
      <article class="bloc bloc-idee">
        <div class="bloc-tete"><div class="bloc-titres">
          ${idee.exos.map((e) => `
            <button class="modele-exo" data-action="idee-exo" data-id="${idee.id}" data-exo="${e.id}">
              <span class="exo-titre"><span class="exo-nom">${esc(e.nom)}</span>${pastilleLiens(e)}${e.uni ? '<span class="etiquette">Unilatéral</span>' : ''}</span>
              <small>${texteModele(e)}${e.mesure !== 'charge' ? ` · ${MESURES[e.mesure].toLowerCase()}` : ''}</small>
              ${e.note ? `<small class="exo-note">${esc(e.note)}</small>` : ''}
            </button>`).join('')}
        </div></div>
        <div class="bloc-pied">
          <button data-action="idee-repos" data-id="${idee.id}">${I.chrono} repos ${duree(idee.repos)}</button>
          <button data-action="idee-enchainer" data-id="${idee.id}" ${idee.exos.length >= 4 ? 'disabled' : ''}>${I.plus} enchaîner</button>
        </div>
      </article>
    </div>
    <p class="aide centre">Piocher cet exo dans un split en recopie les exercices : le modifier ici ne change pas tes programmes.</p>
    <div class="pied"><button class="lien danger" data-action="supprimer-idee" data-id="${idee.id}">Supprimer cet exo</button></div>`;
  window.scrollTo(0, 0);
}

/** Catégorie (puces + nouvelle) et matériel (avec suggestions) d'une idée. */
function champsClassement(categorie, materiel) {
  const { categories, liste } = S.idees();
  const materiels = [...new Set(liste.map((i) => i.materiel).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  return `
    <p class="titre-choix">Catégorie</p>
    <div class="choix" data-groupe>
      <input type="hidden" name="categorie" value="${categorie || ''}">
      <button type="button" class="puce ${!categorie ? 'choisi' : ''}" data-choix="">Aucune</button>
      ${categories.map((c) => `<button type="button" class="puce ${c.id === categorie ? 'choisi' : ''}" data-choix="${c.id}">${esc(c.nom)}</button>`).join('')}
    </div>
    <label class="champ"><span>Ou nouvelle catégorie</span><input name="nouvelleCat" autocomplete="off" autocapitalize="sentences" placeholder="Boxe, Jambes, Mobilité…"></label>
    <label class="champ"><span>Matériel <small>facultatif</small></span><input name="materiel" list="materiels" autocomplete="off" autocapitalize="sentences" value="${esc(materiel || '')}" placeholder="Machine abductor, élastique…"></label>
    <datalist id="materiels">${materiels.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>`;
}

function lireClassement(fd) {
  const n = majuscule(fd.get('nouvelleCat'));
  return { categorie: n ? S.categorieIdee(n).id : (fd.get('categorie') || null), materiel: majuscule(fd.get('materiel')) };
}

export function fenetreInfosIdee(idee) {
  ouvrirFenetre(`
    <form>
      <h2>Classement</h2>
      ${champsClassement(idee.categorie, idee.materiel)}
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => { Object.assign(idee, lireClassement(fd)); S.enregistrer(); fermer(); vueIdee(idee); });
}

/** Bloc d'un split → nouvelle idée (copie). */
export function fenetreVersIdee(bloc) {
  const proposition = bloc.exos.map((e) => e.nom).join(' + ');
  ouvrirFenetre(`
    <form>
      <h2>Enregistrer dans mes exos</h2>
      <p class="aide">${esc(proposition)} · une copie : modifier l'un ne changera pas l'autre.</p>
      <label class="champ"><span>Nom <small>facultatif</small></span><input name="nom" autocomplete="off" autocapitalize="sentences" placeholder="${esc(proposition)}"></label>
      ${champsClassement(filtreIdees.cat !== 'toutes' && filtreIdees.cat !== 'sans' ? filtreIdees.cat : null, '')}
      <button class="btn btn-principal btn-large">Enregistrer dans mes exos</button>
    </form>`, (fd) => {
    S.ajouterIdee({ id: uid('i'), nom: majuscule(fd.get('nom')) || null, ...lireClassement(fd), repos: bloc.repos, exos: bloc.exos.map(copieExo) });
    fermer(); toast('Ajouté à tes exos');
  });
}

/** « + Exercice » ou « Enchaîner » : saisir un nouvel exercice ou piocher dans les idées. */
export function ajouterAuModele(cx, bloc) {
  const max = 4 - (bloc ? bloc.exos.length : 0);
  if (!S.idees().liste.length) return fenetreModeleExo(cx, bloc, null);
  const etatPioche = { q: '', cat: 'toutes', choisir: true, max };
  ouvrirFenetre(`
    <div class="pioche">
      <h2>${bloc ? 'Enchaîner' : 'Ajouter un exercice'}</h2>
      <button type="button" class="btn btn-large" data-f="nouveau">${I.crayon} Saisir un nouvel exercice</button>
      <p class="titre-choix">…ou piocher dans mes exos${bloc ? ` <small>${max} place${max > 1 ? 's' : ''} dans ce bloc</small>` : ''}</p>
      <label class="recherche"><input type="search" data-recherche placeholder="Chercher…" autocomplete="off"></label>
      ${pucesCategories('toutes', 'data-f="cat"')}
      <div data-liste-idees>${listeIdees(etatPioche)}</div>
    </div>`);
  const z = couche.querySelector('.pioche');
  const maj = () => { z.querySelector('[data-liste-idees]').innerHTML = listeIdees(etatPioche); };
  z.querySelector('[data-recherche]').addEventListener('input', (ev) => { etatPioche.q = ev.target.value; maj(); });
  z.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-f="nouveau"]')) return fenetreModeleExo(cx, bloc, null);
    const c = ev.target.closest('[data-f="cat"]');
    if (c) { etatPioche.cat = c.dataset.cat; z.querySelectorAll('[data-f="cat"]').forEach((b) => b.classList.toggle('choisi', b === c)); return maj(); }
    const ch = ev.target.closest('[data-f="choisir"]');
    if (!ch || ch.disabled) return;
    const idee = S.idee(ch.dataset.id);
    const copies = idee.exos.map(copieExo);
    if (bloc) bloc.exos.push(...copies);
    else cx.porteur.blocs.push({ id: uid('b'), repos: idee.repos ?? reposDefaut(copies[0]), exos: copies });
    S.enregistrer(); fermer(); cx.rafraichir();
    toast(`${nomIdee(idee)} ajouté`);
  });
}

export function fenetreCategories() {
  const { categories, liste } = S.idees();
  const nb = (id) => liste.filter((i) => i.categorie === id).length;
  ouvrirFenetre(`
    <form>
      <h2>Catégories</h2>
      <p class="aide">L'ordre ici est celui de la page des idées. Supprimer une catégorie garde ses idées, sans catégorie.</p>
      <ul class="liste-cats">${categories.map((c, k) => `
        <li data-id="${c.id}">
          <button type="button" class="cat-nom" data-f="renommer">${esc(c.nom)} <small>${nb(c.id)}</small></button>
          <button type="button" class="btn-icone petit" data-f="monter" ${k ? '' : 'disabled'} aria-label="Monter">${I.haut}</button>
          <button type="button" class="btn-icone petit" data-f="descendre" ${k < categories.length - 1 ? '' : 'disabled'} aria-label="Descendre">${I.bas}</button>
          <button type="button" class="btn-icone petit" data-f="supprimer" aria-label="Supprimer">${I.croix}</button>
        </li>`).join('') || '<li class="vide">Aucune catégorie.</li>'}</ul>
      <label class="champ"><span>Nouvelle catégorie</span><input name="nom" autocomplete="off" autocapitalize="sentences" placeholder="Jambes, Pecs, Boxe…"></label>
      <button class="btn btn-principal btn-large">Ajouter</button>
    </form>`, (fd) => {
    const n = majuscule(fd.get('nom'));
    if (!n) return fermer();
    S.categorieIdee(n); fenetreCategories(); vueIdeesSiOuverte();
  });
  couche.querySelector('.liste-cats').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-f]');
    if (!b) return;
    const id = b.closest('li').dataset.id;
    const c = categories.find((x) => x.id === id);
    const k = categories.indexOf(c);
    if (b.dataset.f === 'renommer') return fenetreNom('Catégorie', c.nom, '', (n) => { c.nom = majuscule(n); S.enregistrer(); fenetreCategories(); vueIdeesSiOuverte(); });
    if (b.dataset.f === 'monter' || b.dataset.f === 'descendre') {
      const j = k + (b.dataset.f === 'monter' ? -1 : 1);
      [categories[k], categories[j]] = [categories[j], categories[k]];
    }
    if (b.dataset.f === 'supprimer') {
      if (!confirmerDeux(b)) return;
      S.supprimerCategorie(id);
      if (filtreIdees.cat === id) filtreIdees.cat = 'toutes';
    }
    S.enregistrer(); fenetreCategories(); vueIdeesSiOuverte();
  });
}

const vueIdeesSiOuverte = () => { if (location.hash === '#/idees') vueIdees(); };
