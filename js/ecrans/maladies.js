// Écrans : maladies (malade, convalescence, guéri) et suivis au long cours (allergies, maladies chroniques).
import * as M from '../maladies.js';
import * as S from '../store.js';
import * as G from '../graph.js';
import { aujourdhui, bilan, dateCourte, kg, uid } from '../calc.js';
import { I } from '../icones.js';
import { route } from '../navigation.js';
import { actions, ajouterJours, aller, app, confirmerDeux, couche, ecartJours, esc, fermer, flottant, maintenantHM, majuscule, num, ouvrirFenetre, toast } from '../ui.js';

const COULEURS = { malade: '#f6e3d3', convalescence: '#e9f4f5' };
const j = (n) => `${n} j`;
const degres = (t) => `${t.toLocaleString('fr-FR')} °C`;
const quandPoint = (x) => `${dateCourte(x.date)}${x.heure ? ` · ${x.heure}` : ''}`;
const entete = (sous, titre, acts = [], modifier = '') => `<header class="bandeau-tete">
    <div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      ${modifier ? `<button class="bandeau-titre titre-modifiable" ${modifier}><small>${sous}</small><h1>${titre} <span class="crayon">${I.crayon}</span></h1></button>` : `<div class="bandeau-titre"><small>${sous}</small><h1>${titre}</h1></div>`}
    </div>${acts.length ? actions(acts) : ''}</header>`;

// --- Morceaux de formulaire ---
const echelle = (v) => `<div class="echelle"><p class="titre-choix"><span>Intensité</span><small>rien → cloué au lit</small></p>
  <div class="intensites" data-groupe role="group" aria-label="Intensité"><input type="hidden" name="intensite" value="${v ?? ''}">${Array.from({ length: 11 }, (_, i) => `<button type="button" class="puce ${v === i ? 'choisi' : ''}" data-choix="${i}">${i}</button>`).join('')}</div></div>`;
const choix = (nom, liste, actuel) => `<div class="choix choix-type" data-groupe><input type="hidden" name="${nom}" value="${actuel || ''}">${Object.entries(liste).map(([k, t]) => `<button type="button" class="puce ${k === actuel ? 'choisi' : ''}" data-choix="${k}">${t}</button>`).join('')}</div>`;
function champsSymptomes(actuels = []) {
  // Les symptômes ajoutés à la main dans d'autres points sont proposés aussi.
  const connus = [...new Set([...M.SYMPTOMES, ...M.maladies().flatMap((m) => m.points.flatMap((x) => x.symptomes || [])), ...actuels])];
  return `<div><p class="titre-choix">Ce que tu as <small>plusieurs choix</small></p>
    <div class="choix">${connus.map((x) => `<label class="puce puce-case"><input type="checkbox" name="symptome" value="${esc(x)}" ${actuels.includes(x) ? 'checked' : ''}>${esc(x)}</label>`).join('')}</div>
    <label class="champ autre-symptome"><input name="autre" autocomplete="off" autocapitalize="sentences" placeholder="Autre chose ?" aria-label="Autre symptôme"></label></div>`;
}
const champTemperature = (v) => `<label class="champ"><span>Température <small>si tu l'as prise</small></span><input name="temperature" inputmode="decimal" autocomplete="off" placeholder="38,4" value="${v ? String(v).replace('.', ',') : ''}"></label>`;
/** Lit intensité, symptômes et température ; null (avec un message) si quelque chose ne va pas. */
function lirePoint(fd) {
  const i = fd.get('intensite');
  if (i === '' || i == null) { toast("Choisis l'intensité, de 0 à 10"); return null; }
  const t = String(fd.get('temperature') || '').trim();
  const temperature = t ? num(t) : null;
  if (t && !(temperature >= 33 && temperature <= 43)) { toast('Vérifie la température, par exemple 38,4'); return null; }
  const symptomes = fd.getAll('symptome');
  for (const x of String(fd.get('autre') || '').split(',')) { const s = majuscule(x); if (s && !symptomes.includes(s)) symptomes.push(s); }
  return { intensite: +i, symptomes, ...(temperature ? { temperature } : {}) };
}
const bornes = (max = aujourdhui()) => `max="${max}"`;

// --- Maladies ---

/** « Malade · 3 j » ou « Convalescence · 13 j ». */
export function resumeEtat(m) {
  const etat = M.etatDe(m);
  if (etat === 'gueri') return `Guéri le ${dateCourte(M.finDe(m))}`;
  return `${M.ETATS[etat]} · ${j(M.periodes(m).at(-1)?.jours || 0)}`;
}

