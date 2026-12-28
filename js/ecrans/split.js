// Écran : split.
import * as S from '../store.js';
import { MESURES, aujourdhui, duree, kg, texteSerie, uid } from '../calc.js';
import { reposDefaut } from '../ecrans/exos.js';
import { boutonConseils, brancherLiens, champConseils, lireLiens } from '../ecrans/liens.js';
import { blocVolume, brancherMuscles, champMuscles, lireMuscles, memesMuscles, proposerHomonymes } from '../ecrans/muscles.js';
import { choixMesure } from '../ecrans/seance.js';
import { I } from '../icones.js';
import { app, confirmerDeux, couche, esc, fermer, flottant, lireFacultatif, majuscule, num, ouvrirFenetre, stepper, toast, valChamp } from '../ui.js';

// --- Configuration : éditeur de split -----------------------------------------------

export function texteModele(e) {
  if (e.mesure === 'echauffement') return 'à cocher';
  if (!e.series.length) return 'aucune série';
  const t = e.series.map((x) => texteSerie(e, x));
  const pareil = t.every((x) => x === t[0]);
  return (pareil ? `${e.series.length} × ${t[0]}` : t.join(' · ')) + (e.mesure === 'pdc' && e.pct ? ` · ${kg(e.pct)} % du poids` : '') + (e.mesure === 'pdc' && e.assiste ? ' · assisté' : '');
}

export function vueSplit(p, sp) {
  flottant.innerHTML = '';
  app.innerHTML = `
    <header class="bandeau-tete seance" style="--c:${sp.couleur}">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <button class="bandeau-titre titre-modifiable" data-action="renommer-split" data-programme="${p.id}" data-split="${sp.id}">
          <small><span class="pastille-mini" style="--c:${sp.couleur}"></span>${esc(p.nom)} · modèle du split</small>
          <h1>${esc(sp.nom)} <span class="crayon">${I.crayon}</span></h1></button>
      </div>
    </header>
    <p class="aide centre">Les changements valent pour les prochaines séances, jamais pour les séances passées.</p>
    ${blocVolume(sp.blocs.flatMap((b) => b.exos))}

    <div class="blocs" data-liste="modele" data-programme="${p.id}" data-split="${sp.id}">
      ${sp.blocs.map((b) => `
        <article class="bloc" data-id="${b.id}">
          <div class="bloc-tete">
            <span class="poignee" data-glisser aria-label="Déplacer">${I.poignee}</span>
            <div class="bloc-titres">
              ${b.exos.map((e) => `
                <button class="modele-exo" data-action="modele-exo" data-programme="${p.id}" data-split="${sp.id}" data-bloc="${b.id}" data-exo="${e.id}">
                  <span class="exo-titre"><span class="exo-nom">${esc(e.nom)}</span>${boutonConseils(e)}${e.uni ? '<span class="etiquette">Unilatéral</span>' : ''}</span>
                  <small>${texteModele(e)}${e.mesure !== 'charge' ? ` · ${MESURES[e.mesure].toLowerCase()}` : ''}</small>
                </button>`).join('')}
            </div>
          </div>
          <div class="bloc-pied">
            <button data-action="modele-repos" data-programme="${p.id}" data-split="${sp.id}" data-bloc="${b.id}">${I.chrono} repos ${duree(b.repos)}</button>
            <button data-action="modele-enchainer" data-programme="${p.id}" data-split="${sp.id}" data-bloc="${b.id}" ${b.exos.length >= 4 ? 'disabled' : ''}>${I.plus} enchaîner</button>
            <button data-action="vers-idee" data-programme="${p.id}" data-split="${sp.id}" data-bloc="${b.id}">${I.ampoule} mes exos</button>
          </div>
        </article>`).join('')}
    </div>
    ${sp.blocs.length ? '' : '<p class="vide">Ajoute les exercices de ce split, dans l\'ordre où tu les fais.</p>'}
    <button class="ajout" data-action="modele-ajouter" data-programme="${p.id}" data-split="${sp.id}">${I.plus} Ajouter un exercice</button>
    <p class="aide centre">« Enchaîner » ajoute un exercice au même bloc (biset, superset, circuit).</p>

    <div class="pied"><button class="lien danger" data-action="supprimer-split" data-programme="${p.id}" data-split="${sp.id}">Supprimer ce split</button></div>`;
}

