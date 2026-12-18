// Écran : routine.
import * as S from '../store.js';
import * as N from '../nutriments.js';
import * as R from '../routine.js';
import * as C from '../contaminants.js';
import { dateCourte } from '../calc.js';
import { vueNutriment, vueNutrition } from '../ecrans/nutrition.js';
import { I } from '../icones.js';
import { U, actions, aller, app, confirmerDeux, couche, esc, fermer, flottant, nombreFr, num, ouvrirFenetre, sansAccents, toast } from '../ui.js';

// --- Routine alimentaire --------------------------------------------------------------------
// Comme un programme : des aliments (exercices) mangés régulièrement, leurs nutriments (muscles),
// les creux à combler. Pas de journal de repas : la routine vaut jusqu'à ce qu'on la change.

const fmtNut = (v) => (v == null ? '–' : v >= 100 ? Math.round(v).toLocaleString('fr-FR') : v.toLocaleString('fr-FR', { maximumFractionDigits: v >= 10 ? 1 : v >= 1 ? 2 : 3 }));
const poidsActuel = () => { const pt = S.pointPoids?.(); const s = pt ? S.serieCorps(pt.id) : []; return s.length ? s[s.length - 1].valeur : null; };
const texteFreq = (f) => (f.par === 'mois' ? `${f.n} fois par mois` : f.n === 7 ? 'tous les jours' : `${f.n} j / semaine`);
const texteQte = (el) => (el.type === 'complement' ? `${nombreFr(el.prises || 1)} prise${(el.prises || 1) > 1 ? 's' : ''}` : `${nombreFr(el.g)} g`);

/** Couverture de la routine actuelle (ou d'une liste donnée), avec le besoin de chaque fiche suivie. */
function couvertureFiches(routine = S.nutrition().routine) {
  const nut = S.nutrition();
  const cov = R.couverture(routine, nut);
  const poids = poidsActuel();
  const out = new Map();
  for (const [id, cle] of R.SUIVIS) {
    const besoin = R.besoin(id, { poids });
    const c = cov[cle];
    const pct = besoin ? (c.total / besoin) * 100 : null;
    out.set(id, { id, cle, total: c.total, besoin, pct, incomplet: c.incomplet, contributions: c.contributions, lim: R.partLimite(id, cov, routine, nut) });
  }
  out.epadha = cov.epadha;
  out.brut = cov;
  return out;
}

/** Jauge de limite haute : part de la limite (verte sous 50 %, ambre jusqu'à 100 %, rouge au-delà). */
function jaugeLimite(lim, { avant = null, court = false } = {}) {
  if (!lim) return '';
  const z = lim.pct > 100 ? 'faible' : lim.pct >= 50 ? 'juste' : 'ok';
  const pa = avant?.pct;
  return `<span class="jc jl jc-${z}" title="Part de la limite à ne pas dépasser"><span class="jc-barre">${pa != null ? `<i class="jc-avant" style="width:${Math.min(100, pa)}%"></i>` : ''}<i style="width:${Math.min(100, lim.pct)}%"></i></span><small>${court ? '' : 'limite '}${pa != null ? `${Math.round(pa)} → ` : ''}${lim.pct < 1 && lim.pct > 0 ? '< 1' : Math.round(lim.pct)} %</small></span>`;
}

/** Petite jauge (barre fine colorée par zone + pourcentage). */
function jaugeCouverture(c, { ancien = null } = {}) {
  if (!c || c.pct == null) return '';
  const z = R.zone(c.pct);
  const largeur = Math.min(100, c.pct);
  return `<span class="jc jc-${z.cle}"><span class="jc-barre"><i style="width:${largeur}%"></i>${ancien != null ? `<b class="jc-ancien" style="left:${Math.min(100, ancien)}%"></b>` : ''}</span><small>${c.incomplet && c.pct < 100 ? '≥ ' : ''}${Math.round(c.pct)} %</small></span>`;
}

export function carteRoutine() {
  const nut = S.nutrition();
  if (!nut.routine.length) {
    return `<button class="carte-invite" data-action="routine">${I.feuille}<span><strong>Ma routine alimentaire</strong>
      <small>Note les aliments que tu manges régulièrement : l'appli montre ce qui est couvert et les creux à combler.</small></span><span class="chevron-droit">${I.droite}</span></button>`;
  }
  const base = R.baseChargee();
  if (!base) return `<button class="carte-invite" data-action="routine">${I.feuille}<span><strong>Ma routine alimentaire</strong><small>${nut.routine.length} éléments · calcul en cours…</small></span><span class="chevron-droit">${I.droite}</span></button>`;
  const cov = couvertureFiches();
  const creux = [...cov.values()].filter((c) => c.pct != null && c.pct < 50).map((c) => N.nutriment(c.id).symbole);
  const dep = R.depassements(cov.brut, nut.routine, nut);
  return `<button class="carte-invite" data-action="routine">${I.feuille}<span><strong>Ma routine alimentaire</strong>
    <small>${nut.routine.length} élément${nut.routine.length > 1 ? 's' : ''} · ${creux.length ? `creux : ${creux.slice(0, 8).join(', ')}${creux.length > 8 ? ` et ${creux.length - 8} autres` : ''}` : 'pas de creux marqué'}${dep.length ? ` · ${dep.length} limite${dep.length > 1 ? 's' : ''} dépassée${dep.length > 1 ? 's' : ''}` : ''}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
}

/** Rafraîchit les tuiles du guide avec la couverture, une fois la base chargée. */
export function jaugesTuiles(racine = app) {
  if (!S.nutrition().routine.length) return;
  R.chargerBase().then(() => {
    const cov = couvertureFiches();
    racine.querySelectorAll('.tuile-nut[data-id]').forEach((t) => {
      const c = cov.get(t.dataset.id);
      if (!c || c.pct == null || t.querySelector('.tn-jauge')) return;
      const z = R.zone(c.pct);
      t.insertAdjacentHTML('beforeend', `<span class="tn-jauge jc-${z.cle}"><i style="width:${Math.min(100, c.pct)}%"></i></span>`);
      t.classList.add('avec-jauge');
    });
    const carte = racine.querySelector('[data-action="routine"]');
    if (carte) carte.outerHTML = carteRoutine();
  }).catch(() => {});
}

export function vueRoutine() {
  flottant.innerHTML = '';
  const nut = S.nutrition();
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Nutrition</small><h1>Ma routine</h1></div>
      </div>
      ${actions([['ajout-aliment', 'plus', 'Aliment'], ['nouvel-assemblage', 'bol', 'Assemblage'], ['nouveau-complement', 'gelule', 'Complément']])}
    </header>
    <div data-routine><p class="vide">Chargement de la base d'aliments…</p></div>`;
  R.chargerBase().then(() => {
    const zone = app.querySelector('[data-routine]');
    if (zone) { zone.innerHTML = contenuRoutine(); remplirContaminants(); }
  }).catch(() => { const zone = app.querySelector('[data-routine]'); if (zone) zone.innerHTML = '<p class="vide">La base d\'aliments n\'a pas pu être chargée. Vérifie la connexion puis recharge.</p>'; });
  window.scrollTo(0, 0);
}