export function vueMaladies() {
  flottant.innerHTML = '';
  const tri = (l) => l.slice().sort((a, b) => M.debutDe(b).localeCompare(M.debutDe(a)));
  const ouvertes = tri(M.ouvertes()), finies = tri(M.maladies().filter((m) => M.etatDe(m) === 'gueri'));
  const ligne = (m) => {
    const b = M.bilanMaladie(m);
    return `<button class="ligne-menu" data-action="maladie" data-id="${m.id}">${I.thermometre}<span><strong>${esc(M.nomDe(m))}</strong><small>${M.etatDe(m) === 'gueri'
      ? `${dateCourte(M.debutDe(m))} → ${dateCourte(M.finDe(m))} · ${j(b.malade)} malade${b.convalescence ? ` · ${j(b.convalescence)} convalescence` : ''}` : resumeEtat(m)}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
  };
  app.innerHTML = `${entete('Du début à la guérison', 'Maladies', [['nouvelle-maladie', 'plus', 'Nouvelle maladie']])}
    ${ouvertes.length ? `<h3 class="titre-section">En cours</h3><div class="menu">${ouvertes.map(ligne).join('')}</div>` : ''}
    ${finies.length ? `<h3 class="titre-section">Guéries</h3><div class="menu">${finies.map(ligne).join('')}</div>` : ''}
    ${M.maladies().length ? '' : '<p class="vide">Rhume, gastro, migraine… Note le début, puis quelques points quand ça change. Les jours malade et la convalescence sont comptés à part.</p>'}`;
  window.scrollTo(0, 0);
}

function graphe(m) {
  const debut = M.debutDe(m), fin = M.finDe(m) || aujourdhui();
  const d0 = ajouterJours(debut, -3);
  const d1 = ecartJours(d0, fin) < 13 ? ajouterJours(d0, 13) : fin;
  const jours = ecartJours(d0, d1) + 1;
  const { seances, libres } = S.activiteEntre(d0, d1);
  const jDe = (x) => ecartJours(d0, x.date) + (x.heure ? (+x.heure.slice(0, 2) * 60 + +x.heure.slice(3)) / 1440 - 0.5 : 0);
  const points = m.points.map((x) => ({ j: jDe(x), y: x.intensite, tip: `${x.intensite}/10 · ${quandPoint(x)}${x.symptomes?.length ? `\n${x.symptomes.join(', ')}` : ''}${x.temperature ? `\n${degres(x.temperature)}` : ''}` }));
  const marques = [
    ...seances.map((x) => ({ j: ecartJours(d0, x.date), couleur: x.couleur, tip: `${x.nom} · ${x.programmeNom}\n${dateCourte(x.date)} · ${kg(Math.round(bilan(x).tonnage))} kg` })),
    ...libres.map((x) => ({ j: ecartJours(d0, x.date), libre: true, tip: `${x.nom}\n${dateCourte(x.date)} · activité libre` })),
  ];
  const fonds = M.periodes(m).map((p) => ({ de: ecartJours(d0, p.de), a: ecartJours(d0, p.a), couleur: COULEURS[p.etat] }));
  const etiquettes = [{ j: 0, texte: dateCourte(d0) }, ...(ecartJours(debut, d1) > 4 ? [{ j: 3, texte: 'début' }] : []), { j: jours - 1, texte: d1 === aujourdhui() ? "aujourd'hui" : dateCourte(d1) }];
  // « début » tombe à côté de la première date quand la période est longue : on garde alors la première étiquette seule.
  if (jours > 24 && etiquettes.length === 3) etiquettes.splice(1, 1);
  return `${G.suiviBlessure({ jours, points, seances: marques, periode: [3, 3], fonds, etiquettes })}
    <p class="legende-splits"><span><i style="--c:${COULEURS.malade}"></i>Malade</span><span><i style="--c:${COULEURS.convalescence}"></i>Convalescence</span>${marques.length ? '<span>Petits carrés : tes séances</span>' : ''}</p>`;
}

export function vueMaladie(m) {
  flottant.innerHTML = '';
  const b = M.bilanMaladie(m), etat = M.etatDe(m);
  const chiffre = (v, t) => `<span><b>${v}</b><small>${t}</small></span>`;
  const der = m.points.at(-1);
  app.innerHTML = `${entete(`${M.TYPES[m.type]} · depuis le ${dateCourte(M.debutDe(m))}`, esc(M.nomDe(m)), [['point-maladie', 'plus', 'Nouveau point', `data-id="${m.id}"`], ['pdf-maladie', 'pdf', 'PDF', `data-id="${m.id}"`]], `data-action="modifier-maladie" data-id="${m.id}"`)}
    <div class="carte-graphe">
      ${m.points.length ? graphe(m) : '<p class="aide">Pas encore de point.</p>'}
      <div class="cc-chiffres chiffres-maladie">${chiffre(j(b.malade), 'malade')}${b.convalescence ? chiffre(j(b.convalescence), 'convalescence') : ''}${b.pic == null ? '' : chiffre(`${b.pic}/10`, 'au pic')}${b.temperature ? chiffre(degres(b.temperature), 'maximum') : ''}</div>
    </div>
    ${M.touxLongue(m) ? '<p class="note-sante">Tu notes une toux depuis plus de 8 semaines. C\'est le moment d\'en parler à un médecin, même si elle est légère.</p>' : ''}
    <h3 class="titre-section">Où tu en es</h3>
    <div class="etapes">${Object.entries(M.ETATS).map(([k, t]) => `<button class="${k === etat ? 'choisi' : ''}" data-action="etape-maladie" data-id="${m.id}" data-etat="${k}" aria-pressed="${k === etat}">${t}</button>`).join('')}</div>
    ${etat === 'convalescence' ? `<p class="aide">${der?.symptomes?.length ? `Au dernier point : ${esc(der.symptomes.join(', ').toLowerCase())}. ` : ''}Le suivi reste ouvert, mais ces jours ne comptent plus comme des jours malade.</p>` : ''}
    ${m.note ? `<p class="note-seance">${esc(m.note)}</p>` : ''}
    <div class="menu etapes-dates">${m.etapes.map((e, i) => `<button class="ligne-menu" data-action="date-etape" data-id="${m.id}" data-i="${i}"><span><strong>${M.ETATS[e.etat]}</strong></span><span class="etape-date">depuis le ${dateCourte(e.depuis)}</span><span class="chevron-droit">${I.droite}</span></button>`).join('')}</div>
    <h3 class="titre-section">Points</h3>
    <ul class="historique">${m.points.slice().reverse().map((x) => `<li><button class="ligne-histo" data-action="editer-point-maladie" data-id="${m.id}" data-point="${x.id}">
      <span class="intensite" style="--i:${x.intensite}"><b>${x.intensite}</b></span>
      <span class="histo-texte"><strong>${quandPoint(x)}${x.temperature ? ` · ${degres(x.temperature)}` : ''}</strong><small>${esc([x.symptomes?.join(', '), x.note].filter(Boolean).join(' · ')) || 'sans détail'}</small></span>
      <span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>
    <div class="pied"><button class="lien danger" data-action="supprimer-maladie" data-id="${m.id}">Supprimer ce suivi</button></div>`;
  window.scrollTo(0, 0);
}
const revoir = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };

export function fenetreMaladie(m, jour = aujourdhui()) {
  const nouvelle = !m;
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${nouvelle ? 'Maladie <small>nouveau suivi</small>' : 'Modifier le suivi'}</h2>
      ${choix('type', M.TYPES, m?.type)}
      <label class="champ"><span>Nom <small>facultatif</small></span><input name="nom" autocomplete="off" autocapitalize="sentences" value="${esc(m?.nom || '')}" placeholder="Rhume, gastro, migraine…"></label>
      ${nouvelle ? `<label class="champ"><span>Début</span><input type="date" name="debut" value="${jour}" ${bornes()} required></label>
        ${echelle(null)}${champsSymptomes()}${champTemperature()}` : `<label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences" placeholder="Traitement, ce qu'a dit le médecin…">${esc(m.note || '')}</textarea></label>`}
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const type = fd.get('type'), nom = majuscule(fd.get('nom'));
    if (!type) return toast('Choisis le genre de maladie');
    if (!nouvelle) { m.type = type; m.nom = nom; m.note = String(fd.get('note') || '').trim(); S.enregistrer(); fermer(); return revoir(); }
    const p = lirePoint(fd);
    if (!p) return undefined;
    const debut = fd.get('debut') || jour;
    // L'intensité est celle du jour où l'on note, même si la maladie a commencé avant.
    const date = jour < debut ? debut : jour;
    const n = M.creerMaladie({ type, nom, debut, point: { date, ...(date === aujourdhui() ? { heure: maintenantHM() } : {}), ...p, note: '' } });
    fermer(); return aller(`#/maladie/${n.id}`);
  });
}

