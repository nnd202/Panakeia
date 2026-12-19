// Écran : salle.
import * as S from '../store.js';
import * as G from '../graph.js';
import * as R from '../reperes.js';
import { aujourdhui, dateCourte, dateNum } from '../calc.js';
import { heureCourte, vueSeance } from '../ecrans/seance.js';
import { I } from '../icones.js';
import { U, actions, ajouterJours, aller, app, confirmerDeux, couche, esc, fermer, flottant, num, ouvrirFenetre, toast } from '../ui.js';

// --- Fréquentation de la salle ------------------------------------------------------

export const affluenceOuverte = new Set();
const fmtNb = (nb) => String(Math.round(nb * 10) / 10).replace('.', ',');
const texteNb = (p) => (p.nb ? `${p.approx ? '≈ ' : ''}${fmtNb(p.nb)} personne${p.nb >= 2 ? 's' : ''}` : 'personne');

/** Compteur discret : chiffre choisi, − / +, rangée de chiffres 0 à 30. Valeur dans data-v. */
function compteurHtml(v, bouton = '') {
  const val = v ?? 0;
  return `<div class="compteur" data-compteur data-v="${val}">
    <div class="compteur-ligne"><button type="button" class="btn-compte" data-c="-1" aria-label="Un de moins">−</button><output>${fmtNb(val)}</output><button type="button" class="btn-compte" data-c="1" aria-label="Un de plus">+</button>${bouton}</div>
    <div class="choix defile compteur-chiffres">${Array.from({ length: 31 }, (_, k) => `<button type="button" class="puce ${k === Math.round(val) ? 'choisi' : ''}" data-cv="${k}">${k}</button>`).join('')}</div>
  </div>`;
}
export const valeurCompteur = (racine) => Number(racine.querySelector('[data-compteur]')?.dataset.v || 0);
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-compteur] [data-c], [data-compteur] [data-cv]');
  if (!b) return;
  const c = b.closest('[data-compteur]');
  let v = Number(c.dataset.v);
  v = b.dataset.cv != null ? Number(b.dataset.cv) : Math.max(0, Math.round(v) + Number(b.dataset.c));
  c.dataset.v = v;
  c.querySelector('output').textContent = fmtNb(v);
  c.querySelectorAll('[data-cv]').forEach((x) => x.classList.toggle('choisi', Number(x.dataset.cv) === v));
  const actif = c.querySelector(`[data-cv="${v}"]`);
  if (actif && b.dataset.c != null) actif.scrollIntoView({ block: 'nearest', inline: 'center' });
});