/** Split d'un programme terminé : on regarde, rien ne se lance ni ne se modifie. */
export function vueSplitLecture(p, sp) {
  flottant.innerHTML = '';
  app.innerHTML = `
    <header class="bandeau-tete seance" style="--c:${sp.couleur}">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small><span class="pastille-mini" style="--c:${sp.couleur}"></span>${esc(p.nom)} · en lecture</small><h1>${esc(sp.nom)}</h1></div>
      </div>
    </header>
    ${blocVolume(sp.blocs.flatMap((b) => b.exos))}
    <div class="blocs">${sp.blocs.map((b) => `<article class="bloc bloc-lecture"><div class="bloc-titres">${b.exos.map((e) => `
        <div class="modele-exo"><span class="exo-titre"><span class="exo-nom">${esc(e.nom)}</span>${boutonConseils(e, `data-action="conseils-lecture" data-programme="${p.id}" data-split="${sp.id}" data-exo="${e.id}"`)}${e.uni ? '<span class="etiquette">Unilatéral</span>' : ''}</span>
          <small>${texteModele(e)}${e.mesure !== 'charge' ? ` · ${MESURES[e.mesure].toLowerCase()}` : ''}</small></div>`).join('')}
        <small class="repos-lecture">${I.chrono} repos ${duree(b.repos)}</small></div></article>`).join('') || '<p class="vide">Ce split est vide.</p>'}</div>`;
  window.scrollTo(0, 0);
}

// Nouvelle série du modèle : vide par défaut (valeur facultative, à saisir en séance).
function valeursParDefaut() {
  return {};
}

/** Pourcentage du poids du corps soulevé : valeurs de départ courantes, à ajuster. */
export function pctSuggere(nom) {
  const n = String(nom || '').toLowerCase();
  if (/pomp|push/.test(n)) return 70;
  if (/dip/.test(n)) return 92;
  if (/traction|pull.?up|chin/.test(n)) return 95;
  if (/lombaire|hyperext|extension du dos/.test(n)) return 50;
  return null;
}

export function champPct(e) {
  const poids = S.poidsAu(aujourdhui());
  return `<label class="ligne-mesure"><span>Part du poids du corps soulevée<small class="aide-pct">${poids ? `ta dernière pesée : ${kg(poids)} kg` : 'aucune pesée : ajoute ton poids dans Mensurations'}</small></span>
    <span class="mini-champ"><input name="pct" inputmode="decimal" value="${e.pct ?? pctSuggere(e.nom) ?? ''}" placeholder="—"><span>%</span></span></label>
    <p class="aide">Ex. pompes ≈ 70 %, dips ≈ 92 %, tractions ≈ 95 %. Vide = compté en répétitions. Le lest (+ kg) se règle par série.</p>
    <label class="interrupteur"><input type="checkbox" name="assiste" ${e.assiste ? 'checked' : ''}><span></span>Avec assistance</label>
    <p class="aide">Machine à contrepoids, élastique d'aide : la charge réglée se retranche (poids × % − assistance). Plus d'assistance = plus facile, une dégressive monte l'assistance.</p>`;
}

// --- Dégressives : paliers d'une série (charge, ou lest pour le poids du corps) ---------

export function lignePalier(mesure, p = {}, boutons = false) {
  if (boutons) return lignePalierBoutons(mesure, p);
  return `<div class="ligne-palier" data-palier>
    <span class="fleche">↘</span>
    ${mesure === 'pdc'
      ? `<label class="mini-champ"><input name="p-reps" inputmode="numeric" value="${valChamp(p.reps)}" placeholder="–"><span>reps</span></label>
         <label class="mini-champ lest"><span class="signe-lest"></span><input name="p-lest" inputmode="decimal" value="${p.lest ? valChamp(p.lest) : ''}" placeholder="0"><span>kg</span></label>`
      : `<label class="mini-champ"><input name="p-kg" inputmode="decimal" value="${valChamp(p.kg)}" placeholder="–"><span>kg</span></label>
         <label class="mini-champ"><input name="p-reps" inputmode="numeric" value="${valChamp(p.reps)}" placeholder="–"><span>reps</span></label>`}
    <button type="button" class="btn-icone petit" data-f="retirer-palier" aria-label="Retirer cette dégressive">${I.croix}</button>
  </div>`;
}

