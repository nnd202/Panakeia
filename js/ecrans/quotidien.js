// Écrans et panneaux du quotidien : type de jour, nuit, journée, leurs listes et leurs réglages.
import * as Q from '../quotidien.js';
import { aujourdhui, dateCourte, dureeSeance } from '../calc.js';
import { couleurNote, encre, signe, valeurs } from '../echelle.js';
import { I } from '../icones.js';
import { route } from '../navigation.js';
import { ajouterJours, app, confirmerDeux, couche, esc, fermer, flottant, ouvrirFenetre, toast } from '../ui.js';

const ICONES = { bureau: 'immeuble', teletravail: 'maison', conge: 'palmier', weekend: 'plante' };
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const quand = (iso) => (iso === aujourdhui() ? "aujourd'hui" : dateCourte(iso));
/** Redessine l'écran sans le faire sauter en haut. */
const redessiner = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };

// --- Carte des jours de l'accueil ---

export const pastilleType = (iso) => { const t = Q.typeJour(iso); return `<button class="type-jour" data-action="type-jour" data-date="${iso}" aria-label="Type de jour : ${Q.TYPES[t]}"><span>${I[ICONES[t]]}${Q.TYPES[t]}${I.bas}</span></button>`; };

export function boutonsJour(iso) {
  // Noté en entier : coche ; commencé : demi-rond, sans mot.
  const b = (action, icone, nom, fait) => {
    const partiel = fait && Q.manque(action, fait).length;
    return `<button class="saisie" data-action="${action}" data-date="${iso}" aria-label="${nom}${fait ? (partiel ? ', commencé' : ', noté') : ''}"><span class="saisie-icone">${I[icone]}${fait ? (partiel ? '<i class="partiel"></i>' : `<i>${I.check}</i>`) : ''}</span>${nom}</button>`;
  };
  return `<div class="saisies">${b('nuit', 'lune', 'Nuit', Q.lire('nuit', iso))}${b('journee', 'soleil', 'Journée', Q.lire('journee', iso))}
    <button class="saisie principale" data-action="noter" data-date="${iso}"><span class="saisie-icone">${I.plus}</span>Noter</button></div>`;
}

export function fenetreType(iso) {
  const actuel = Q.typeJour(iso);
  ouvrirFenetre(`
    <h2>Type de jour <small>${quand(iso)}</small></h2>
    <div class="types">${Object.entries(Q.TYPES).map(([k, nom]) => `<button class="type ${k === actuel ? 'choisi' : ''}" data-type="${k}" aria-pressed="${k === actuel}">${I[ICONES[k]]}${nom}</button>`).join('')}</div>
    <p class="aide">Ne change que ce jour. Ta semaine habituelle se règle dans Réglages, « Types de jour ».</p>`);
  couche.querySelectorAll('[data-type]').forEach((b) => { b.onclick = () => { Q.definirType(iso, b.dataset.type); fermer(); redessiner(); }; });
}

// --- Panneaux ---

const echelle = (c, v, aFaire) => `<div class="echelle${aFaire && v == null ? ' a-faire' : ''}"><p class="titre-choix"><span>${c.nom}</span><small>${c.echelle.join(c.double ? ' · 0 ordinaire · ' : ' → ')}</small></p>
  <div class="intensites notes-couleur" data-groupe role="group" aria-label="${c.nom}"><input type="hidden" name="${c.cle}" value="${v ?? ''}">${valeurs(c.double).map((i) => `<button type="button" class="puce ${v === i ? 'choisi' : ''}" style="--n:${couleurNote(i, c.double)};--t:${encre(i, c.double)}" data-choix="${i}" data-efface>${signe(i, c.double)}</button>`).join('')}</div></div>`;
const nombre = (fd, cle) => { const x = fd.get(cle); return x == null || x === '' ? null : +x; };

/** Un élément masqué dans les réglages reste montré s'il est déjà rempli ce jour-là. */
const champsMontres = (quoi, v) => Q.CHAMPS[quoi].filter((c) => Q.visible(quoi, c.cle) || (c.cle === 'horaires' ? v.couche || v.leve : v[c.cle] != null));