/** Encart discret avant le premier exercice (en arrivant) et après le dernier (en partant). */
export function encartAffluence(s, moment) {
  if (!s.debut || s.passee || s.edition || !S.salleActive()) return '';
  const titre = moment === 'arrivee' ? 'Affluence en arrivant' : 'Affluence en partant';
  const a = s.affluence?.[moment];
  // Points notés pendant la séance (icône du bandeau), listés au-dessus de l'encart du départ.
  const pts = moment === 'depart' ? s.affluence?.points || [] : [];
  const milieu = pts.length ? `<div class="affluence-milieu"><span>Pendant la séance</span>${pts.map((p) => `<button class="puce" data-action="affluence-point-modifier" data-id="${p.id}">${heureCourte(p.t)} · ${texteNb(p)}</button>`).join('')}</div>` : '';
  if (a && !affluenceOuverte.has(moment)) {
    return `${milieu}<button class="encart-affluence replie" data-action="affluence-ouvrir" data-m="${moment}">${I.groupe}<span>${titre}</span><b>${heureCourte(a.t)} · ${texteNb(a)}</b></button>`;
  }
  return `${milieu}<div class="encart-affluence" data-encart-affluence="${moment}">
    <p>${I.groupe}<span>${titre}</span><small>${a ? 'corriger le nombre' : 'personnes dans ta zone'}</small></p>
    ${compteurHtml(a?.nb, `<button class="btn btn-principal btn-noter" data-action="affluence" data-m="${moment}">${a ? 'Corriger' : 'Noter'}</button>`)}
    ${a ? `<div class="affluence-heure"><span>Notée à <b>${heureCourte(a.t)}</b></span><button class="lien" data-action="affluence-heure" data-m="${moment}">Modifier l'heure</button><button class="lien" data-action="affluence-effacer" data-m="${moment}">Effacer</button></div>` : ''}
  </div>`;
}

/** Point d'affluence pendant la séance : nouveau (heure prise au toucher de « Noter ») ou à corriger. */
export function fenetrePointAffluence(s, id) {
  const p = id ? s.affluence?.points?.find((x) => x.id === id) : null;
  if (id && !p) return;
  ouvrirFenetre(`
    <form>
      <h2>Affluence maintenant</h2>
      <p class="aide">${p ? `Noté à ${heureCourte(p.t)}. Corriger le nombre ne change pas l'heure.` : 'Compte les personnes dans ta zone ; l\'heure est prise en touchant Noter.'}</p>
      ${compteurHtml(p?.nb)}
      ${p ? `<label class="champ"><span>Heure</span><input type="time" name="h" value="${heureCourte(p.t)}"></label>` : ''}
      <button class="btn btn-principal btn-large">${p ? 'Enregistrer' : 'Noter'}</button>
      ${p ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="effacer">Effacer ce point</button></div>' : ''}
    </form>`, (fd) => {
    const nb = valeurCompteur(couche);
    if (!p) { const q = S.noterPointAffluence(s, nb); fermer(); vueSeance(); return toast(`Affluence notée à ${heureCourte(q.t)}`); }
    S.modifierPointAffluence(s, p.id, { nb, hm: fd.get('h') || null });
    fermer(); vueSeance(); toast('Point corrigé');
  });
  const ef = couche.querySelector('[data-f="effacer"]');
  if (ef) ef.onclick = () => { S.effacerPointAffluence(s, p.id); fermer(); vueSeance(); toast('Point effacé'); };
}

export function fenetreHeureAffluence(s, moment) {
  const a = s.affluence?.[moment];
  if (!a) return;
  ouvrirFenetre(`
    <form>
      <h2>${moment === 'arrivee' ? 'Affluence en arrivant' : 'Affluence en partant'}</h2>
      <p class="aide">L'heure à laquelle tu as vraiment compté. Elle place le point sur la frise.</p>
      <label class="champ"><span>Heure</span><input type="time" name="h" value="${heureCourte(a.t)}" required></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const h = fd.get('h');
    if (!h) return;
    S.heureAffluence(s, moment, h);
    affluenceOuverte.delete(moment);
    fermer(); vueSeance(); toast(`Heure corrigée : ${h}`);
  });
}