/** Encart Équilibre : parts de l'énergie, limites (sel, sucres, saturés, cholestérol), détail des graisses. */
function equilibreHtml(cov) {
  const e = R.equilibre(cov);
  if (!e) return '';
  const ge = (x) => (x ? '≥ ' : '');
  const nut = S.nutrition();
  // Ce qui l'apporte : les éléments de la routine, du plus gros au plus petit.
  const apports = (cle, unite = 'g', titre = '') => {
    const c = cov[cle];
    if (!c?.contributions.length) return `<p class="aide">${titre ? `${titre} : ` : ''}rien dans ta routine n'en apporte.</p>`;
    // Pour un assemblage : le détail par ingrédient (qui, dans le mélange, en apporte le plus).
    const detail = (el, valeur) => {
      if (el.type !== 'assemblage') return '';
      const a = nut.assemblages.find((x) => x.id === el.ref);
      if (!a) return '';
      const parts = a.ingredients.map((ing) => ({ nom: R.nomDe({ type: ing.type || 'aliment', ref: ing.ref }, nut), x: (R.composition(ing.type || 'aliment', ing.ref, nut)?.v[cle] || 0) * (ing.g || 0) }));
      const tot = parts.reduce((t, p) => t + p.x, 0);
      if (!tot) return '';
      return `<small class="eq-ingr">${parts.filter((p) => p.x > 0).sort((p, q) => q.x - p.x).map((p) => `${esc(p.nom.split(',')[0])} ${fmtNut((valeur * p.x) / tot)} ${unite}`).join(' · ')}</small>`;
    };
    return `${titre ? `<p class="eq-sous">${titre}</p>` : ''}<ul class="contributions">${c.contributions.slice(0, 6).map(({ el, valeur }) => `<li><span>${esc(R.nomDe(el, nut))}${detail(el, valeur)}</span><b>${fmtNut(valeur)} ${unite}</b><small>${Math.round((valeur / c.total) * 100)} %</small></li>`).join('')}</ul>`;
  };
  const echelle = 70; // la barre des parts va de 0 à 70 %
  const part = (p) => `<div class="eq-part">
      <span class="eq-nom"><i style="background:${p.couleur}"></i>${p.nom}</span>
      <span class="eq-barre">${p.min != null ? `<b class="eq-bande" style="left:${(p.min / echelle) * 100}%;width:${((p.max - p.min) / echelle) * 100}%"></b>` : ''}<i style="left:${Math.min(100, (p.pct / echelle) * 100)}%;background:${p.couleur}"></i></span>
      <span class="eq-val"><b>${Math.round(p.pct)} %</b>${p.min != null ? `<small>${p.min}–${p.max} %</small>` : ''}</span>
    </div>`;
  const limite = (l) => {
    const z = R.zoneLimite(l.valeur, l.limite);
    const pct = (l.valeur / l.limite) * 100;
    const val = l.cle === 'ags' ? `${l.valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` : `${fmtNut(l.valeur)} ${l.unite}`;
    return `<details class="eq-detail"><summary class="eq-limite">
      <span class="eq-nom">${l.nom}${l.indicatif ? ' <small>indicatif</small>' : ''}</span>
      <span class="jc jc-${z.cle}"><span class="jc-barre"><i style="width:${Math.min(100, pct)}%"></i></span><small>${ge(l.incomplet && z.cle !== 'faible')}${val}</small></span>
      <small class="eq-repere">${esc(l.texte)}${l.grammes != null ? ` · ${fmtNut(l.grammes)} g par jour` : ''}</small>
    </summary>${apports(l.cle, R.UNITES[l.cle])}</details>`;
  };
  const o = e.omega;
  return carteRoutinePli('equilibre', 'equilibre', `Équilibre <small>sur ${Math.round(e.energie)} kcal par jour de ta routine</small>`, `
    <p class="titre-choix">Part de l'énergie</p>
    <div class="eq-pile">${e.parts.map((p) => `<i style="width:${p.pct}%;background:${p.couleur}" title="${p.nom}"></i>`).join('')}</div>
    ${e.parts.map(part).join('')}
    <p class="aide explic">Zone grise : fourchette conseillée par l'Anses pour un adulte. Fibres comptées à 2 kcal par gramme.</p>
    <p class="titre-choix">À ne pas dépasser</p>
    ${e.limites.map(limite).join('')}
    ${e.familles.length ? `<p class="titre-choix">Les graisses <small>${fmtNut(e.lipides)} g par jour</small></p>
      <div class="eq-pile">${e.familles.map((f, i) => `<i style="width:${f.pct}%;background:${['#d99a7c', '#e3be6d', '#6fbfa5'][i]}"></i>`).join('')}</div>
      ${e.familles.map((f, i) => `<details class="eq-detail"><summary class="eq-famille"><i style="background:${['#d99a7c', '#e3be6d', '#6fbfa5'][i]}"></i><span>${f.nom}</span><b>${ge(f.incomplet)}${Math.round(f.pct)} %</b><small>${fmtNut(f.g)} g</small></summary>${apports(f.cle)}</details>`).join('')}
      <details class="eq-detail"><summary class="eq-omega">
        <span>Oméga-6 / oméga-3 <small>linoléique / alpha-linolénique</small></span>
        <b class="${o.ratio != null && o.ratio > 5 ? 'eq-haut' : ''}">${o.ratio != null ? `${fmtNut(o.ratio)} pour 1` : '—'}</b>
      </summary>${apports('la', 'g', 'Oméga-6')}${apports('ala', 'g', 'Oméga-3')}</details>
      <p class="aide explic">Repère Anses : oméga-6 vers 4 % de l'énergie, oméga-3 vers 1 %, soit un rapport de 5 pour 1 au plus. Ici : ${fmtNut(o.laPct)} % et ${fmtNut(o.alaPct)} %. Les graines de tournesol, de courge et de sésame font monter les oméga-6 ; le lin, la chia, la noix et le colza apportent les oméga-3.</p>` : ''}
    <p class="aide explic">Touche une ligne pour voir les aliments qui l'apportent. Calculé sur ta routine seule : un dépassement y est déjà un vrai signal ; un bon équilibre ne dit rien du reste de ce que tu manges.</p>`);
}

/** Remplit l'encart Contaminants de la page routine (données chargées à la demande). */
function remplirContaminants() {
  const z = app.querySelector('[data-contaminants]');
  if (!z) return;
  C.charger().then(() => { if (z.isConnected) z.innerHTML = contaminantsHtml(); }).catch(() => { z.innerHTML = ''; });
}

function contaminantsHtml() {
  const nut = S.nutrition();
  const poids = poidsActuel();
  const r = C.exposition(nut.routine, nut, poids);
  if (!r) return '';
  const ligne = (m) => {
    const pct = Math.round(m.part * 100), pctH = Math.round(m.partHaut * 100);
    const z = { faible: 'ok', modere: 'juste', eleve: 'faible' }[m.niveau.cle];
    const hautUtile = m.partHaut > m.part * 1.5 && pctH - pct >= 5;
    return `<details class="ct-metal">
      <summary>
        <span class="ct-nom">${m.nom}</span>
        <span class="jc jc-${z}"><span class="jc-barre"><i style="width:${Math.min(100, pct)}%"></i>${hautUtile ? `<b class="ct-haut" style="left:${Math.min(100, pctH)}%"></b>` : ''}</span><small>${pct} %</small></span>
        <span class="ct-niveau ct-${m.niveau.cle}">${m.niveau.t}</span>
      </summary>
      <div class="ct-detail">
        <p>${m.type === 'dose' ? `Ta routine : <b>${pct} %</b> de la dose tolérable` : `Ta routine : <b>${pct} %</b> de l'exposition moyenne d'un adulte`}, soit ≈ ${fmtNut(m.ugJour)} µg par jour (${fmtNut(m.est)} µg par kg).</p>
        ${hautUtile ? `<p>Scénario haut, si tes graines, ton riz ou ton chocolat atteignaient tous le plafond légal européen (rare) : <b>${pctH} %</b>.</p>` : ''}
        ${m.contributions.length ? `<ul class="contributions">${m.contributions.slice(0, 5).map(({ el, valeur }) => `<li><span>${esc(R.nomDe(el, nut))}</span><b>${fmtNut(valeur)} µg</b><small>${Math.round((valeur / m.ugJour) * 100)} %</small></li>`).join('')}</ul>` : ''}
        <p class="aide explic">${esc(m.role)}</p>
        <p class="aide"><b>Pour réduire :</b> ${esc(m.conseil)}</p>
        <p class="aide explic">Repère : ${esc(m.texteRepere)}.</p>
      </div>
    </details>`;
  };
  return carteRoutinePli('contaminants', 'contaminants', 'Contaminants <small>métaux · estimation par famille d\'aliments</small>', `
    ${r.metaux.map(ligne).join('')}
    ${r.nonCouverts.length ? `<p class="aide">Non comptés (pas de données) : ${r.nonCouverts.map((el) => esc(R.nomDe(el, nut))).join(', ')}. ${nut.routine.some((el) => nut.perso.some((p) => p.id === el.ref)) ? 'Pour un aliment perso, choisis sa famille dans sa fiche. ' : ''}</p>` : ''}
    <p class="aide explic">Barre : part de la dose tolérable, pour ${fmtNut(poids || 75)} kg (faible sous 25 %, élevé au-delà de 60 %). Plomb et arsenic n'ont pas de dose sans risque : la barre compare alors ta routine à ce qu'un adulte moyen reçoit de toute son alimentation. Trait : scénario haut. Seule ta routine est comptée : le reste de ce que tu manges et l'eau s'y ajoutent.</p>
    <p class="aide explic">Moyennes mesurées par l'Anses (EAT3, 2026 ; arsenic : EAT2, 2011, dont 70 % compté comme inorganique selon l'EFSA) sur des aliments tels que consommés ; d'un produit à l'autre, les teneurs varient souvent d'un facteur 10. Compléments non comptés. Algues non couvertes : certaines (hijiki) sont très riches en arsenic.</p>`);
}

/** Liste des éléments de la routine qui apportent une clé (comme dans l'Équilibre). */
function listeApports(cov, cle, { unite = R.UNITES[cle], facteur = 1, max = 5 } = {}) {
  const nut = S.nutrition();
  const c = cov[cle];
  if (!c?.contributions.length) return '<p class="aide">Rien dans ta routine n\'en apporte.</p>';
  return `<ul class="contributions">${c.contributions.slice(0, max).map(({ el, valeur }) => `<li><span>${esc(R.nomDe(el, nut))}</span><b>${fmtNut(valeur * facteur)} ${unite}</b><small>${Math.round((valeur / c.total) * 100)} %</small></li>`).join('')}</ul>`;
}

/** Au-delà des nutriments : qualité des protéines, phytates, nitrates, isoflavones, caroténoïdes. */
function composesHtml(cov) {
  const poids = poidsActuel() || 75;
  const ge = (c) => (c?.incomplet ? '≥ ' : '');
  const jauge = (pct, z, txt) => `<span class="jc jc-${z}"><span class="jc-barre"><i style="width:${Math.min(100, pct)}%"></i></span><small>${txt}</small></span>`;
  // Protéines
  const aa = R.acidesAmines(cov, poids);
  const limitant = [...aa].sort((a, b) => a.pct - b.pct)[0];
  const protOk = cov.proteines?.total > 0;
  const ligneAA = (x) => `<details class="eq-detail"><summary class="eq-limite">
      <span class="eq-nom">${x.nom}</span>${jauge(x.pct, R.zone(x.pct).cle, `${x.incomplet && x.pct < 100 ? '≥ ' : ''}${Math.round(x.pct)} %`)}
      <small class="eq-repere">${fmtNut(x.mg / 1000)} g sur ${fmtNut(x.besoin / 1000)} g</small></summary>${listeApports(cov, x.cle)}</details>`;
  // Phytates
  const ph = R.phytates(cov);
  const rz = ph.ratioZn, rf = ph.ratioFe;
  const nivZn = rz == null ? null : rz > 15 ? ['faible', 'absorption du zinc freinée'] : rz > 5 ? ['juste', 'absorption moyenne'] : ['ok', 'bonne absorption'];
  const nivFe = rf == null ? null : rf > 1 ? ['faible', 'absorption du fer freinée'] : rf > 0.4 ? ['juste', 'un peu freinée'] : ['ok', 'peu freinée'];
  const znTot = cov.zn?.total || 0;
  // Nitrates, isoflavones, caroténoïdes
  const nit = cov.nitrates?.total || 0, dja = R.DJA_NITRATES * poids;
  const iso = cov.isoflavones?.total || 0, repIso = R.REPERE_ISOFLAVONES * poids;
  const caro = [['bcarotene', 'Bêta-carotène'], ['lycopene', 'Lycopène'], ['lutein', 'Lutéine + zéaxanthine']];
  return carteRoutinePli('composes', 'composes', 'Au-delà des nutriments <small>ta routine seule</small>', `
    ${protOk ? `<p class="titre-choix">Qualité des protéines <small>acides aminés essentiels</small></p>
      ${aa.map(ligneAA).join('')}
      <p class="aide">${limitant.pct < 100 ? `Le plus juste : <b>${limitant.nom.toLowerCase()}</b> (${Math.round(limitant.pct)} %).` : 'Tous les acides aminés essentiels sont couverts.'}</p>
      <p class="aide explic">Besoin OMS 2007 pour ${fmtNut(poids)} kg, en mg par kg et par jour. Légumineuses (lysine) et céréales ou graines (méthionine) se complètent sur la journée, pas besoin au même repas. Profils USDA ; pour les aliments sans profil, celui de leur famille (estimé).</p>` : ''}
    <p class="titre-choix">Phytates <small>${ge(cov.phytates)}${fmtNut(ph.mg)} mg par jour</small></p>
    ${nivZn ? `<details class="eq-detail"><summary class="eq-limite"><span class="eq-nom">Phytates / zinc</span>${jauge(Math.min(100, (rz / 15) * 100), nivZn[0], fmtNut(rz))}<small class="eq-repere">${nivZn[1]} · repère : sous 15</small></summary>${listeApports(cov, 'phytates')}</details>` : ''}
    ${nivFe ? `<details class="eq-detail"><summary class="eq-limite"><span class="eq-nom">Phytates / fer</span>${jauge(Math.min(100, rf * 100), nivFe[0], fmtNut(rf))}<small class="eq-repere">${nivFe[1]} · repère : sous 1, idéal sous 0,4</small></summary>${listeApports(cov, 'phytates')}</details>` : ''}
    <p class="aide">Avec ces phytates, besoin en zinc : <b>${fmtNut(ph.besoinZn)} mg</b>${ph.auDela ? ' (sans doute un peu plus)' : ''} par jour ; ta routine en apporte ${fmtNut(znTot)} mg.</p>
    <p class="aide explic">Les phytates (céréales complètes, légumineuses, graines) retiennent le zinc et le fer ; l'EFSA ajuste le besoin en zinc selon leur quantité (9,4 mg pour 300 mg de phytates par jour, 16,3 mg pour 1 200 mg). Trempage (une nuit), germination, pain au levain et fermentation (tempeh, miso) en détruisent une bonne part ; la vitamine C au même repas aide le fer. Teneurs : PhyFoodComp 1.0 (FAO), médianes par famille, pour un aliment non trempé.</p>
    <p class="titre-choix">Autres composés</p>
    <details class="eq-detail"><summary class="eq-limite"><span class="eq-nom">Nitrates</span>${jauge((nit / dja) * 100, nit > dja ? 'juste' : 'ok', `${ge(cov.nitrates)}${fmtNut(nit)} mg`)}<small class="eq-repere">DJA ${fmtNut(dja)} mg pour ${fmtNut(poids)} kg</small></summary>${listeApports(cov, 'nitrates')}</details>
    <p class="aide explic">Les nitrates des légumes (roquette, épinards, betterave, mâche, céleri) deviennent du monoxyde d'azote : quelques centaines de mg par jour abaissent un peu la tension. La DJA de l'EFSA est un repère prudent ; pour les légumes, l'EFSA juge que les bénéfices l'emportent. La cuisson à l'eau en fait perdre environ la moitié. Teneurs : médianes EFSA 2008.</p>
    ${iso > 0 ? `<details class="eq-detail"><summary class="eq-limite"><span class="eq-nom">Isoflavones</span>${jauge((iso / repIso) * 100, iso > repIso ? 'juste' : 'ok', `${fmtNut(iso)} mg`)}<small class="eq-repere">repère ${fmtNut(repIso)} mg pour ${fmtNut(poids)} kg</small></summary>${listeApports(cov, 'isoflavones')}</details>
      <p class="aide explic">Composés du soja proches des œstrogènes. L'Anses conseille de ne pas dépasser 1 mg par kg et par jour (prudence, surtout pour les compléments ; pas de risque établi chez l'homme aux apports alimentaires courants). Teneurs : USDA 2015.</p>` : ''}
    <p class="titre-choix">Caroténoïdes</p>
    ${caro.map(([k, nom]) => `<details class="eq-detail"><summary class="eq-famille"><span>${nom}</span><b>${cov[k]?.total ? `${ge(cov[k])}${fmtNut(cov[k].total / 1000)} mg` : cov[k]?.incomplet ? '<small>pas de données</small>' : '0 mg'}</b></summary>${listeApports(cov, k, { unite: 'mg', facteur: 1 / 1000 })}</details>`).join('')}
    <p class="aide explic">Pigments des végétaux, antioxydants. Le bêta-carotène est converti en vitamine A selon les besoins ; le lycopène (tomate cuite) et la lutéine (légumes verts, jaune d'œuf) n'ont pas d'apport conseillé. Ils s'absorbent mieux avec un peu de gras. Bêta-carotène : Ciqual ; lycopène et lutéine : USDA.</p>`);
}

