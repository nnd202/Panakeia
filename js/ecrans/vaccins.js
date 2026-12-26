// Écrans : vaccins (un relevé, jamais une relance) et groupe sanguin.
import * as V from '../vaccins.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { I } from '../icones.js';
import { app, confirmerDeux, couche, esc, fermer, flottant, majuscule, ouvrirFenetre, toast } from '../ui.js';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** « mars 2019 », ou « 2019 (environ) » pour une année seule. */
const quand = (d) => (d.length === 4 ? `${d} (environ)` : `${d.slice(8) === '01' ? '' : `${+d.slice(8)} `}${MOIS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`);
const redessiner = () => { const y = window.scrollY; vueVaccins(); window.scrollTo(0, y); };

function ligne(e) {
  const n = V.profil().naissance, der = e.doses.at(-1);
  const bouts = [der ? `Dernière : ${quand(der.date)}${n ? ` (${Math.floor(V.ageLe(V.jourDe(der.date), n))} ans)` : ''}` : e.inconnu ? 'Pas sûr de l\'avoir eu' : null,
    e.prochain && e.etat !== 'pasconcerne' ? `Prochain : ${e.prochain.texte}` : null].filter(Boolean);
  return `<button class="ligne-menu vaccin" data-vaccin="${e.v}"><span><strong>${esc(V.nomVaccin(e.v))} <b class="etat-vaccin ev-${e.etat}">${V.ETATS[e.etat]}</b></strong><small>${bouts.join(' · ') || (e.explication && e.etat === 'pasconcerne' ? e.explication : 'Touche pour noter')}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
}

export function vueVaccins() {
  flottant.innerHTML = '';
  const p = V.profil(), tous = [...V.VACCINS.map((x) => x.v), ...V.vaccins().libres.map((l) => l.id)].map((v) => V.etatVaccin(v));
  const groupe = (titre, etats) => { const l = tous.filter((e) => etats.includes(e.etat)); return l.length ? `<h3 class="titre-section">${titre}</h3><div class="menu">${l.map(ligne).join('')}</div>` : ''; };
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <div class="bandeau-titre"><small>Ce qui est fait, ce qui vient</small><h1>Vaccins</h1></div></div></header>
    ${p.naissance ? `<p class="aide vaccins-naissance">Né le ${dateCourte(p.naissance)} · <button class="lien" data-naissance>modifier</button></p>` : `
    <form class="carte-graphe form-naissance"><label class="champ"><span>Ta date de naissance</span><input type="date" name="naissance" required max="${aujourdhui()}"></label>
      <p class="aide">Tout le calcul part de ton âge. Elle reste dans l'appli.</p><button class="btn btn-principal">Enregistrer</button></form>`}
    ${groupe('À regarder', ['afaire', 'rattrapage', 'verifier', 'rien'])}
    ${groupe('En ordre', ['fait', 'ajour', 'trace'])}
    ${groupe('Plus tard', ['plustard'])}
    ${groupe('Pas concerné', ['pasconcerne'])}
    <div class="menu" style="margin-top:12px"><button class="ligne-menu" data-libre>${I.plus}<span><strong>Ajouter un autre vaccin</strong><small>Voyage, travail… avec son rappel</small></span></button></div>
    <h3 class="titre-section">Sans aucune information</h3>
    <div class="carte-graphe texte-vaccins">
      <p>Chaque dose reçue compte : on ne recommence pas tout. Une année approximative suffit souvent, et ton ancien carnet de santé ou ton pharmacien peuvent en retrouver.</p>
      <p>Pour un vaccin dont tu n'as aucune trace, touche-le puis « Je ne sais pas » : l'appli te dit comment repartir. Le plus souvent : diphtérie-tétanos-polio, une dose puis une prise de sang pour le tétanos ; ROR, deux doses.</p>
    </div>
    <p class="aide">D'après le calendrier des vaccinations ${V.CALENDRIER}, pour un adulte sans situation particulière. À confirmer avec ton médecin ou ton pharmacien : ta santé, ton travail ou tes voyages peuvent changer les recommandations.</p>`;
  const f = app.querySelector('.form-naissance');
  if (f) f.onsubmit = (ev) => { ev.preventDefault(); V.changerProfil({ naissance: f.elements.naissance.value }); redessiner(); };
  app.querySelector('[data-naissance]')?.addEventListener('click', fenetreNaissance);
  app.querySelectorAll('[data-vaccin]').forEach((b) => { b.onclick = () => fenetreVaccin(b.dataset.vaccin); });
  app.querySelector('[data-libre]').onclick = () => fenetreLibre(null);
  window.scrollTo(0, 0);
}