export function fenetrePointMaladie(m, point, jour = aujourdhui()) {
  const der = m.points.at(-1);
  const v = point || { date: jour, heure: jour === aujourdhui() ? maintenantHM() : '', intensite: null, symptomes: der?.symptomes || [], note: '' };
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${esc(M.nomDe(m))} <small>${point ? 'modifier le point' : 'nouveau point'}</small></h2>
      ${echelle(v.intensite)}${champsSymptomes(v.symptomes || [])}${champTemperature(v.temperature)}
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences">${esc(v.note || '')}</textarea></label>
      <div class="deux-champs">
        <label class="champ"><span>Date</span><input type="date" name="date" value="${v.date}" ${bornes()} required></label>
        <label class="champ"><span>Heure</span><input type="time" name="heure" value="${v.heure || ''}"></label></div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${point ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer ce point</button></div>' : ''}
    </form>`, (fd) => {
    const p = lirePoint(fd);
    if (!p) return;
    const heure = fd.get('heure');
    M.noterPoint(m, { id: point?.id || uid('pt'), date: fd.get('date') || jour, ...(heure ? { heure } : {}), ...p, note: String(fd.get('note') || '').trim() });
    fermer(); toast('Point noté'); revoir();
  });
  const sp = couche.querySelector('[data-f="supprimer"]');
  if (sp) sp.onclick = () => { if (!confirmerDeux(sp)) return; M.retirerPoint(m, point.id); fermer(); revoir(); };
}

/** Changer d'étape : depuis quand ? */
export function fenetreEtape(m, etat) {
  if (etat === M.etatDe(m)) return;
  const texte = { malade: 'De nouveau malade depuis', convalescence: 'En convalescence depuis', gueri: 'Guéri depuis' }[etat];
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${M.ETATS[etat]}</h2>
      <p class="aide">${{ malade: 'La maladie repart : ces jours comptent à nouveau comme malade.', convalescence: "Le plus dur est passé, mais il reste quelque chose : toux, fatigue…", gueri: 'Plus aucun symptôme : le suivi se ferme.' }[etat]}</p>
      <label class="champ"><span>${texte}</span><input type="date" name="depuis" value="${aujourdhui()}" min="${M.debutDe(m)}" ${bornes()} required></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const souci = M.passerEtape(m, etat, fd.get('depuis'));
    if (souci) return toast(souci);
    fermer(); if (etat === 'gueri') toast('Guéri : bonne nouvelle !');
    return revoir();
  });
}
export function fenetreDateEtape(m, i) {
  const e = m.etapes[i];
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${M.ETATS[e.etat]}</h2>
      <label class="champ"><span>${i ? 'Depuis le' : 'Début de la maladie'}</span><input type="date" name="depuis" value="${e.depuis}" ${bornes()} required></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${i ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="retirer">Retirer cette étape</button></div>' : ''}
    </form>`, (fd) => {
    const souci = M.daterEtape(m, i, fd.get('depuis'));
    if (souci) return toast(souci);
    fermer(); return revoir();
  });
  const b = couche.querySelector('[data-f="retirer"]');
  if (b) b.onclick = () => { if (!confirmerDeux(b)) return; M.retirerEtape(m, i); fermer(); revoir(); };
}

