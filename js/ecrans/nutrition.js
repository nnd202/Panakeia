// Écran : nutrition.
import * as N from '../nutriments.js';
import * as R from '../routine.js';
import { carteRoutine, cartesRoutineNutriment, jaugesTuiles } from '../ecrans/routine.js';
import { I } from '../icones.js';
import { app, esc, flottant, nombreFr, sansAccents } from '../ui.js';

// --- Guide des nutriments ---------------------------------------------------------------
// Contenu en lecture seule (js/nutriments.js). Tuiles façon tableau périodique, une couleur par famille.

export const filtreNutrition = { famille: 'tout', q: '' };
const texteBesoin = (b) => b.texte || `${nombreFr(b.valeur)} ${b.unite} par jour`;

export function carteNutrition() {
  return `<button class="carte-idees carte-nutrition" data-action="nutrition">
    <span class="icone-idees">${I.feuille}</span>
    <span class="texte-idees"><strong>Nutrition</strong><small>${N.NUTRIMENTS.length} fiches</small></span>
  </button>`;
}

function tuileNutriment(n, classe = '') {
  const f = N.famille(n.famille);
  const legende = n.famille === 'lipo' || n.famille === 'hydro' ? (n.alias || '').split(',')[0] : n.nom;
  return `<button class="tuile-nut ${classe}" style="--c:${f.couleur}" data-action="nutriment" data-id="${n.id}" aria-label="${esc(n.nom)}">
    <small class="tn-haut">${n.numero || (n.famille === 'autre' ? '' : 'vit.')}</small>
    <b class="tn-symbole">${esc(n.symbole)}</b>
    <small class="tn-nom">${esc(legende)}</small>
  </button>`;
}

const cleRecherche = (n) => sansAccents([n.nom, n.alias, n.symbole, ...n.roles.map((r) => N.ROLES[r]), ...n.sources.map((x) => x[0])].join(' '));

function contenuNutrition() {
  const q = sansAccents(filtreNutrition.q).trim();
  const liste = N.NUTRIMENTS.filter((n) => (filtreNutrition.famille === 'tout' || n.famille === filtreNutrition.famille) && (!q || cleRecherche(n).includes(q)));
  // Recherche par aliment : « lentilles » → tout ce qu'elles apportent.
  const aliments = q.length >= 3 ? [...N.parAliment()].filter(([a]) => sansAccents(a).includes(q)).slice(0, 6) : [];
  const blocAliments = aliments.length ? `<h3 class="titre-section">Aliments</h3>${aliments.map(([a, l]) => `
    <div class="carte-aliment"><p><strong>${esc(a)}</strong></p>
      <div class="aliment-nuts">${l.map(({ n, portion, apport, precision }) => `<button class="aliment-nut" data-action="nutriment" data-id="${n.id}" style="--c:${N.famille(n.famille).couleur}">
        <b>${esc(n.symbole)}</b><span>${apport != null ? `${nombreFr(apport)} ${n.besoin.unite}` : esc(precision || '')}<small>${esc(portion)}</small></span></button>`).join('')}</div>
    </div>`).join('')}` : '';
  const groupes = N.FAMILLES.map((f) => ({ f, l: liste.filter((n) => n.famille === f.id) })).filter((g) => g.l.length);
  return `${blocAliments}${groupes.map(({ f, l }) => `
    <h3 class="titre-section">${f.nom}</h3>
    <div class="grille-nut">${l.map((n) => tuileNutriment(n)).join('')}</div>`).join('') || (aliments.length ? '' : '<p class="vide">Rien ne correspond.</p>')}`;
}

export function vueNutrition() {
  flottant.innerHTML = '';
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Guide des nutriments · végétarien</small><h1>Nutrition</h1></div>
      </div>
    </header>
    ${carteRoutine()}
    <label class="recherche">${I.loupe}<input type="search" data-recherche placeholder="Nutriment, aliment, rôle (fer, lentilles, muscles…)" value="${esc(filtreNutrition.q)}" autocomplete="off"></label>
    <div class="choix defile">${[['tout', 'Tout'], ...N.FAMILLES.map((f) => [f.id, f.nom])].map(([id, nom]) => `<button class="puce ${filtreNutrition.famille === id ? 'choisi' : ''}" data-action="filtre-nutrition" data-f="${id}">${nom}</button>`).join('')}</div>
    <div data-contenu>${contenuNutrition()}</div>
    <p class="aide centre note-sources">Besoins pour un homme adulte : références de l'Anses (2021). Teneurs : ordres de grandeur par portion (table Ciqual), qui varient selon les produits. Un guide pour se repérer, pas un avis médical.</p>`;
  const r = app.querySelector('[data-recherche]');
  r.addEventListener('input', () => { filtreNutrition.q = r.value; app.querySelector('[data-contenu]').innerHTML = contenuNutrition(); jaugesTuiles(); });
  jaugesTuiles();
  window.scrollTo(0, 0);
}