/** Impact climat de la routine (Agribalyse), replié. */
function climatHtml(cov) {
  const c = cov.co2;
  if (!c?.total) return '';
  return carteRoutinePli('climat', 'climat', `Impact climat ≈ ${c.incomplet ? '≥ ' : ''}${fmtNut(c.total)} kg CO₂e <small>par jour</small>`, `
    ${listeApports(cov, 'co2', { unite: 'kg', max: 6 })}
    <p class="aide explic">Agribalyse 3.2 (ADEME) : de la production à l'assiette, par kg de produit. Repère : une journée d'alimentation moyenne en France pèse environ 4 kg CO₂e. ${c.incomplet ? 'Certains éléments n\'ont pas de valeur.' : ''}</p>`, { ouvert: false });
}

// Encarts de la page routine : repliables (état gardé) ; explications masquées par défaut (bouton i).
const plisRoutine = () => (S.get().reglages.plisRoutine ||= { ferme: [], ouvert: [], aide: [] });
function carteRoutinePli(cle, classe, titre, corps, { ouvert = true } = {}) {
  const p = plisRoutine();
  const estOuvert = ouvert ? !p.ferme.includes(cle) : p.ouvert.includes(cle);
  return `<details class="carte-graphe carte-pli ${classe}${p.aide.includes(cle) ? ' montre-aide' : ''}" data-carte="${cle}" data-defaut="${ouvert ? 1 : 0}"${estOuvert ? ' open' : ''}>
    <summary class="graphe-titre"><span class="pli-titre">${titre}</span><button type="button" class="btn-aide" data-aide-carte="${cle}" aria-label="Afficher les explications">i</button><span class="pli-chevron">${I.droite}</span></summary>
    ${corps}
  </details>`;
}
app.addEventListener('toggle', (ev) => {
  const d = ev.target;
  if (!d.matches?.('details[data-carte]')) return;
  const p = plisRoutine(), cle = d.dataset.carte;
  const l = d.dataset.defaut === '1' ? p.ferme : p.ouvert;
  const garde = d.dataset.defaut === '1' ? !d.open : d.open;
  const i = l.indexOf(cle);
  if (garde && i < 0) l.push(cle); else if (!garde && i >= 0) l.splice(i, 1); else return;
  S.enregistrer();
}, true);
app.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-aide-carte]');
  if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  const d = b.closest('details'), p = plisRoutine(), cle = b.dataset.aideCarte;
  const montre = d.classList.toggle('montre-aide');
  if (montre && !d.open) d.open = true;
  p.aide = p.aide.filter((x) => x !== cle);
  if (montre) p.aide.push(cle);
  S.enregistrer();
}, true);