// --- Au long cours ---

const resumePoussees = (c) => {
  const enCours = M.pousseeEnCours(c);
  if (enCours) return `Poussée en cours · ${j(M.joursPoussee(enCours))}`;
  const der = c.poussees.at(-1);
  return der ? `Dernière poussée : ${dateCourte(der.debut)}` : M.TYPES_LONG[c.type];
};
export function vueLongCours() {
  flottant.innerHTML = '';
  const l = M.longcours();
  app.innerHTML = `${entete('Allergies, maladies chroniques', 'Au long cours', [['nouvelle-condition', 'plus', 'Ajouter']])}
    ${l.length ? `<div class="menu">${l.map((c) => `<button class="ligne-menu" data-action="condition" data-id="${c.id}">${I.feuille}<span><strong>${esc(c.nom)}</strong><small>${resumePoussees(c)}</small></span><span class="chevron-droit">${I.droite}</span></button>`).join('')}</div>`
    : '<p class="vide">Ce qui est là pour longtemps : allergie, asthme, maladie auto-immune… Une fiche pour chaque, avec ses poussées.</p>'}`;
  window.scrollTo(0, 0);
}

export function vueCondition(c) {
  flottant.innerHTML = '';
  const enCours = M.pousseeEnCours(c);
  const annees = new Map();
  for (const p of c.poussees.slice().reverse()) { const a = p.debut.slice(0, 4); if (!annees.has(a)) annees.set(a, []); annees.get(a).push(p); }
  app.innerHTML = `${entete(M.TYPES_LONG[c.type] + (c.depuis ? ` · depuis ${esc(c.depuis)}` : ''), esc(c.nom), [enCours ? ['poussee', 'check', 'Poussée en cours', `data-id="${c.id}" data-poussee="${enCours.id}"`] : ['poussee', 'plus', 'Nouvelle poussée', `data-id="${c.id}"`]], `data-action="modifier-condition" data-id="${c.id}"`)}
    ${c.note ? `<p class="note-seance texte-libre">${esc(c.note)}</p>` : ''}
    ${[...annees].map(([a, l]) => `<h3 class="titre-section">${a} · ${l.length} poussée${l.length > 1 ? 's' : ''} · ${j(l.reduce((t, p) => t + M.joursPoussee(p), 0))}</h3>
      <ul class="historique">${l.map((p) => `<li><button class="ligne-histo" data-action="poussee" data-id="${c.id}" data-poussee="${p.id}">
        <span class="intensite" style="--i:${p.intensite || 0}"><b>${p.intensite ?? '–'}</b></span>
        <span class="histo-texte"><strong>${dateCourte(p.debut)} → ${p.fin ? dateCourte(p.fin) : 'en cours'} · ${j(M.joursPoussee(p))}</strong>${p.note ? `<small>${esc(p.note)}</small>` : ''}</span>
        <span class="chevron-droit">${I.droite}</span></button></li>`).join('')}</ul>`).join('') || '<p class="vide">Aucune poussée notée.</p>'}
    <div class="pied"><button class="lien danger" data-action="supprimer-condition" data-id="${c.id}">Supprimer cette fiche</button></div>`;
  window.scrollTo(0, 0);
}