export function vueNutriment(n) {
  flottant.innerHTML = '';
  const f = N.famille(n.famille);
  const b = n.besoin;
  const idx = N.NUTRIMENTS.indexOf(n);
  const prec = N.NUTRIMENTS[idx - 1], suiv = N.NUTRIMENTS[idx + 1];
  const ligneSource = ([aliment, portion, apport, precision]) => {
    const pct = apport != null && b.valeur ? Math.round((apport / b.valeur) * 100) : null;
    return `<li class="source-nut">
      <button class="sn-ajout" data-action="source-routine" data-q="${esc(aliment)}" data-portion="${esc(portion)}" aria-label="Essayer ${esc(aliment)} dans ma routine">${I.plus}</button>
      <span class="sn-texte"><strong>${esc(aliment)}</strong><small>${esc(portion)}</small></span>
      <span class="sn-val">${apport != null ? `<span class="sn-qte"><b>${nombreFr(apport)}</b> ${n.besoin.unite}</span>` : `<em>${esc(precision || '')}</em>`}
        ${pct != null ? `<span class="jauge" title="${pct} %"><i style="width:${Math.min(100, pct)}%"></i></span><small>${pct > 100 ? `${(pct / 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ×` : `${pct} %`}${b.type === 'max' ? ' de la limite' : ''}</small>` : precision && apport != null ? `<small>${esc(precision)}</small>` : ''}</span>
    </li>`;
  };
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${f.nom}</small><h1>${esc(n.nom)}</h1></div>
      </div>
    </header>
    <div class="fiche-tete" style="--c:${f.couleur}">
      ${tuileNutriment(n, 'grande')}
      <div class="ft-texte">
        ${n.alias ? `<small class="ft-alias">${esc(n.alias)}</small>` : ''}
        <p class="ft-besoin">${b.valeur && !b.texte ? `<b>${nombreFr(b.valeur)}</b> ${b.unite}<span> / jour</span>` : `<span class="ft-besoin-texte">${esc(texteBesoin(b))}</span>`}
          ${b.type && b.type !== 'max' ? `<i class="badge-ref" title="${b.type === 'RNP' ? 'Couvre les besoins de presque tout le monde' : b.type === 'AS' ? 'Apport satisfaisant : repère quand les données manquent' : ''}">${esc(b.type)}</i>` : ''}</p>
        ${b.note ? `<small class="ft-note">${esc(b.note)}</small>` : ''}
        ${n.limite ? `<small class="ft-limite">${I.alerte || '⚠'} À ne pas dépasser : ${esc(n.limite)}</small>` : ''}
      </div>
    </div>
    <div class="roles-nut">${n.roles.map((r) => `<span class="etiquette" style="--c:${f.couleur}">${N.ROLES[r]}</span>`).join('')}</div>
    ${R.suivi(n.id) ? '<div data-routine-nut><p class="aide centre">Calcul de ta couverture…</p></div>' : ''}
    <div class="carte-texte"><p class="graphe-titre">Son rôle</p><p>${esc(n.role)}</p></div>
    <div class="carte-texte"><p class="graphe-titre">Où le trouver, en portion courante <small>part du besoin du jour · + pour l'essayer dans ta routine</small></p>
      <ul class="sources-nut">${n.sources.map(ligneSource).join('')}</ul></div>
    ${n.attention ? `<div class="carte-texte attention" style="--c:${f.couleur}"><p class="graphe-titre">Bon à savoir</p><p>${esc(n.attention)}</p></div>` : ''}
    ${n.sport ? `<div class="carte-texte"><p class="graphe-titre">${I.haltere || ''} Côté sport</p><p>${esc(n.sport)}</p></div>` : ''}
    ${n.voir?.length ? `<p class="titre-section">Voir aussi</p><div class="grille-nut">${n.voir.map((id) => tuileNutriment(N.nutriment(id))).join('')}</div>` : ''}
    <div class="nav-fiches">
      ${prec ? `<button data-action="nutriment-voisin" data-id="${prec.id}">${I.retour} ${esc(prec.nom)}</button>` : '<span></span>'}
      ${suiv ? `<button data-action="nutriment-voisin" data-id="${suiv.id}">${esc(suiv.nom)} <span class="chevron-droit">${I.droite}</span></button>` : '<span></span>'}
    </div>
    <p class="aide centre note-sources">${b.type === 'RNP' || b.type === 'AS' ? "Besoin : référence de l'Anses (2021) pour un homme adulte. " : ''}Teneurs : ordres de grandeur arrondis (table Ciqual), variables selon les produits.</p>`;
  if (R.suivi(n.id)) R.chargerBase().then(() => { const z = app.querySelector('[data-routine-nut]'); if (z) z.innerHTML = cartesRoutineNutriment(n); }).catch(() => {});
  window.scrollTo(0, 0);
}