export const salleDeLaPage = () => S.salle((location.hash.match(/^#\/salle\/([^/]+)$/) || [])[1]);

/** Toutes les salles : l'active d'abord. */
export function vueSalles() {
  flottant.innerHTML = '';
  const active = S.salleActive()?.id;
  const l = S.salles().slice().sort((a, b) => (b.id === active) - (a.id === active));
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>Fréquentation et adresses</small><h1>Mes salles</h1></div>
      </div>
    </header>
    ${l.length ? `<div class="menu">${l.map((x) => { const n = S.seancesSalle(x.cle); return `<button class="ligne-menu ${x.id === active ? '' : 'salle-close'}" data-action="voir-salle" data-id="${x.id}">${I.lieu}<span><strong>${esc(x.nom)}${x.id === active ? ' <small class="badge-active">active</small>' : ''}</strong><small>${n ? `${n} séance${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''}` : 'pas encore de séance notée'}${x.id === active ? '' : ' · close'}</small></span><span class="chevron-droit">${I.droite}</span></button>`; }).join('')}</div>`
      : '<p class="vide">Ajoute ta salle pour noter combien de monde il y a, et retrouver les bons créneaux.</p>'}
    <button class="ajout" data-action="nouvelle-salle">${I.plus} Ajouter une salle</button>`;
  window.scrollTo(0, 0);
}

const ligne = (action, icone, titre, sous) => `<button class="ligne-menu" data-action="${action}">${I[icone]}<span><strong>${titre}</strong><small>${sous}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
const enHM = (m) => `${Math.floor(m / 60) % 24} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
function texteOuverture(sa, d) {
  if (!sa.horaires) return 'À renseigner';
  const o = S.ouverture(sa, (d.getDay() + 6) % 7), m = d.getHours() * 60 + d.getMinutes();
  if (!o) return "Fermé aujourd'hui";
  if (o[0] === 0 && o[1] === 1440) return "Ouvert toute la journée";
  return m < o[0] ? `Ouvre à ${enHM(o[0])}, jusqu'à ${enHM(o[1])}` : m >= o[1] ? `Fermé depuis ${enHM(o[1])}` : `Ouvert jusqu'à ${enHM(o[1])}`;
}

/** La frise : l'affluence, ou un repère à la fois, montré tel qu'il a été saisi. */
function contenuFrise(sa, f, plage, ouvertures, maintenant) {
  const l = R.actifs();
  const choisi = l.find((t) => t.id === U.friseRepere) || null;
  const limite = ajouterJours(aujourdhui(), -182);
  const notes = choisi ? R.notesSalle(choisi.id, sa.cle, limite) : [];
  const min = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3);
  const commun = { jours: f.jours, debut: plage[0], fin: plage[1], pas: S.PAS_FRISE, ouvertures, maintenant: { j: (maintenant.getDay() + 6) % 7, min: maintenant.getHours() * 60 + maintenant.getMinutes() } };
  const onglets = l.length ? `<div class="choix defile frise-choix" role="group" aria-label="Que montrer"><button class="puce ${choisi ? '' : 'choisi'}" data-action="frise-repere" data-id="">Affluence</button>${l.map((t) => `<button class="puce emoji ${choisi === t ? 'choisi' : ''}" data-action="frise-repere" data-id="${t.id}" aria-label="${esc(t.emoji)}">${esc(t.emoji)}</button>`).join('')}</div>` : '';
  if (choisi) return `${onglets}
      <p class="graphe-titre">${esc(choisi.emoji)} <small>${notes.length ? `noté ${notes.length} fois ici sur les 6 derniers mois` : 'pas encore noté ici'}</small></p>
      ${G.frise({ ...commun, saisies: notes.map((n) => ({ j: (new Date(`${n.date}T12:00:00`).getDay() + 6) % 7, de: min(n.heure), a: n.fin ? min(n.fin) : null, tip: `${dateCourte(n.date)}\n${R.quand(n)}${n.finAuto ? '\nfin de séance' : ''}${n.note ? `\n${n.note}` : ''}` })) })}
      <p class="aide">Tes créneaux, tels que tu les as saisis pendant tes séances. Touche-en un pour voir sa date.</p>
      <button class="lien" data-action="marque" data-id="${choisi.id}">Voir et corriger les créneaux</button>`;
  return `${onglets}
      <p class="graphe-titre">Affluence dans ta zone <small>${f.seances ? `${f.seances} séance${f.seances > 1 ? 's' : ''} sur les 6 derniers mois${f.depuis ? ` · depuis le réaménagement du ${dateNum(f.depuis)}` : ''}` : 'pas encore de séance notée'}</small></p>
      ${G.frise(commun)}
      <div class="legende-affluence">${S.tranches().map((t, n) => `<span><i style="background:${G.COULEURS_AFFLUENCE[n]}"></i>${t}</span>`).join('')}<span><i class="jamais"></i>jamais vu</span></div>
      <p class="aide">Couleur : nombre moyen de personnes, selon tes tranches. Entre ton arrivée et ton départ, l'affluence est estimée en ligne droite. Les anciennes notes en tranches comptent pour le milieu de leur tranche (approximatives). Plus une heure a été couverte par des séances, plus sa couleur est franche. Le trait marque maintenant.${sa.horaires ? ' Case vide : salle fermée.' : ''}</p>`;
}
export function choisirFrise(id) { U.friseRepere = id || null; const y = window.scrollY; vueSalle(salleDeLaPage()); window.scrollTo(0, y); }

/** Horaires d'ouverture de la salle, jour par jour. */
export function fenetreHoraires(sa) {
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const h = sa.horaires || JOURS.map(() => ['06:00', '22:00']);
  ouvrirFenetre(`
    <form>
      <h2>Horaires <small>${esc(sa.nom)}</small></h2>
      <div class="horaires">${JOURS.map((j, i) => `<div class="horaire ${h[i] ? '' : 'ferme'}" data-jour="${i}">
        <label><input type="checkbox" name="o${i}" ${h[i] ? 'checked' : ''} aria-label="${j} : ouvert"><span class="lm-bascule"></span>${j}</label>
        <span class="horaire-heures"><input type="time" name="a${i}" value="${h[i]?.[0] || '06:00'}" aria-label="${j}, ouverture"><i>–</i><input type="time" name="b${i}" value="${h[i]?.[1] || '22:00'}" aria-label="${j}, fermeture"></span><em>Fermé</em></div>`).join('')}</div>
      <button type="button" class="lien" data-f="copier">Mettre les heures du lundi partout</button>
      <p class="aide">Ouvert 24 h sur 24 : mets 00:00 et 00:00. La frise suit ces horaires.</p>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${sa.horaires ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="effacer">Effacer les horaires</button></div>' : ''}
    </form>`, (fd) => {
    const l = JOURS.map((_, i) => (fd.has(`o${i}`) ? [fd.get(`a${i}`), fd.get(`b${i}`)] : null));
    const ko = l.findIndex((x) => x && (!x[0] || !x[1]));
    if (ko >= 0) return toast(`${JOURS[ko]} : il manque une heure`);
    if (!l.some(Boolean)) return toast('Garde au moins un jour ouvert');
    S.definirHoraires(sa.id, l); fermer(); vueSalle(sa); return toast('Horaires enregistrés');
  });
  const f = couche.querySelector('form');
  f.addEventListener('change', (ev) => { if (ev.target.type === 'checkbox') ev.target.closest('.horaire').classList.toggle('ferme', !ev.target.checked); });
  f.querySelector('[data-f="copier"]').onclick = () => { for (let i = 1; i < 7; i++) { f.elements[`a${i}`].value = f.elements.a0.value; f.elements[`b${i}`].value = f.elements.b0.value; } toast('Heures copiées'); };
  const ef = f.querySelector('[data-f="effacer"]');
  if (ef) ef.onclick = () => { if (!confirmerDeux(ef)) return; S.definirHoraires(sa.id, null); fermer(); vueSalle(sa); };
}

export function vueSalle(sa) {
  flottant.innerHTML = '';
  const plage = S.plageFrise(sa);
  const f = S.frequentation(undefined, sa.cle, plage);
  const ouvertures = sa.horaires ? sa.horaires.map((_, j) => S.ouverture(sa, j)) : null;
  const maintenant = new Date();
  const active = S.salleActive()?.id === sa.id;
  app.innerHTML = `
    <header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${active ? 'Salle active' : 'Salle close'}</small><h1>${esc(sa.nom)}</h1></div>
      </div>
      ${actions([...(sa.lien ? [['itineraire', 'lieu', 'Itinéraire']] : []), ['modifier-salle', 'crayon', 'Modifier'], ['reglages-affluence', 'reglages', 'Tranches'], ['mes-salles', 'liste', 'Mes salles']])}
    </header>
    <div class="carte-graphe" data-frise-salle>${contenuFrise(sa, f, plage, ouvertures, maintenant)}</div>
    <div class="menu">${ligne('horaires-salle', 'chrono', 'Horaires', texteOuverture(sa, maintenant))}${ligne('reperes', 'repere', 'Repères', R.actifs().length ? `${R.actifs().length} repère${R.actifs().length > 1 ? 's' : ''} · ajouter, revoir les créneaux` : 'Un emoji à toucher pendant une séance')}</div>
    ${f.seances || !active ? '' : '<p class="vide">Pendant une séance, compte les personnes de ta zone dans « Affluence en arrivant » (au-dessus du premier exercice) puis dans « Affluence en partant » (après le dernier) et touche Noter : l\'heure est prise avec.</p>'}
    <div class="carte-texte salle-infos">
      ${sa.lien ? '' : '<p class="aide">Pas de lien Google Maps : touche Modifier pour en ajouter un.</p>'}
      <p class="aide">${active ? 'Les encarts d\'affluence des séances utilisent cette salle, et « Salle » sur l\'accueil l\'ouvre.' : 'Salle close : ses notes sont gardées. La réactiver reprend sa frise là où elle en était.'}</p>
      <button class="btn ${active ? '' : 'btn-principal'} btn-large" data-action="${active ? 'clore-salle' : 'activer-salle'}" data-id="${sa.id}">${active ? 'Clore cette salle' : 'Activer cette salle'}</button>
    </div>`;
  window.scrollTo(0, 0);
}

export function fenetreReglagesAffluence(sa) {
  const [a, b, c] = S.bornesAffluence();
  ouvrirFenetre(`
    <form>
      <h2>Tranches et zone</h2>
      <p class="aide">Compte les gens dans ta zone seulement (cours collectifs et autres espaces à part). Tu notes le nombre exact ; les tranches ne servent qu'aux couleurs de la frise, tu peux les changer quand tu veux.</p>
      <div class="trois-champs">
        <label class="champ"><span>Peu, jusqu'à</span><input name="a" inputmode="numeric" value="${a}"></label>
        <label class="champ"><span>Moyen, jusqu'à</span><input name="b" inputmode="numeric" value="${b}"></label>
        <label class="champ"><span>Beaucoup, jusqu'à</span><input name="c" inputmode="numeric" value="${c}"></label>
      </div>
      <p class="aide" data-apercu></p>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      <div class="actions-sec"><button type="button" class="lien" data-f="reamenager">La zone a été réaménagée</button></div>
      ${S.zoneDepuis(sa.cle) ? `<p class="aide centre">Frise repartie de zéro le ${dateNum(S.zoneDepuis(sa.cle))}.</p>` : ''}
    </form>`, (fd) => {
    const v = ['a', 'b', 'c'].map((k) => Math.round(num(fd.get(k))));
    if (!(v[0] >= 1 && v[1] > v[0] && v[2] > v[1])) return toast('Les trois limites doivent aller en croissant');
    S.definirBornes(v); fermer(); vueSalle(sa); toast('Tranches enregistrées');
  });
  const f = couche.querySelector('form');
  const ap = () => { const v = ['a', 'b', 'c'].map((k) => Math.round(num(f.elements[k].value))); f.querySelector('[data-apercu]').textContent = v[0] >= 1 && v[1] > v[0] && v[2] > v[1] ? `Personne · 1–${v[0]} · ${v[0] + 1}–${v[1]} · ${v[1] + 1}–${v[2]} · ${v[2] + 1} et plus` : ''; };
  f.addEventListener('input', ap); ap();
  const re = f.querySelector('[data-f="reamenager"]');
  re.onclick = () => {
    if (!confirmerDeux(re)) return toast('Touche encore : la frise repartira de zéro (les anciennes notes restent dans les séances)');
    S.reamenager(sa.cle); fermer(); vueSalle(sa); toast('Frise remise à zéro pour la nouvelle zone');
  };
}

/** Ajouter (sa null) ou modifier une salle : nom et lien Google Maps. */
export function fenetreSalle(sa, apres) {
  ouvrirFenetre(`
    <form>
      <h2>${sa ? 'Modifier la salle' : 'Nouvelle salle'}</h2>
      <label class="champ"><span>Nom</span><input name="nom" autocapitalize="sentences" placeholder="Basic-Fit Centre, salle du boulot…" value="${esc(sa?.nom || '')}"></label>
      <label class="champ"><span>Lien Google Maps</span><input name="lien" inputmode="url" autocomplete="off" placeholder="https://maps.app.goo.gl/…" value="${esc(sa?.lien || '')}"></label>
      <p class="aide">Dans Google Maps, ouvre la salle → Partager → Copier le lien, puis colle-le ici. « Itinéraire » ouvrira ce lien, pratique aussi pour voir la fréquentation en direct.${sa ? '' : ' La nouvelle salle devient la salle active.'}</p>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${sa ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cette salle</button></div>' : ''}
    </form>`, (fd) => {
    const nom = String(fd.get('nom') || '').trim();
    const texte = String(fd.get('lien') || '').trim();
    const url = (texte.match(/https?:\/\/\S+/) || [])[0] || '';
    if (texte && !url) return toast('Colle un lien qui commence par https://');
    if (!nom && !url) return toast('Donne au moins un nom');
    let id = sa?.id;
    if (sa) S.modifierSalle(sa.id, { nom: nom || sa.nom, lien: url });
    else id = S.ajouterSalle({ nom: nom || 'Salle', lien: url });
    fermer(); toast(sa ? 'Salle enregistrée' : 'Salle ajoutée, elle est active');
    (apres || (() => aller(`#/salle/${id}`)))();
  });
  const sp = couche.querySelector('[data-f="supprimer"]');
  if (sp) sp.onclick = () => {
    if (!confirmerDeux(sp)) return toast('Touche encore pour supprimer (les notes restent dans les séances)');
    S.supprimerSalle(sa.id); fermer(); toast('Salle supprimée'); aller('#/salles');
  };
}