function contenuRoutine() {
  const nut = S.nutrition();
  const cov = couvertureFiches();
  const ancienne = U.comparerVersion ? nut.versions.find((v) => v.date === U.comparerVersion) : null;
  const covA = ancienne ? couvertureFiches(ancienne.routine) : null;
  const dep = R.depassements(cov.brut, nut.routine, nut);
  const kcal = cov.brut.kcal.total, prot = cov.brut.proteines.total;
  const ligne = (el) => {
    const nom = R.nomDe(el, nut);
    const icone = el.type === 'assemblage' ? I.bol : el.type === 'complement' ? I.gelule : '';
    return `<li><button class="ligne-histo ligne-routine" data-action="element-routine" data-id="${el.id}">
      <span class="histo-texte"><strong>${icone}${esc(nom)}</strong><small>${texteQte(el)} · ${texteFreq(el.frequence)}${el.type !== 'complement' ? ` · ≈ ${fmtNut(R.parJour(el))} g par jour` : ''}</small></span>
      <span class="chevron-droit">${I.droite}</span></button></li>`;
  };
  const groupes = N.FAMILLES.map((f) => ({ f, l: N.NUTRIMENTS.filter((n) => n.famille === f.id && R.suivi(n.id)) })).filter((g) => g.l.length);
  return `
    ${dep.map((d) => `<p class="alerte-ta grave">${I.alerte}<span>${esc(N.nutriment(d.fiche).nom)} : ${fmtNut(d.total)} par jour, au-dessus de la limite de sécurité (${fmtNut(d.valeur)}${d.texte ? `, ${esc(d.texte)}` : ''}). Regarde d'où il vient.</span></p>`).join('')}
    ${nut.routine.length ? `${carteRoutinePli('couverture', 'couverture', `Couverture moyenne par jour <small>${Math.round(kcal)} kcal · ${fmtNut(prot)} g de protéines</small>`, `
      ${nut.versions.length > 1 ? `<div class="choix defile">${[['', 'Sans comparaison'], ...nut.versions.slice(0, -1).reverse().map((v) => [v.date, `Comparer au ${dateCourte(v.date)}`])].map(([d, t]) => `<button class="puce ${(U.comparerVersion || '') === d ? 'choisi' : ''}" data-action="comparer-routine" data-d="${d}">${t}</button>`).join('')}</div>` : ''}
      ${groupes.map(({ f, l }) => `<p class="titre-choix">${f.nom}</p>${l.map((n) => {
        const c = cov.get(n.id);
        return `<button class="ligne-couv" data-action="nutriment" data-id="${n.id}" style="--c:${f.couleur}"><b>${esc(n.symbole)}</b><span class="couv-nom">${esc(n.nom)}</span><span class="couv-jauges">${jaugeCouverture(c, { ancien: covA?.get(n.id)?.pct })}${c.lim ? jaugeLimite(c.lim) : ''}</span></button>`;
      }).join('')}`).join('')}
      <p class="aide explic">Barre : part du besoin du jour (Anses). « Limite » : part de la limite de sécurité à ne pas dépasser (EFSA), pour les nutriments qui en ont une ; vitamine A : rétinol seul, magnésium : compléments seulement. « ≥ » : certains aliments n'ont pas de valeur pour ce nutriment. ${covA ? 'Trait : la version comparée.' : ''}</p>
`)}${equilibreHtml(cov.brut)}${composesHtml(cov.brut)}<div data-contaminants></div>` : '<p class="vide">Ajoute les aliments que tu manges régulièrement, avec une portion habituelle et leur fréquence. La couverture apparaîtra ici.</p>'}
    ${nut.routine.length ? `<h3 class="titre-section">Mes aliments</h3><ul class="historique">${nut.routine.map(ligne).join('')}</ul>` : ''}
    ${nut.assemblages.length ? `<h3 class="titre-section">Mes assemblages</h3><ul class="historique">${nut.assemblages.map((a) => `<li><button class="ligne-histo" data-action="assemblage" data-id="${a.id}"><span class="histo-texte"><strong>${I.bol}${esc(a.nom)}</strong><small>${a.ingredients.length} ingrédient${a.ingredients.length > 1 ? 's' : ''} · ${fmtNut(a.ingredients.reduce((s, x) => s + (x.g || 0), 0))} g en tout</small></span><span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>` : ''}
    ${nut.complements.length ? `<h3 class="titre-section">Mes compléments</h3><ul class="historique">${nut.complements.map((c) => `<li><button class="ligne-histo" data-action="complement" data-id="${c.id}"><span class="histo-texte"><strong>${I.gelule}${esc(c.nom)}</strong><small>${Object.entries(c.valeurs).filter(([, v]) => v).map(([k, v]) => `${R.NOMS_CLES[k]} ${fmtNut(v)} ${R.UNITES[k]}`).join(' · ') || 'aucune valeur'} par prise</small></span><span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>` : ''}
    ${nut.idees.length ? `<h3 class="titre-section">Idées à essayer</h3><ul class="historique">${nut.idees.map((x) => `<li><button class="ligne-histo" data-action="essai" data-type="${x.type}" data-ref="${x.ref}"><span class="histo-texte"><strong>${esc(R.nomDe(x, nut))}</strong><small>${x.note ? esc(x.note) : `gardé le ${dateCourte(x.date)}`}</small></span><span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>` : ''}
    ${nut.perso.length ? `<h3 class="titre-section">Mes aliments perso</h3><ul class="historique">${nut.perso.map((p) => `<li><button class="ligne-histo" data-action="aliment" data-ref="${p.id}"><span class="histo-texte"><strong>${esc(p.nom)}</strong><small>valeurs pour 100 g</small></span><span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>` : ''}
    <div class="pied"><button class="lien" data-action="nouvel-aliment-perso">${I.plus} Créer un aliment perso</button></div>
    ${nut.routine.length ? climatHtml(cov.brut) : ''}
    <p class="aide centre note-sources">Teneurs : table Ciqual 2025 (Anses) ; biotine : BLS 4.0 (Max Rubner-Institut) ; choline, acides aminés, lycopène, lutéine, isoflavones : USDA ; nitrates : EFSA ; phytates : FAO PhyFoodComp ; climat : Agribalyse (ADEME). Valeurs moyennes : la cuisson, l'absorption (fer et zinc des végétaux) et les produits réels les font varier. La vitamine D vient surtout du soleil. Une carence se vérifie par une prise de sang.</p>`;
}

/** Choisir un aliment (base, perso) ou un assemblage. apres({ type, ref }). */
export function fenetreChoixAliment(apres, { titre = 'Ajouter un aliment', assemblages = true, q: q0 = '' } = {}) {
  ouvrirFenetre(`
    <div class="choix-aliment">
      <h2>${titre}</h2>
      <label class="recherche">${I.loupe}<input type="search" data-q placeholder="amandes, curcuma, lentilles…" autocomplete="off" autocapitalize="off" value="${esc(q0)}"></label>
      <ul class="resultats" data-res><li class="aide">Chargement de la base…</li></ul>
      <div class="actions-sec"><button type="button" class="lien" data-f="perso">${I.plus} Créer un aliment perso (valeurs de l'étiquette)</button></div>
    </div>`);
  const el = couche.querySelector('.choix-aliment');
  const res = el.querySelector('[data-res]'), q = el.querySelector('[data-q]');
  const nut = S.nutrition();
  const maj = () => {
    if (!R.baseChargee()) return;
    const t = q.value.trim();
    const ass = assemblages ? nut.assemblages.filter((a) => !t || sansAccents(a.nom).includes(sansAccents(t))).map((a) => ({ type: 'assemblage', ref: a.id, nom: a.nom })) : [];
    const l = t.length >= 2 ? R.chercher(t, nut) : [];
    res.innerHTML = [...ass, ...l].map((x) => `<li><button type="button" data-type="${x.type}" data-ref="${x.ref}">${x.type === 'assemblage' ? I.bol : ''}${esc(x.nom)}${x.perso ? ' <small>perso</small>' : ''}</button></li>`).join('')
      || `<li class="aide">${t.length >= 2 ? 'Rien trouvé. Essaie un autre mot, ou crée un aliment perso.' : 'Tape au moins deux lettres.'}</li>`;
  };
  R.chargerBase().then(maj);
  q.addEventListener('input', maj);
  res.addEventListener('click', (ev) => { const b = ev.target.closest('[data-ref]'); if (b) apres({ type: b.dataset.type, ref: b.dataset.ref }); });
  el.querySelector('[data-f="perso"]').onclick = () => fenetrePerso(null, (p) => apres({ type: 'aliment', ref: p.id }));
  setTimeout(() => q.focus(), 50);
}

/** Les nutriments qui bougent le plus si on ajoute (ou modifie) cet élément. */
function essaiHtml(avant, apres) {
  const l = [];
  for (const [id, c] of apres) {
    if (typeof id !== 'string' || !(c.pct > 0)) continue;
    const a = avant.get(id)?.pct || 0;
    if (c.pct - a > 0.5) l.push({ id, a, b: c.pct });
  }
  l.sort((x, y) => (y.b - y.a) - (x.b - x.a));
  // Limites hautes : toujours montrées dès que l'élément en apporte.
  const lims = [];
  for (const [id, c] of apres) {
    if (typeof id !== 'string' || !c.lim) continue;
    const a = avant.get(id)?.lim;
    if (c.lim.total - (a?.total || 0) > 1e-9) lims.push({ id, a, b: c.lim });
  }
  if (!l.length && !lims.length) return '<p class="aide">Pas de changement notable sur les nutriments suivis.</p>';
  const ligne = ({ id, a, b }, cache) => {
    const n = N.nutriment(id), z = R.zone(b);
    return `<div class="essai-ligne"${cache ? ' data-plus hidden' : ''}><b style="--c:${N.famille(n.famille).couleur}">${esc(n.symbole)}</b><span class="jc jc-${z.cle}"><span class="jc-barre"><i class="jc-avant" style="width:${Math.min(100, a)}%"></i><i style="width:${Math.min(100, b)}%"></i></span><small>${Math.round(a)} → ${Math.round(b)} %</small></span></div>`;
  };
  return `<div class="essai">${l.map((x, i) => ligne(x, i >= 10)).join('')}
    ${l.length > 10 ? `<button type="button" class="lien petit" data-essai-plus>Voir les ${l.length - 10} autres</button>` : ''}
    ${lims.length ? `<p class="titre-choix">Limites à ne pas dépasser</p>${lims.map(({ id, a, b }) => {
      const n = N.nutriment(id);
      return `<div class="essai-ligne"><b style="--c:${N.famille(n.famille).couleur}">${esc(n.symbole)}</b>${jaugeLimite(b, { avant: a || { pct: 0 }, court: true })}</div>`;
    }).join('')}` : ''}</div>`;
}

/**
 * Élément de routine : nouveau (essai en direct avant d'adopter) ou existant (modifier, retirer).
 * cand = { type, ref } ; el = élément existant.
 */
export function fenetreElement(cand, el = null) {
  const nut = S.nutrition();
  const type = el?.type || cand.type, ref = el?.ref || cand.ref;
  const deja = !el && nut.routine.find((x) => x.type === type && x.ref === ref);
  if (deja) return fenetreElement(null, deja);
  const idee = nut.idees.find((x) => x.type === type && x.ref === ref);
  const v = el || { type, ref, g: cand?.g || idee?.g || (type === 'complement' ? null : 100), prises: 1, frequence: idee?.frequence || { n: 7, par: 'semaine' } };
  const nom = R.nomDe({ type, ref }, nut);
  const compl = type === 'complement';
  ouvrirFenetre(`
    <form>
      <h2>${esc(nom)}</h2>
      ${type === 'aliment' ? `<button type="button" class="lien petit" data-f="fiche">Voir ses teneurs pour 100 g</button>` : ''}
      <div class="deux-champs">
        ${compl ? `<label class="champ"><span>Prises par fois</span><input name="q" inputmode="decimal" value="${nombreFr(v.prises || 1)}"></label>`
          : `<label class="champ"><span>Portion (g)</span><input name="q" inputmode="decimal" value="${v.g ?? ''}"></label>`}
        <label class="champ"><span>Combien de fois</span><input name="n" inputmode="numeric" value="${v.frequence.n}"></label>
      </div>
      <div class="choix" data-groupe>
        <input type="hidden" name="par" value="${v.frequence.par}">
        <button type="button" class="puce ${v.frequence.par === 'semaine' ? 'choisi' : ''}" data-choix="semaine">par semaine</button>
        <button type="button" class="puce ${v.frequence.par === 'mois' ? 'choisi' : ''}" data-choix="mois">par mois</button>
      </div>
      <p class="titre-choix">${el ? 'Ce que cet élément apporte' : 'Essai : ce que ça changerait'}</p>
      <div data-essai></div>
      <label class="champ"><span>Note</span><textarea name="note" rows="3" autocapitalize="sentences" placeholder="goût, préparation, vaisselle…">${esc(el?.note || idee?.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">${el ? 'Enregistrer' : 'Ajouter à ma routine'}</button>
      ${el ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="retirer">Retirer de ma routine</button></div>'
        : `<button type="button" class="btn btn-large" data-f="idee">${idee ? 'Mettre à jour l\'idée' : 'Garder en idée'}</button>${idee ? '<div class="actions-sec"><button type="button" class="lien" data-f="oublier">Oublier cette idée</button></div>' : ''}`}
    </form>`, (fd) => {
    const val = lire(fd);
    if (!val) return;
    S.enregistrerElement({ ...(el || {}), ...val });
    if (!el) S.retirerIdee(type, ref);
    fermer(); toast(el ? 'Routine mise à jour' : 'Ajouté à ta routine');
    rafraichirNutrition();
  });
  const f = couche.querySelector('form');
  const lire = (fd) => {
    const q = num(fd.get('q')), n = Math.round(num(fd.get('n')));
    const par = fd.get('par') || 'semaine';
    if (!(q > 0)) { toast(compl ? 'Indique le nombre de prises' : 'Indique la portion en grammes'); return null; }
    if (!(n >= 1 && n <= (par === 'semaine' ? 7 : 31))) { toast(par === 'semaine' ? 'De 1 à 7 fois par semaine' : 'De 1 à 31 fois par mois'); return null; }
    return { type, ref, ...(compl ? { prises: q } : { g: q }), frequence: { n, par }, note: String(fd.get('note') || '').trim() };
  };
  const maj = () => {
    const fd = new FormData(f);
    const q = num(fd.get('q')), n = Math.round(num(fd.get('n')));
    const essai = { type, ref, ...(compl ? { prises: q || 0 } : { g: q || 0 }), frequence: { n: n || 0, par: fd.get('par') || 'semaine' } };
    const sans = nut.routine.filter((x) => x !== el);
    const z = f.querySelector('[data-essai]');
    z.innerHTML = essaiHtml(couvertureFiches(sans), couvertureFiches([...sans, essai]));
    if (tout) { z.querySelectorAll('[data-plus]').forEach((x) => { x.hidden = false; }); z.querySelector('[data-essai-plus]')?.remove(); }
  };
  let tout = false;
  R.chargerBase().then(maj);
  f.addEventListener('input', maj);
  f.addEventListener('click', (ev) => { if (ev.target.closest('[data-essai-plus]')) tout = true; setTimeout(maj); });
  f.querySelector('[data-f="fiche"]')?.addEventListener('click', () => fenetreAliment(ref));
  f.querySelector('[data-f="retirer"]')?.addEventListener('click', (ev) => {
    if (!confirmerDeux(ev.currentTarget)) return;
    S.retirerElement(el.id); fermer(); toast('Retiré de ta routine'); rafraichirNutrition();
  });
  f.querySelector('[data-f="idee"]')?.addEventListener('click', () => {
    const fd = new FormData(f);
    S.garderIdee({ type, ref, g: compl ? null : num(fd.get('q')) || null, frequence: { n: Math.round(num(fd.get('n'))) || 7, par: fd.get('par') || 'semaine' }, note: String(fd.get('note') || '').trim() });
    fermer(); toast('Gardé dans tes idées'); rafraichirNutrition();
  });
  f.querySelector('[data-f="oublier"]')?.addEventListener('click', () => { S.retirerIdee(type, ref); fermer(); toast('Idée oubliée'); rafraichirNutrition(); });
}

/** Grammes d'une portion écrite : « 1 moyenne (80 g) » → 80 ; « 250 ml » → 250 ; « 1 l » → 1000. */
export function grammesPortion(t) {
  const m = String(t || '').match(/(\d+(?:[,.]\d+)?)\s*(g|ml|l)\b/);
  if (!m) return null;
  const n = num(m[1]);
  return m[2] === 'l' ? n * 1000 : n;
}

function rafraichirNutrition() {
  if (location.hash === '#/nutrition/routine') return vueRoutine();
  if (location.hash === '#/nutrition') return vueNutrition();
  const mn = location.hash.match(/^#\/nutriment\/([^/]+)$/);
  if (mn) { const y = window.scrollY; vueNutriment(N.nutriment(mn[1])); return window.scrollTo(0, y); }
  const ma = location.hash.match(/^#\/nutrition\/assemblage\/([^/]+)$/);
  if (ma) return vueAssemblage(ma[1]);
}

// Champs de valeurs (aliment perso, correction, complément).
const GROUPES_CLES = [
  ['Énergie et macronutriments', ['kcal', 'proteines', 'glucides', 'sucres', 'lipides', 'ags', 'fibres', 'sel']],
  ['Acides gras', ['agmi', 'agpi', 'ala', 'epa', 'dha', 'la', 'cholesterol']],
  ['Vitamines', ['a', 'retinol', 'd', 'e', 'k', 'b1', 'b2', 'b3', 'b5', 'b6', 'b8', 'b9', 'b12', 'c']],
  ['Minéraux et oligo-éléments', ['ca', 'mg', 'k-min', 'p', 'fe', 'zn', 'i', 'se', 'cu', 'na']],
  ['Autres', ['choline', 'alcool', 'd2', 'd3', 'bcarotene', 'lycopene', 'lutein', 'nitrates', 'isoflavones', 'phytates']],
];
function champsValeurs(valeurs, { origine = null, src = {} } = {}) {
  return GROUPES_CLES.map(([titre, cles]) => `<p class="titre-choix">${titre}</p><div class="champs-valeurs">${cles.map((k) => {
    const v = valeurs[k];
    const o = origine?.[k];
    return `<label class="champ-valeur${origine && v !== undefined && v !== o ? ' modifie' : ''}"><span>${R.NOMS_CLES[k]} <small>${R.UNITES[k]}</small></span>
      <input name="v-${k}" inputmode="decimal" value="${v == null ? '' : String(v).replace('.', ',')}" placeholder="${origine ? (o == null ? 'absent' : String(o).replace('.', ',')) : ''}">
      ${src[k] ? `<small class="cv-src">${esc(src[k])}</small>` : ''}</label>`;
  }).join('')}</div>`).join('');
}
function lireValeurs(fd) {
  const v = {};
  for (const [, cles] of GROUPES_CLES) for (const k of cles) {
    const t = String(fd.get(`v-${k}`) ?? '').trim();
    v[k] = t === '' ? null : num(t);
  }
  return v;
}

/** Teneurs d'un aliment pour 100 g, avec la source de chaque valeur ; modifiable. */
export function fenetreAliment(ref) {
  const nut = S.nutrition();
  const perso = nut.perso.find((x) => x.id === ref);
  if (perso) return fenetrePerso(perso);
  const a = R.baseChargee()?.aliments.get(ref);
  if (!a) return;
  const mod = nut.modifs[ref] || {};
  const ligne = (k) => {
    const v = k in mod ? mod[k] : a.v[k];
    return `<li><span>${R.NOMS_CLES[k]}</span><b>${v == null ? '<em>absent</em>' : `${fmtNut(v)} <small>${R.UNITES[k]}</small>`}</b>${k in mod ? '<small class="cv-mod">modifié</small>' : a.src[k] ? `<small class="cv-src">${esc(a.src[k])}</small>` : ''}</li>`;
  };
  ouvrirFenetre(`
    <div>
      <h2>${esc(a.nom)}</h2>
      <p class="aide">Pour 100 g. Source : Ciqual 2025 (Anses), sauf mention. Une valeur « absent » n'a pas été mesurée : ce n'est pas un zéro.</p>
      ${GROUPES_CLES.map(([t, cles]) => `<p class="titre-choix">${t}</p><ul class="teneurs">${cles.map(ligne).join('')}</ul>`).join('')}
      <button class="btn btn-principal btn-large" data-f="routine">${I.plus} Ajouter à ma routine</button>
      <button class="btn btn-large" data-f="modifier">Corriger ou compléter des valeurs</button>
    </div>`);
  couche.querySelector('[data-f="routine"]').onclick = () => fenetreElement({ type: 'aliment', ref });
  couche.querySelector('[data-f="modifier"]').onclick = () => {
    ouvrirFenetre(`
      <form>
        <h2>${esc(a.nom)}</h2>
        <p class="aide">Pour 100 g. Laisse vide pour garder la valeur d'origine (en grisé). Les champs corrigés sont signalés.</p>
        ${champsValeurs(Object.fromEntries(Object.entries(mod)), { origine: a.v, src: a.src })}
        <button class="btn btn-principal btn-large">Enregistrer</button>
        ${Object.keys(mod).length ? '<div class="actions-sec"><button type="button" class="lien" data-f="origine">Revenir aux valeurs d\'origine</button></div>' : ''}
      </form>`, (fd) => {
      const v = lireValeurs(fd);
      const m = {};
      for (const [k, x] of Object.entries(v)) if (x != null && x !== a.v[k]) m[k] = x;
      S.modifierAliment(ref, m);
      fermer(); toast('Valeurs enregistrées'); rafraichirNutrition();
    });
    couche.querySelector('[data-f="origine"]')?.addEventListener('click', () => { S.modifierAliment(ref, {}); fermer(); toast('Valeurs d\'origine'); rafraichirNutrition(); });
  };
}

export function fenetrePerso(p, apres = null) {
  const nouveau = !p;
  const v = p || { nom: '', valeurs: {} };
  ouvrirFenetre(`
    <form>
      <h2>${nouveau ? 'Aliment perso' : esc(v.nom)}</h2>
      <label class="champ"><span>Nom</span><input name="nom" value="${esc(v.nom)}" autocomplete="off" autocapitalize="sentences" placeholder="Levure maltée, lait de soja enrichi…"></label>
      <p class="aide">Valeurs pour 100 g, comme sur l'étiquette. Laisse vide ce que tu ne connais pas.</p>
      ${champsValeurs(v.valeurs)}
      <label class="champ"><span>Contaminants : se rapproche de</span><select name="famille" data-familles><option value="">Je ne sais pas (non compté)</option>${v.famille ? `<option value="${esc(v.famille)}" selected>${esc(v.famille)}</option>` : ''}</select></label>
      <p class="aide">Pour estimer les métaux (cadmium, arsenic…), choisis la famille la plus proche. Une poudre de protéine de riz : « Riz complet » (estimation basse, la poudre est plus concentrée).</p>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouveau ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cet aliment</button></div>'}
    </form>`, (fd) => {
    const nom = String(fd.get('nom') || '').trim();
    if (!nom) return toast('Donne un nom à l\'aliment');
    const valeurs = Object.fromEntries(Object.entries(lireValeurs(fd)).filter(([, x]) => x != null));
    const famille = String(fd.get('famille') || '') || undefined;
    const rec = { ...(p || {}), nom, valeurs, famille };
    S.enregistrerPerso(rec);
    const final = S.nutrition().perso.find((x) => x.nom === nom && (p ? x.id === p.id : true));
    toast('Aliment enregistré');
    if (apres) return apres(final);
    fermer(); rafraichirNutrition();
  });
  C.charger().then(() => {
    const sel = couche.querySelector('[data-familles]');
    if (sel) sel.innerHTML = `<option value="">Je ne sais pas (non compté)</option>${C.familles().map((f) => `<option value="${f.id}" ${f.id === v.famille ? 'selected' : ''}>${esc(f.nom)}</option>`).join('')}`;
  }).catch(() => {});
  couche.querySelector('[data-f="supprimer"]')?.addEventListener('click', (ev) => {
    if (!confirmerDeux(ev.currentTarget)) return;
    S.supprimerPerso(p.id); fermer(); toast('Aliment supprimé'); rafraichirNutrition();
  });
}

export function fenetreComplement(c) {
  const nouveau = !c;
  const v = c || { nom: '', valeurs: {} };
  ouvrirFenetre(`
    <form>
      <h2>${nouveau ? 'Complément' : esc(v.nom)}</h2>
      <label class="champ"><span>Nom</span><input name="nom" value="${esc(v.nom)}" autocomplete="off" autocapitalize="sentences" placeholder="B12, vitamine D3, oméga-3 d'algue…"></label>
      <p class="aide">Quantités par prise, d'après l'étiquette. Ne remplis que ce qu'il contient.</p>
      ${champsValeurs(v.valeurs)}
      <button class="btn btn-principal btn-large">${nouveau ? 'Enregistrer et l\'ajouter à ma routine' : 'Enregistrer'}</button>
      ${nouveau ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer ce complément</button></div>'}
    </form>`, (fd) => {
    const nom = String(fd.get('nom') || '').trim();
    if (!nom) return toast('Donne un nom au complément');
    const valeurs = Object.fromEntries(Object.entries(lireValeurs(fd)).filter(([, x]) => x != null));
    S.enregistrerComplement({ ...(c || {}), nom, valeurs });
    if (nouveau) {
      const cree = S.nutrition().complements.slice(-1)[0];
      return fenetreElement({ type: 'complement', ref: cree.id });
    }
    fermer(); toast('Complément enregistré'); rafraichirNutrition();
  });
  couche.querySelector('[data-f="supprimer"]')?.addEventListener('click', (ev) => {
    if (!confirmerDeux(ev.currentTarget)) return;
    S.supprimerComplement(c.id); fermer(); toast('Complément supprimé'); rafraichirNutrition();
  });
}

/** Assemblage : un mélange nommé, défini une fois avec ses proportions (en grammes). */
export function vueAssemblage(id) {
  flottant.innerHTML = '';
  const nut = S.nutrition();
  const a = nut.assemblages.find((x) => x.id === id);
  if (!a) return aller('#/nutrition/routine');
  const total = a.ingredients.reduce((s, x) => s + (x.g || 0), 0);
  const dans = nut.routine.find((x) => x.type === 'assemblage' && x.ref === id);
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Assemblage · ${fmtNut(total)} g en tout</small><h1>${esc(a.nom)}</h1></div>
      </div>
      ${actions([['ingredient', 'plus', 'Ingrédient', `data-id="${id}"`], ['renommer-assemblage', 'crayon', 'Renommer', `data-id="${id}"`], ['assemblage-routine', 'feuille', dans ? 'Dans ma routine' : 'À ma routine', `data-id="${id}"`]])}
    </header>
    ${a.ingredients.length ? `<ul class="historique">${a.ingredients.map((x, i) => `<li><button class="ligne-histo" data-action="ingredient-modifier" data-id="${id}" data-i="${i}">
      <span class="histo-texte"><strong>${esc(R.nomDe(x, nut))}</strong><small>${fmtNut(x.g)} g · ${total ? Math.round((x.g / total) * 100) : 0} % du mélange</small></span><span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>`
      : '<p class="vide">Ajoute les ingrédients avec leurs quantités pour une préparation : l\'appli en tire les proportions.</p>'}
    <p class="aide centre">Dans ta routine, tu indiques ensuite la quantité que tu en manges (en grammes) et combien de fois : les nutriments sont répartis selon ces proportions.</p>
    <div class="pied"><button class="lien danger" data-action="supprimer-assemblage" data-id="${id}">Supprimer cet assemblage</button></div>`;
  window.scrollTo(0, 0);
}

export function fenetreIngredient(a, i) {
  const x = a.ingredients[i];
  ouvrirFenetre(`
    <form>
      <h2>${esc(R.nomDe(x, S.nutrition()))}</h2>
      <label class="champ"><span>Quantité dans le mélange (g)</span><input name="g" inputmode="decimal" value="${x.g ?? ''}"></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      <div class="actions-sec"><button type="button" class="lien danger" data-f="retirer">Retirer l'ingrédient</button></div>
    </form>`, (fd) => {
    const g = num(fd.get('g'));
    if (!(g > 0)) return toast('Indique la quantité en grammes');
    x.g = g; S.enregistrerAssemblage(a); fermer(); vueAssemblage(a.id);
  });
  couche.querySelector('[data-f="retirer"]').onclick = () => { a.ingredients.splice(i, 1); S.enregistrerAssemblage(a); fermer(); vueAssemblage(a.id); };
}

export function fenetreNomAssemblage(a) {
  ouvrirFenetre(`
    <form>
      <h2>${a ? 'Renommer' : 'Nouvel assemblage'}</h2>
      <label class="champ"><span>Nom</span><input name="nom" value="${esc(a?.nom || '')}" autocomplete="off" autocapitalize="sentences" placeholder="Bol yaourt et graines, quiche végétarienne…"></label>
      <button class="btn btn-principal btn-large">${a ? 'Enregistrer' : 'Créer'}</button>
    </form>`, (fd) => {
    const nom = String(fd.get('nom') || '').trim();
    if (!nom) return toast('Donne un nom');
    if (a) { a.nom = nom; S.enregistrerAssemblage(a); fermer(); return vueAssemblage(a.id); }
    S.enregistrerAssemblage({ nom, ingredients: [] });
    const cree = S.nutrition().assemblages.slice(-1)[0];
    fermer(); aller(`#/nutrition/assemblage/${cree.id}`);
  });
}
const FILTRES_RICHES = [['vegetarien', 'Végétarien'], ['fl', 'Fruits et légumes'], ['base', 'Aliments de base'], ['tout', 'Tout']];

/** Liste « les plus riches » (carte ou panneau) : filtres, bascule 100 g / 100 kcal, lignes. */
function richesHtml(n, { max = 25 } = {}) {
  const cle = R.cleDe(n.id);
  const nut = S.nutrition();
  const u = R.UNITES[cle];
  const besoin = R.besoin(n.id, { poids: poidsActuel() });
  const { liste, total } = R.plusRiches(cle, nut, { filtre: U.richesFiltre, par: U.richesPar, besoin, max });
  const dansRoutine = new Set(nut.routine.map((x) => `${x.type}|${x.ref}`));
  return `<div class="choix defile">${FILTRES_RICHES.map(([k, t]) => `<button class="puce ${U.richesFiltre === k ? 'choisi' : ''}" data-action="riches-tout" data-v="${k}">${t}</button>`).join('')}</div>
    <div class="choix riches-par">${[['g', 'pour 100 g'], ['kcal', 'pour 100 kcal']].map(([k, t]) => `<button class="puce ${U.richesPar === k ? 'choisi' : ''}" data-action="riches-par" data-v="${k}">${t}</button>`).join('')}<small>${total} aliment${total > 1 ? 's' : ''} source${total > 1 ? 's' : ''}</small></div>
    ${U.richesPar === 'kcal' ? '<p class="aide">Pour 100 kcal : ce que l\'aliment apporte pour une même énergie. Les légumes et les fruits, peu caloriques, y remontent ; les graines et les huiles, très caloriques, y descendent.</p>' : ''}
    ${liste.length ? `<ul class="riches">${liste.map((x) => `<li><button data-action="essai" data-type="${x.type}" data-ref="${x.ref}"><span>${esc(x.nom)}${dansRoutine.has(`${x.type}|${x.ref}`) ? '<small class="dans-routine">dans ta routine</small>' : ''}${x.src ? `<small class="cv-src">${esc(x.src)}</small>` : ''}</span><b>${fmtNut(x.valeur)} <small>${u}</small></b></button></li>`).join('')}</ul>` : '<p class="aide">Aucun aliment source dans ce choix.</p>'}`;
}

/** Met à jour la carte « Les plus riches » sur place (sans redessiner la page : on reste où on est). */
export function majRiches() {
  app.querySelectorAll('[data-riches-carte]').forEach((z) => {
    const defile = z.querySelector('.choix.defile')?.scrollLeft || 0;
    z.innerHTML = richesHtml(N.nutriment(z.dataset.richesCarte));
    const c = z.querySelector('.choix.defile'); if (c) c.scrollLeft = defile;
  });
}

/** Panneau plein écran : toute la liste des aliments sources. */
export function fenetreRiches(n) {
  ouvrirFenetre(`<div class="panneau-riches" data-riches="${n.id}"><h2>${esc(n.nom)} : les plus riches</h2><div data-corps>${richesHtml(n, { max: 0 })}</div>
    <p class="aide">Aliment « source » : au moins 15 % du besoin du jour pour 100 g (7,5 % pour 100 ml de boisson) ou 5 % pour 100 kcal, comme pour l'étiquetage européen. Touche un aliment pour l'essayer.</p></div>`);
  couche.querySelector('.fenetre').classList.add('plein');
  const p = couche.querySelector('.panneau-riches');
  p.onclick = (ev) => {
    const b = ev.target.closest('[data-action]');
    if (!b) return;
    const d = b.dataset;
    if (d.action === 'essai') return fenetreElement({ type: d.type, ref: d.ref });
    if (d.action === 'riches-tout') U.richesFiltre = d.v;
    else if (d.action === 'riches-par') U.richesPar = d.v;
    else return;
    const corps = p.querySelector('[data-corps]'), sl = corps.querySelector('.choix.defile')?.scrollLeft || 0;
    corps.innerHTML = richesHtml(n, { max: 0 });
    corps.querySelector('.choix.defile').scrollLeft = sl;
    majRiches();
  };
}
export function cartesRoutineNutriment(n) {
  const cle = R.cleDe(n.id);
  if (!cle) return '';
  const nut = S.nutrition();
  const cov = couvertureFiches().get(n.id);
  const u = R.UNITES[cle];
  const dansRoutine = new Set(nut.routine.map((x) => `${x.type}|${x.ref}`));
  const epa = n.id === 'omega3' ? couvertureFiches().epadha : null;
  return `
    ${nut.routine.length ? `<div class="carte-texte"><p class="graphe-titre">Ta couverture <small>moyenne par jour selon ta routine</small></p>
      <p class="couv-chiffre"><b>${cov.incomplet && cov.pct < 100 ? '≥ ' : ''}${fmtNut(cov.total)} ${u}</b> sur ${fmtNut(cov.besoin)} ${u}</p>
      ${jaugeCouverture(cov)}
      ${cov.lim ? `<div class="couv-limite"><p>Limite de sécurité : <b>${fmtNut(cov.lim.total)} ${u}</b> sur ${fmtNut(cov.lim.valeur)} ${u} par jour${cov.lim.complements ? ', compléments seulement' : n.id === 'a' ? ', rétinol seul' : ''}</p>${jaugeLimite(cov.lim)}
        ${n.id === 'a' ? '<p class="aide">La limite porte sur le rétinol, la vitamine A « toute faite » (foie, huile de foie de morue, compléments). Le bêta-carotène des végétaux n\'y compte pas : le corps n\'en convertit que ce dont il a besoin.</p>' : ''}
        ${n.id === 'mg' ? '<p class="aide">Le magnésium des aliments n\'a pas de limite ; celle-ci ne vaut que pour les compléments (effet laxatif au-delà).</p>' : ''}</div>` : ''}
      ${n.id === 'd' ? (() => {
        const b = couvertureFiches().brut, d2 = b.d2?.total || 0, d3 = b.d3?.total || 0;
        return d2 + d3 > 0 ? `<p class="aide">Dont D3 (cholécalciférol, origine animale ou lichen) : <b>${fmtNut(d3)} µg</b> · D2 (ergocalciférol, champignons, levures) : <b>${fmtNut(d2)} µg</b>${d2 + d3 < cov.total * 0.9 ? ' · le reste sans détail' : ''}. La D3 fait monter le taux sanguin plus durablement que la D2.</p>` : '';
      })() : ''}
      ${epa ? `<p class="aide">EPA + DHA : ${fmtNut(epa.total * 1000)} mg par jour (repère : 500 mg, dont 250 mg de DHA).</p>` : ''}
      ${cov.contributions.length ? `<ul class="contributions">${cov.contributions.slice(0, 8).map(({ el, valeur }) => `<li><span>${esc(R.nomDe(el, nut))}</span><b>${fmtNut(valeur)} ${u}</b><small>${Math.round((valeur / cov.total) * 100)} %</small></li>`).join('')}</ul>` : '<p class="aide">Rien dans ta routine n\'en apporte pour l\'instant.</p>'}
      ${cov.incomplet ? '<p class="aide">Certains éléments de ta routine n\'ont pas de valeur pour ce nutriment : la couverture réelle est sans doute un peu plus haute.</p>' : ''}
    </div>` : ''}
    <div class="carte-texte"><p class="graphe-titre">Les plus riches <small>table Ciqual · touche pour essayer</small></p>
      <div data-riches-carte="${n.id}">${richesHtml(n)}</div>
      <div class="pied"><button class="lien" data-action="riches-liste" data-id="${n.id}">Voir toute la liste</button></div>
      <p class="aide">À toi de voir la portion réaliste (on mange 30 g de levure, pas 100 g de poivre). L'essai montre l'effet réel sur ta couverture.</p>
    </div>`;
}