/** En séance : chaque palier a ses boutons − / + (charge ±2,5, reps ±1), le clavier reste possible. */
function lignePalierBoutons(mesure, p = {}) {
  const mini = (nom, val, pas, unite, signe = '') => `<span class="mini-stepper">
      <button type="button" class="btn-icone petit" data-pas="-${pas}" data-champ="${nom}" aria-label="Moins">${I.moins}</button>
      <label>${signe}<input name="${nom}" inputmode="decimal" value="${val == null ? '' : valChamp(val)}" placeholder="–" autocomplete="off"><span>${unite}</span></label>
      <button type="button" class="btn-icone petit" data-pas="${pas}" data-champ="${nom}" aria-label="Plus">${I.plus}</button>
    </span>`;
  return `<div class="ligne-palier boutons" data-palier>
    <span class="fleche">↘</span>
    ${mesure === 'pdc'
      ? `${mini('p-reps', p.reps, 1, 'reps')}${mini('p-lest', p.lest || 0, 2.5, 'kg', '<span class="signe-lest"></span>')}`
      : `${mini('p-kg', p.kg, 2.5, 'kg')}${mini('p-reps', p.reps, 1, 'reps')}`}
    <button type="button" class="btn-icone petit" data-f="retirer-palier" aria-label="Retirer cette dégressive">${I.croix}</button>
  </div>`;
}

export function lirePaliers(conteneur, mesure) {
  if (!conteneur) return [];
  return [...conteneur.querySelectorAll('[data-palier]')].map((l) => {
    const v = (n) => l.querySelector(`[name="${n}"]`)?.value;
    return mesure === 'pdc'
      ? { reps: lireFacultatif(v('p-reps'), true), lest: Math.max(0, num(v('p-lest') || 0)) }
      : { kg: lireFacultatif(v('p-kg')), reps: lireFacultatif(v('p-reps'), true) };
  }).filter((x) => x.kg != null || x.reps != null || x.lest);
}

/** Ajoute un palier : charge proposée = celle du palier précédent, sinon celle de la série. */
export function ajouterPalier(conteneur, mesure, chargeSerie) {
  const derniers = lirePaliers(conteneur, mesure);
  const prec = derniers[derniers.length - 1];
  const p = mesure === 'pdc' ? { lest: prec?.lest ?? 0 } : { kg: prec?.kg ?? chargeSerie ?? null };
  conteneur.insertAdjacentHTML('beforeend', lignePalier(mesure, p, conteneur.dataset.boutons === '1'));
  conteneur.querySelector('[data-palier]:last-child input')?.focus();
}

function lignesSeries(mesure, series) {
  if (mesure === 'echauffement') return '';
  const deg = mesure === 'charge' || mesure === 'pdc';
  return series.map((x, i) => `
    <div class="groupe-serie" data-ligne>
    <div class="ligne-modele">
      <span class="serie-num">${i + 1}</span>
      ${mesure === 'charge' ? `<label class="mini-champ"><input name="kg" inputmode="decimal" value="${valChamp(x.kg)}" placeholder="–"><span>kg</span></label>` : ''}
      ${mesure === 'cardio' ? `<label class="mini-champ"><input name="min" inputmode="decimal" value="${valChamp(x.min)}" placeholder="–"><span>min</span></label>`
        : mesure === 'temps' ? `<label class="mini-champ"><input name="sec" inputmode="numeric" value="${valChamp(x.sec)}" placeholder="–"><span>s</span></label>`
        : `<label class="mini-champ"><input name="reps" inputmode="numeric" value="${valChamp(x.reps)}" placeholder="–"><span>reps</span></label>`}
      ${mesure === 'pdc' ? `<label class="mini-champ lest"><span class="signe-lest"></span><input name="lest" inputmode="decimal" value="${x.lest ? String(x.lest).replace('.', ',') : ''}" placeholder="0"><span>kg</span></label>` : ''}
      ${deg ? '<button type="button" class="btn-icone petit degr" data-f="ajouter-palier" aria-label="Ajouter une dégressive">↘</button>' : ''}
      <button type="button" class="btn-icone petit" data-f="retirer-ligne" aria-label="Retirer la série">${I.croix}</button>
    </div>
    <div data-paliers>${deg ? (x.paliers || []).map((p) => lignePalier(mesure, p)).join('') : ''}</div>
    </div>`).join('');
}