export function fenetreCondition(c) {
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${c ? 'Modifier la fiche' : 'Au long cours'}</h2>
      <label class="champ"><span>Quoi ?</span><input name="nom" required autocomplete="off" autocapitalize="sentences" value="${esc(c?.nom || '')}" placeholder="Pollen de graminées, asthme…"></label>
      ${choix('type', M.TYPES_LONG, c?.type)}
      <label class="champ"><span>Depuis <small>facultatif</small></span><input name="depuis" autocomplete="off" value="${esc(c?.depuis || '')}" placeholder="2015, l'enfance…"></label>
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences" placeholder="Traitement, ce qui déclenche, ce qui soulage…">${esc(c?.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const nom = majuscule(fd.get('nom'));
    if (!nom) return toast('Donne un nom');
    if (!fd.get('type')) return toast('Choisis le genre');
    const id = c?.id || uid('lc');
    M.enregistrerCondition({ id, nom, type: fd.get('type'), depuis: String(fd.get('depuis') || '').trim(), note: String(fd.get('note') || '').trim() });
    fermer(); return c ? revoir() : aller(`#/condition/${id}`);
  });
}

export function fenetrePoussee(c, p, jour = aujourdhui()) {
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${esc(c.nom)} <small>${p ? 'poussée' : 'nouvelle poussée'}</small></h2>
      <div class="deux-champs">
        <label class="champ"><span>Début</span><input type="date" name="debut" value="${p?.debut || jour}" ${bornes()} required></label>
        <label class="champ"><span>Fin <small>vide : en cours</small></span><input type="date" name="fin" value="${p?.fin || ''}" ${bornes()}></label></div>
      ${echelle(p?.intensite).replace('>Intensité<', '>Au plus fort<')}
      <label class="champ"><span>Note <small>facultatif</small></span><textarea name="note" rows="3" autocapitalize="sentences">${esc(p?.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${p ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cette poussée</button></div>' : ''}
    </form>`, (fd) => {
    const debut = fd.get('debut'), fin = fd.get('fin') || null, i = fd.get('intensite');
    if (fin && fin < debut) return toast('La fin est avant le début');
    if (!fin && c.poussees.some((x) => !x.fin && x.id !== p?.id)) return toast('Une poussée est déjà en cours');
    M.enregistrerPoussee(c, { id: p?.id || uid('ps'), debut, fin, ...(i === '' || i == null ? {} : { intensite: +i }), note: String(fd.get('note') || '').trim() });
    fermer(); toast('Poussée notée'); return revoir();
  });
  const b = couche.querySelector('[data-f="supprimer"]');
  if (b) b.onclick = () => { if (!confirmerDeux(b)) return; M.supprimerPoussee(c, p.id); fermer(); revoir(); };
}