function fenetreNaissance() {
  ouvrirFenetre(`<form><h2>Date de naissance</h2><label class="champ"><span>Né le</span><input type="date" name="naissance" required max="${aujourdhui()}" value="${V.profil().naissance || ''}"></label><button class="btn btn-principal btn-large">Enregistrer</button></form>`,
    (fd) => { V.changerProfil({ naissance: fd.get('naissance') }); fermer(); redessiner(); });
}

export function fenetreVaccin(v) {
  const e = V.etatVaccin(v), def = V.VACCINS.find((x) => x.v === v), libre = V.vaccins().libres.find((l) => l.id === v), n = V.profil().naissance;
  const dose = (d) => `<li><span>${quand(d.date)}${n ? ` · ${Math.floor(V.ageLe(V.jourDe(d.date), n))} ans` : ''}${v === 'dtp' ? (d.coq === false ? ' · sans coqueluche' : ' · avec coqueluche') : ''}${d.note ? ` · ${esc(d.note)}` : ''}</span><button type="button" class="btn-icone petit" data-sup="${d.id}" aria-label="Retirer cette dose">${I.croix || '×'}</button></li>`;
  ouvrirFenetre(`
    <form class="form-vaccin">
      <h2>${esc(V.nomVaccin(v))}${def?.sous ? ` <small>${def.sous}</small>` : ''}</h2>
      <p class="etat-ligne"><b class="etat-vaccin ev-${e.etat}">${V.ETATS[e.etat]}</b>${e.prochain && e.etat !== 'pasconcerne' ? ` Prochain : ${e.prochain.texte}.` : ''}</p>
      ${e.explication ? `<p class="aide">${e.explication}</p>` : ''}
      ${e.coqueluche ? `<p class="aide">${e.coqueluche}</p>` : ''}
      ${e.process ? `<div class="carte-process"><strong>Pour repartir</strong><p>${e.process}</p></div>` : ''}
      ${e.doses.length ? `<ul class="doses">${e.doses.map(dose).join('')}</ul>` : `<label class="puce puce-case inconnu"><input type="checkbox" data-inconnu ${e.inconnu ? 'checked' : ''}>Je ne sais pas si je l'ai eu</label>`}
      <h3 class="titre-section">Ajouter une dose</h3>
      <div class="deux">
        <label class="champ" data-jour><span>Date</span><input type="date" name="date" max="${aujourdhui()}"></label>
        <label class="champ" data-annee hidden><span>Année</span><input name="annee" inputmode="numeric" maxlength="4" placeholder="2015"></label>
        <label class="puce puce-case annee-seule"><input type="checkbox" data-seule>Je ne connais que l'année</label>
      </div>
      ${v === 'dtp' ? '<label class="puce puce-case"><input type="checkbox" name="coq" checked>Avec la coqueluche (dTcaP)</label><p class="aide">Les rappels faits depuis 2013 la contiennent presque toujours.</p>' : ''}
      <label class="champ"><span>Note <small>facultatif</small></span><input name="note" maxlength="80" placeholder="Lieu, nom du vaccin…"></label>
      <button class="btn btn-principal btn-large">Ajouter</button>
      ${libre ? `<div class="actions-sec"><button type="button" class="lien" data-modifier-libre>Modifier ce vaccin</button></div>` : ''}
    </form>`, (fd) => {
    const seule = couche.querySelector('[data-seule]').checked, a = String(fd.get('annee') || '').trim(), date = seule ? a : fd.get('date');
    if (seule ? !/^(19|20)\d\d$/.test(a) || a > aujourdhui().slice(0, 4) : !date) return toast(seule ? 'Une année, par exemple 2015' : 'Choisis une date');
    V.ajouterDose({ v, date, ...(v === 'dtp' ? { coq: fd.get('coq') === 'on' } : {}), ...(String(fd.get('note') || '').trim() ? { note: majuscule(String(fd.get('note')).trim()) } : {}) });
    toast('Dose ajoutée'); vueVaccins(); fenetreVaccin(v);
  });
  const f = couche.querySelector('form');
  f.querySelector('[data-seule]').onchange = (ev) => { f.querySelector('[data-jour]').hidden = ev.target.checked; f.querySelector('[data-annee]').hidden = !ev.target.checked; };
  f.querySelector('[data-inconnu]')?.addEventListener('change', (ev) => { V.marquerInconnu(v, ev.target.checked); vueVaccins(); fenetreVaccin(v); });
  f.querySelectorAll('[data-sup]').forEach((b) => { b.onclick = () => { if (confirmerDeux(b)) { V.supprimerDose(b.dataset.sup); vueVaccins(); fenetreVaccin(v); } }; });
  f.querySelector('[data-modifier-libre]')?.addEventListener('click', () => fenetreLibre(libre));
}

function fenetreLibre(l) {
  const nouveau = !l;
  ouvrirFenetre(`<form><h2>${nouveau ? 'Autre vaccin' : 'Modifier'}</h2>
    <label class="champ"><span>Nom</span><input name="nom" required maxlength="60" value="${esc(l?.nom || '')}" placeholder="Hépatite A, fièvre jaune…"></label>
    <label class="champ"><span>Rappel tous les (ans) <small>vide : pas de rappel</small></span><input name="intervalle" inputmode="numeric" value="${l?.intervalle ?? ''}"></label>
    <p class="aide">L'intervalle est celui que t'a donné ton médecin ou ton carnet ; l'appli ne le connaît pas.</p>
    <button class="btn btn-principal btn-large">Enregistrer</button>
    ${nouveau ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer ce vaccin et ses doses</button></div>'}</form>`, (fd) => {
    const i = parseInt(fd.get('intervalle'), 10);
    const x = V.enregistrerLibre(Object.assign(l || {}, { nom: majuscule(String(fd.get('nom')).trim()), intervalle: i > 0 ? i : null }));
    if (!nouveau) V.enregistrerDoses();
    vueVaccins(); fenetreVaccin(x.id);
  });
  const sup = couche.querySelector('[data-f="supprimer"]');
  if (sup) sup.onclick = () => { if (confirmerDeux(sup)) { V.supprimerLibre(l.id); fermer(); redessiner(); toast('Supprimé'); } };
}