function lireLignes(form, mesure) {
  if (mesure === 'echauffement') return [{}];
  return [...form.querySelectorAll('[data-ligne]')].map((l) => {
    const v = (n) => l.querySelector(`.ligne-modele [name="${n}"]`)?.value;
    const paliers = lirePaliers(l.querySelector('[data-paliers]'), mesure);
    const avecPaliers = (o) => (paliers.length ? { ...o, paliers } : o);
    if (mesure === 'temps') return { sec: lireFacultatif(v('sec'), true) };
    if (mesure === 'cardio') return { min: lireFacultatif(v('min')) };
    if (mesure === 'pdc') return avecPaliers({ reps: lireFacultatif(v('reps'), true), lest: Math.max(0, num(v('lest') || 0)) });
    return avecPaliers({ kg: lireFacultatif(v('kg')), reps: lireFacultatif(v('reps'), true) });
  });
}

/** Fenêtre d'un exercice du modèle. bloc null = nouvel exercice dans un nouveau bloc. */
/** Contexte d'édition d'un modèle : un split, ou une idée de la base. */
export const cxSplit = (p, sp) => ({ porteur: sp, rafraichir: () => vueSplit(p, sp), propager: true });

export function fenetreModeleExo(cx, bloc, exo) {
  const nouveau = !exo;
  const e = exo || { nom: '', mesure: 'charge', uni: false, note: '', series: [valeursParDefaut('charge'), valeursParDefaut('charge'), valeursParDefaut('charge')] };
  ouvrirFenetre(`
    <form>
      <h2>${nouveau ? (cx.titreNouveau || (bloc ? 'Enchaîner un exercice' : 'Nouvel exercice')) : (cx.titre || 'Exercice du modèle')}</h2>
      <label class="champ"><span>Nom</span><input name="nom" value="${esc(e.nom)}" required autocomplete="off" autocapitalize="sentences" placeholder="Squat"></label>
      ${choixMesure(e.mesure)}
      <label class="interrupteur"><input type="checkbox" name="uni" ${e.uni ? 'checked' : ''}><span></span>Unilatéral (valeurs par côté)</label>
      <div data-pct ${e.mesure === 'pdc' ? '' : 'hidden'}>${champPct(e)}</div>
      <div data-series ${e.mesure === 'echauffement' ? 'hidden' : ''}>
        <p class="titre-choix">${e.mesure === 'cardio' ? 'Durée prévue (plusieurs lignes pour un fractionné)' : 'Séries prévues'} <small>valeurs facultatives</small></p>
        <div data-lignes>${lignesSeries(e.mesure, e.series)}</div>
        <button type="button" class="lien" data-f="ajouter-ligne">${I.plus} ${e.mesure === 'cardio' ? 'segment' : 'série'}</button>
      </div>
      <p class="aide" data-aide-echauffement ${e.mesure === 'echauffement' ? '' : 'hidden'}>Un échauffement se coche simplement en séance : pas de séries, pas de repos, pas de stats.</p>
      ${champMuscles(e.muscles)}
      ${champConseils(e, 'Tempo 3-1-1, bras opposé en tension, demi-reps en fin de série… Une adresse collée ici devient un lien.')}
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouveau ? '' : `<div class="actions-sec retrait"><label class="champ"><span>Pourquoi le retirer ? <small>facultatif, gardé dans les stats</small></span><input name="noteRetrait" maxlength="200" placeholder="Remplacé par l'écarté poulie haute…" autocomplete="off"></label><button type="button" class="lien danger" data-f="supprimer">Supprimer cet exercice</button></div>`}
    </form>`, (fd, form) => {
    const mesure = fd.get('mesure');
    const pctTxt = String(fd.get('pct') || '').trim();
    const pct = mesure === 'pdc' && pctTxt ? Math.min(200, Math.max(1, num(pctTxt))) : null;
    const donnees = { nom: majuscule(fd.get('nom')), mesure, uni: fd.get('uni') === 'on', note: fd.get('note').trim(), series: lireLignes(form, mesure), pct, assiste: mesure === 'pdc' && fd.get('assiste') === 'on', liens: lireLiens(form), muscles: lireMuscles(form) };
    if (cx.propager && !nouveau && pct !== (exo.pct ?? null) && mesure === 'pdc') {
      const n = S.propagerPct(exo.id, pct);
      if (n) setTimeout(() => toast(`Pourcentage appliqué aussi à ${n} séance${n > 1 ? 's' : ''} déjà faite${n > 1 ? 's' : ''}`), 50);
    }
    let cible = exo;
    const avant = exo?.muscles;
    if (nouveau) {
      cible = { id: uid('e'), ...donnees };
      if (bloc) bloc.exos.push(cible);
      else cx.porteur.blocs.push({ id: uid('b'), repos: reposDefaut(cible), exos: [cible] });
    } else { Object.assign(exo, donnees); if (!donnees.muscles) delete exo.muscles; }
    S.enregistrer(); fermer();
    if (cible.muscles && !memesMuscles(avant, cible.muscles)) return proposerHomonymes(cible, cx.rafraichir);
    cx.rafraichir();
  });
  const form = couche.querySelector('form');
  brancherLiens(form);
  brancherMuscles(form);
  const zone = form.querySelector('[data-lignes]');
  const renumeroter = () => zone.querySelectorAll('[data-ligne] .serie-num').forEach((n, i) => { n.textContent = i + 1; });
  form.querySelector('[data-f="ajouter-ligne"]').onclick = () => {
    const mesure = form.elements.mesure.value;
    const actuelles = lireLignes(form, mesure);
    const derniere = actuelles[actuelles.length - 1] || valeursParDefaut(mesure);
    zone.insertAdjacentHTML('beforeend', lignesSeries(mesure, [derniere]));
    renumeroter();
  };
  zone.addEventListener('click', (ev) => {
    const r = ev.target.closest('[data-f="retirer-ligne"]');
    if (r) { r.closest('[data-ligne]').remove(); renumeroter(); return; }
    const ap = ev.target.closest('[data-f="ajouter-palier"]');
    if (ap) {
      const g = ap.closest('[data-ligne]');
      ajouterPalier(g.querySelector('[data-paliers]'), form.elements.mesure.value, lireFacultatif(g.querySelector('.ligne-modele [name="kg"]')?.value));
      return;
    }
    const rp = ev.target.closest('[data-f="retirer-palier"]');
    if (rp) rp.closest('[data-palier]').remove();
  });
  form.elements.mesure.addEventListener('change', () => {
    const mesure = form.elements.mesure.value;
    form.querySelector('[data-pct]').hidden = mesure !== 'pdc';
    form.querySelector('[data-series]').hidden = mesure === 'echauffement';
    form.querySelector('[data-aide-echauffement]').hidden = mesure !== 'echauffement';
    form.querySelector('[data-series] .titre-choix').textContent = mesure === 'cardio' ? 'Durée prévue (plusieurs lignes pour un fractionné)' : 'Séries prévues';
    if (mesure === 'pdc' && !form.elements.pct.value) form.elements.pct.value = pctSuggere(form.elements.nom.value) ?? '';
    const n = zone.querySelectorAll('[data-ligne]').length || 3;
    zone.innerHTML = lignesSeries(mesure, Array.from({ length: mesure === 'cardio' ? 1 : n }, () => valeursParDefaut(mesure)));
  });
  const sup = form.querySelector('[data-f="supprimer"]');
  if (sup) sup.onclick = () => {
    if (!confirmerDeux(sup)) return;
    // Trace pour les stats : l'exercice garde son historique, avec la date et la raison du retrait.
    if (cx.propager) { const t = form.elements.noteRetrait?.value.trim(); (cx.porteur.retires ||= []).push({ id: exo.id, nom: exo.nom, le: aujourdhui(), ...(t ? { note: majuscule(t) } : {}) }); }
    bloc.exos = bloc.exos.filter((x) => x.id !== exo.id);
    if (!bloc.exos.length) cx.porteur.blocs = cx.porteur.blocs.filter((x) => x.id !== bloc.id);
    S.enregistrer(); fermer(); cx.rafraichir();
  };
  if (nouveau) setTimeout(() => form.elements.nom.focus(), 60);
}

export function fenetreModeleRepos(cx, bloc) {
  ouvrirFenetre(`
    <form>
      <h2>Repos prévu</h2>
      <p class="aide">Entre deux séries${bloc.exos.length > 1 ? ' (ou deux tours)' : ''} de ce bloc.</p>
      ${stepper('repos', 'Secondes', bloc.repos, 10, 's')}
      <p class="aide centre" data-lisible>${duree(bloc.repos)}</p>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    bloc.repos = Math.max(0, Math.round(num(fd.get('repos'))));
    S.enregistrer(); fermer(); cx.rafraichir();
  });
  const champ = couche.querySelector('[name=repos]');
  const lisible = couche.querySelector('[data-lisible]');
  const maj = () => { lisible.textContent = duree(num(champ.value)); };
  champ.addEventListener('input', maj);
  couche.querySelector('form').addEventListener('click', () => setTimeout(maj, 0));
}