function finir(quoi, iso, nom, valeurs) {
  const avant = Q.lire(quoi, iso);
  if (!Q.noter(quoi, iso, valeurs) && !avant) return toast('Rien à enregistrer : remplis ce que tu veux');
  fermer(); redessiner();
  toast(Q.lire(quoi, iso) ? `${nom} notée` : `${nom} effacée`);
}
const pied = (existe) => `<button class="btn btn-principal btn-large">Enregistrer</button>
  ${existe ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="effacer">Effacer</button></div>' : ''}`;
function brancherEffacer(quoi, iso, nom) {
  const b = couche.querySelector('[data-f="effacer"]');
  if (b) b.onclick = () => { if (!confirmerDeux(b)) return; Q.noter(quoi, iso, {}); fermer(); redessiner(); toast(`${nom} effacée`); };
}

export function fenetreNuit(iso = aujourdhui()) {
  const existe = Q.lire('nuit', iso);
  const v = existe || {};
  const l = champsMontres('nuit', v);
  const a = (cle) => l.some((c) => c.cle === cle);
  const ech = (f) => l.filter((c) => c.echelle && !!c.quand === f).map((c) => echelle(c, v[c.cle], existe)).join('');
  const reveil = ech(true);
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>Nuit <small>${iso === aujourdhui() ? 'dernière' : `du ${dateCourte(ajouterJours(iso, -1))} au ${dateCourte(iso)}`}</small></h2>
      ${a('horaires') ? `<div class="deux-champs">
        <label class="champ"><span>Couché</span><input type="time" name="couche" value="${v.couche || ''}"></label>
        <label class="champ"><span>Levé</span><input type="time" name="leve" value="${v.leve || ''}"></label></div>
        <p class="aide" data-duree></p>` : ''}
      ${a('reveils') ? `<div class="${existe && v.reveils == null ? 'a-faire' : ''}"><p class="titre-choix"><span>Réveils</span></p><div class="choix reveils" data-groupe><input type="hidden" name="reveils" value="${v.reveils ?? ''}">${Q.REVEILS.map((x, i) => `<button type="button" class="puce ${v.reveils === i ? 'choisi' : ''}" data-choix="${i}" data-efface>${x}</button>`).join('')}</div></div>` : ''}
      ${ech(false)}
      ${reveil ? `<h3 class="titre-section">Au réveil</h3>${reveil}` : ''}
      ${repsBilan(v, 'nuit')}
      ${a('texte') ? `<label class="champ"><span>Note <small>facultatif</small></span><textarea name="note-texte" rows="3" autocapitalize="sentences" placeholder="Rêves, réveils, ce qui a joué…">${esc(v.texte || '')}</textarea></label>` : ''}
      ${l.length ? '' : '<p class="aide">Tout est masqué. Réglages, « Ce que je note ».</p>'}
      ${pied(existe)}
    </form>`, (fd) => finir('nuit', iso, 'Nuit', {
    couche: fd.get('couche'), leve: fd.get('leve'), reveils: nombre(fd, 'reveils'), note: nombre(fd, 'note'), forme: nombre(fd, 'forme'), humeur: nombre(fd, 'humeur'),
    etiquettes: fd.getAll('etiquette'),
    texte: String(fd.get('note-texte') || '').trim(),
  }));
  const f = couche.querySelector('form');
  const d = f.querySelector('[data-duree]');
  if (d) {
    const maj = () => { const m = Q.dureeNuit({ couche: f.couche.value, leve: f.leve.value }); d.textContent = m ? `${dureeSeance(m * 60)} au lit` : ''; };
    f.couche.oninput = maj; f.leve.oninput = maj; maj();
  }
  brancherEffacer('nuit', iso, 'Nuit');
}

/**
 * Les repères d'état d'un bilan : ceux qui se cochent là (nuit ou journée), actifs ;
 * et tout repère déjà coché ce jour-là dans ce bilan, même archivé ou réglé ailleurs depuis.
 * Le nom n'apparaît que si « montrer le nom » est coché (v28).
 */
function repsBilan(v, ou) {
  const ici = (t) => (ou === 'nuit' ? ['nuit', 'deux'] : ['jour', 'deux']).includes(Q.quandDe(t));
  const l = Q.etiquettes().filter((t) => (ici(t) && !t.archive) || v.etiquettes?.includes(t.id));
  if (!l.length) return '';
  return `<div><p class="titre-choix">Repères</p><div class="choix reperes-etat">${l.map((t) => `<label class="puce puce-case"><input type="checkbox" name="etiquette" value="${t.id}" ${v.etiquettes?.includes(t.id) ? 'checked' : ''}>${esc(Q.texteEtiquette(t, t.montrerNom))}</label>`).join('')}</div></div>`;
}
const repsJournee = (v) => repsBilan(v, 'jour');

export function fenetreJournee(iso = aujourdhui()) {
  const existe = Q.lire('journee', iso);
  const v = existe || {};
  const l = champsMontres('journee', v);
  const faits = l.filter((c) => c.fait);
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>Journée <small>${quand(iso)}</small></h2>
      ${l.filter((c) => c.echelle).map((c) => echelle(c, v[c.cle], existe)).join('')}
      ${l.some((c) => c.etats) ? `<div class="${existe && !v.appetit ? 'a-faire' : ''}"><p class="titre-choix"><span>Appétit</span></p><div class="choix appetit" data-groupe role="group" aria-label="Appétit"><input type="hidden" name="appetit" value="${v.appetit || ''}">${Object.entries(Q.APPETITS).map(([k, x]) => `<button type="button" class="puce ${v.appetit === k ? 'choisi' : ''}" data-choix="${k}" data-efface>${x.nom}</button>`).join('')}</div><p class="aide" data-aide-appetit aria-live="polite"></p></div>` : ''}
      ${faits.length ? `<div><p class="titre-choix">Ce qu'il y a eu</p><div class="choix">${faits.map((c) => `<label class="puce puce-case"><input type="checkbox" name="${c.cle}" ${v[c.cle] ? 'checked' : ''}>${c.nom}</label>`).join('')}</div></div>` : ''}
      ${repsJournee(v)}
      ${l.some((c) => c.cle === 'texte') ? `<label class="champ"><span>Note <small>facultatif</small></span><textarea name="note-texte" rows="3" autocapitalize="sentences" placeholder="Avec le recul, c'était comment ?">${esc(v.texte || '')}</textarea></label>` : ''}
      ${l.length ? '' : '<p class="aide">Tout est masqué. Réglages, « Ce que je note ».</p>'}
      ${pied(existe)}
    </form>`, (fd) => finir('journee', iso, 'Journée', {
    ...Object.fromEntries(Q.CHAMPS.journee.filter((c) => c.echelle).map((c) => [c.cle, nombre(fd, c.cle)])),
    ...Object.fromEntries(Q.CHAMPS.journee.filter((c) => c.fait).map((c) => [c.cle, fd.has(c.cle)])),
    appetit: fd.get('appetit') || '',
    etiquettes: fd.getAll('etiquette'),
    texte: String(fd.get('note-texte') || '').trim(),
  }));
  const aide = couche.querySelector('[data-aide-appetit]');
  if (aide) {
    const maj = () => { aide.textContent = Q.APPETITS[couche.querySelector('[name=appetit]').value]?.aide || ''; };
    aide.previousElementSibling.addEventListener('click', () => setTimeout(maj)); maj();
  }
  brancherEffacer('journee', iso, 'Journée');
}

// --- Listes du carnet ---

const entete = (sous, titre, bouton = '') => `<header class="bandeau-tete"><div class="bandeau-ligne">
    <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
    <div class="bandeau-titre"><small>${sous}</small><h1>${titre}</h1></div>${bouton}</div></header>`;

function vueListe(quoi, titre, sous, vide, ligne) {
  flottant.innerHTML = '';
  const l = Q.liste(quoi);
  const mois = new Map();
  l.forEach((x) => { const m = x.date.slice(0, 7); if (!mois.has(m)) mois.set(m, []); mois.get(m).push(x); });
  app.innerHTML = `${entete(sous, titre, `<button class="bouton-tete court" data-action="${quoi}" data-date="${aujourdhui()}">${I[Q.lire(quoi, aujourdhui()) ? 'crayon' : 'plus']} Aujourd'hui</button>`)}
    ${l.length ? [...mois].map(([m, jours]) => `<h3 class="titre-section">${new Date(`${m}-15T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h3>
      <ul class="historique">${jours.map((x) => { const [principal, detail, texte] = ligne(x); return `<li><button class="ligne-histo ligne-jour" data-action="${quoi}" data-date="${x.date}">
        <span class="note-jour ${x.note == null ? 'sans' : ''}" ${x.note == null ? '' : `style="background:${couleurNote(x.note, true)};color:${encre(x.note, true)}"`}>${x.note == null ? '·' : signe(x.note, true)}</span>
        <span class="histo-texte"><strong>${dateCourte(x.date)}<span class="lj-type">${I[ICONES[Q.typeJour(x.date)]]}</span>${principal}</strong>${detail ? `<small>${detail}</small>` : ''}${texte ? `<small class="exo-note lj-texte">${esc(texte)}</small>` : ''}</span>
        <span class="chevron-droit">${I.droite}</span></button></li>`; }).join('')}</ul>`).join('')
    : `<p class="vide">${vide}</p>`}
    <p class="aide centre">Un jour oublié ? Choisis-le sur l'accueil pour le compléter.</p>`;
  window.scrollTo(0, 0);
}
const val = (nom, x, double) => (x == null ? '' : `${nom} ${signe(x, double)}${double ? '' : '/10'}`);
const joindre = (...l) => l.filter(Boolean).join(' · ');

export const vueNuits = () => vueListe('nuit', 'Nuits', 'Sommeil et réveil', 'Aucune nuit notée. Au réveil, touche « Nuit » sur l\'accueil.', (n) => {
  const d = Q.dureeNuit(n);
  return [d ? dureeSeance(d * 60) : '', joindre(n.couche || n.leve ? `${n.couche || '?'} → ${n.leve || '?'}` : '', n.reveils == null ? '' : n.reveils === 0 ? 'aucun réveil' : `${n.reveils === 3 ? '3 réveils ou plus' : `${n.reveils} réveil${n.reveils > 1 ? 's' : ''}`}`, val('forme', n.forme, true), val('humeur', n.humeur, true)), n.texte];
});
export const vueJournees = () => vueListe('journee', 'Journées', 'Le soir, avec le recul', 'Aucune journée notée. Le soir, touche « Journée » sur l\'accueil.', (j) => [
  '', joindre(val('forme', j.forme, true), val('humeur', j.humeur, true), val('stress', j.stress), val('colère', j.colere), { sans: 'sans appétit', normal: 'appétit normal', bon: 'bon appétit' }[j.appetit], j.sortie && 'sortie', j.cheat && 'cheat meal', j.alcool && 'alcool'), j.texte]);

// --- Réglages ---

export function vueCeQueJeNote() {
  flottant.innerHTML = '';
  const bloc = (quoi, titre) => `<h3 class="titre-section">${titre}</h3><div class="menu">${Q.CHAMPS[quoi].map((c) => `<label class="ligne-menu interrupteur"><span class="lm-texte"><strong>${c.nom}</strong>${c.quand ? `<small>${c.quand}</small>` : ''}</span><input type="checkbox" data-montrer="${quoi}.${c.cle}" ${Q.visible(quoi, c.cle) ? 'checked' : ''}><span class="lm-bascule"></span></label>`).join('')}</div>`;
  const reps = Q.etiquettes().slice().sort((a, b) => !!a.archive - !!b.archive);
  app.innerHTML = `${entete('Réglages', 'Ce que je note')}
    ${bloc('nuit', 'Nuit')}${bloc('journee', 'Journée')}
    <h3 class="titre-section">Repères d'état</h3>
    <div class="menu">${reps.map((t) => `<button class="ligne-menu${t.archive ? ' en-pause' : ''}" data-repere-etat="${t.id}"><span class="emoji-repere">${esc(t.emoji)}</span><span class="lm-texte"><strong>${t.nom ? esc(t.nom) : '<em>sans nom</em>'}</strong><small>${t.archive ? 'Archivé · ' : ''}${Q.QUAND[Q.quandDe(t)].nom} · ${Q.joursAvec(t.id)} jour${Q.joursAvec(t.id) > 1 ? 's' : ''} · ${t.montrerNom && t.nom ? 'nom visible' : 'emoji seul'}</small></span></button>`).join('')}
      <button class="ligne-menu" data-repere-etat="">${I.plus}<span class="lm-texte"><strong>Nouveau repère</strong><small>Un emoji, un nom si tu veux ; coché dans le bilan de la journée</small></span></button></div>
    <p class="aide centre">Masquer un élément ne supprime rien de ce qui est déjà noté.</p>`;
  app.querySelectorAll('[data-repere-etat]').forEach((b) => { b.onclick = () => fenetreRepereEtat(Q.etiquette(b.dataset.repereEtat)); });
  window.scrollTo(0, 0);
}

/** Petite perle d'exemple, aux couleurs de la vue d'ensemble. */
const pastilleQuand = (k) => `<i class="q-${k}" aria-hidden="true"></i>`;

function fenetreRepereEtat(t) {
  const nouveau = !t;
  t = t || { emoji: '', nom: '', montrerNom: false };
  ouvrirFenetre(`<form class="form-repere-etat"><h2>${nouveau ? 'Nouveau repère' : 'Repère'}</h2>
    <div class="deux"><label class="champ"><span>Emoji</span><input name="emoji" required maxlength="8" autocomplete="off" value="${esc(t.emoji)}" placeholder="🎧"></label>
    <label class="champ"><span>Nom <small>facultatif</small></span><input name="nom" maxlength="40" autocomplete="off" value="${esc(t.nom || '')}"></label></div>
    <label class="puce puce-case"><input type="checkbox" name="montrerNom" ${t.montrerNom ? 'checked' : ''}>Montrer le nom</label>
    <p class="aide">Partout : pastilles des bilans, vue d'ensemble, lecture d'un jour. Sinon, l'emoji seul.</p>
    <div><p class="titre-choix">Où le noter</p>
      <div class="choix-quand">${Object.entries(Q.QUAND).map(([k, x]) => `<label class="quand-option"><input type="radio" name="quand" value="${k}" ${Q.quandDe(t) === k ? 'checked' : ''}><span><strong>${x.nom} ${pastilleQuand(k)}</strong><small>${x.aide}</small></span></label>`).join('')}</div>
      <p class="aide">Dans la vue d'ensemble : <span class="legende-quand"><i class="q-jour"></i>journée</span> <span class="legende-quand"><i class="q-nuit"></i>nuit</span> <span class="legende-quand"><i class="q-deux"></i>nuit et journée</span>. Changer ce réglage plus tard ne déplace rien de ce qui est déjà coché.</p></div>
    <button class="btn btn-principal btn-large">Enregistrer</button>
    ${nouveau ? '' : `<div class="actions-sec"><button type="button" class="lien" data-archiver>${t.archive ? 'Remettre dans le bilan' : 'Archiver (l\'historique reste)'}</button></div>`}</form>`, (fd) => {
    const emoji = String(fd.get('emoji') || '').trim();
    if (!emoji) return toast('Choisis un emoji');
    Object.assign(t, { emoji, nom: String(fd.get('nom') || '').trim(), montrerNom: fd.has('montrerNom'), quand: fd.get('quand') || 'jour' });
    Q.enregistrerEtiquette(t); fermer(); vueCeQueJeNote(); toast(nouveau ? 'Repère créé' : 'Repère enregistré');
  });
  couche.querySelector('[data-archiver]')?.addEventListener('click', () => { t.archive = !t.archive; if (!t.archive) delete t.archive; Q.enregistrerEtiquette(t); fermer(); vueCeQueJeNote(); toast(t.archive ? 'Archivé' : 'Remis dans le bilan'); });
}

export function vueSemaineType() {
  flottant.innerHTML = '';
  const t = Q.semaineType();
  app.innerHTML = `${entete('Réglages', 'Types de jour')}
    <h3 class="titre-section">Ma semaine habituelle</h3>
    <div class="menu">${JOURS.map((j, i) => `<div class="ligne-semaine"><strong>${j}</strong><span>${Object.entries(Q.TYPES).map(([k, nom]) => `<button class="type-mini ${t[i] === k ? 'choisi' : ''}" data-action="semaine-type" data-i="${i}" data-type="${k}" aria-label="${j} : ${nom}" aria-pressed="${t[i] === k}">${I[ICONES[k]]}</button>`).join('')}</span></div>`).join('')}</div>
    <p class="legende-types">${Object.entries(Q.TYPES).map(([k, nom]) => `<span>${I[ICONES[k]]}${nom}</span>`).join('')}</p>
    <p class="aide centre">Un jour différent se change sur l'accueil. Modifier cette semaine plus tard ne touchera pas les jours passés.</p>`;
  window.scrollTo(0, 0);
}
export function choisirSemaine(b) {
  Q.definirSemaine(+b.dataset.i, b.dataset.type);
  b.parentElement.querySelectorAll('.type-mini').forEach((x) => { x.classList.toggle('choisi', x === b); x.setAttribute('aria-pressed', x === b); });
}