// --- Groupe sanguin ----------------------------------------------------------------------

export function vueGroupe() {
  flottant.innerHTML = '';
  const g = V.profil().groupe, G = V.GROUPES;
  const liste = (l) => l.join(', ');
  const grille = (titre, compat, legende) => `<h3 class="titre-section">${titre}</h3><div class="carte-graphe grille-sang"><table><caption class="aide">${legende}</caption>
    <thead><tr><th scope="col"><small>donne ↓ reçoit →</small></th>${G.map((x) => `<th scope="col" class="${x === g ? 'moi' : ''}">${x}</th>`).join('')}</tr></thead>
    <tbody>${G.map((d) => `<tr><th scope="row" class="${d === g ? 'moi' : ''}">${d}</th>${G.map((r) => `<td class="${d === g || r === g ? 'croise' : ''}${compat(d, r) ? ' ok' : ''}">${compat(d, r) ? '●' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <div class="bandeau-titre"><small>Compatibilités</small><h1>Groupe sanguin</h1></div></div></header>
    <div class="choix groupes-sang" role="radiogroup" aria-label="Mon groupe">${G.map((x) => `<button class="puce${x === g ? ' choisi' : ''}" data-groupe="${x}" aria-pressed="${x === g}">${x}</button>`).join('')}</div>
    ${g ? `<div class="carte-graphe resume-sang">
      <p><strong>Globules rouges</strong><br>Tu peux donner à : ${liste(G.filter((r) => V.rougesCompatibles(g, r)))}<br>Tu peux recevoir de : ${liste(G.filter((d) => V.rougesCompatibles(d, g)))}</p>
      <p><strong>Plasma</strong><br>Tu peux donner à : ${liste(G.filter((r) => V.plasmaCompatible(g, r)))}<br>Tu peux recevoir de : ${liste(G.filter((d) => V.plasmaCompatible(d, g)))}</p>
    </div>` : '<p class="vide">Choisis ton groupe. Il est écrit sur ta carte de groupe sanguin, sur une analyse de sang, ou te sera donné après un don du sang.</p>'}
    ${grille('Globules rouges', V.rougesCompatibles, 'O− peut donner à tous ; AB+ peut recevoir de tous.')}
    ${grille('Plasma', V.plasmaCompatible, 'Les règles s\'inversent : AB peut donner à tous, O peut recevoir de tous. Le Rhésus ne compte pas.')}
    <p class="aide">Pour comprendre, pas pour décider : avant une transfusion, l'hôpital vérifie toujours la compatibilité par des analyses.</p>`;
  app.querySelectorAll('[data-groupe]').forEach((b) => { b.onclick = () => { V.changerProfil({ groupe: b.dataset.groupe === g ? null : b.dataset.groupe }); const y = window.scrollY; vueGroupe(); window.scrollTo(0, y); }; });
  window.scrollTo(0, 0);
}
