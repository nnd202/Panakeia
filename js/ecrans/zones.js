// Écrans : zones du corps (plusieurs suivis vus ensemble) et description d'une douleur.
import * as G from '../graph.js';
import * as S from '../store.js';
import * as Z from '../zones.js';
import { aujourdhui, bilan, dateCourte, kg } from '../calc.js';
import { I } from '../icones.js';
import { route } from '../navigation.js';
import { actions, ajouterJours, aller, app, confirmerDeux, couche, ecartJours, esc, fermer, flottant, majuscule, ouvrirFenetre, toast } from '../ui.js';

const TEINTES = ['#e1f1f4', '#f5e9d9', '#ece7f6', '#e6f1e6'];
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
const bornesSuivi = (b) => `${dateCourte(b.debut)} → ${b.fin ? dateCourte(b.fin) : "aujourd'hui"}`;
const revoir = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };

// --- Décrire une douleur ---

const LIGNES = [['Où exactement', (d) => d.ou], ['Sensation', (d) => d.sensations?.join(', ')], ['Ce qui la réveille', (d) => d.reveille?.join(', ')], ['À ton avis', (d) => Z.AVIS[d.avis]]];

/** Dans la fiche d'un suivi : la zone, puis la description. */
export function blocDescription(b) {
  const z = Z.zone(b.zone), d = b.details || {};
  const l = LIGNES.map(([t, f]) => [t, f(d)]).filter(([, v]) => v);
  const ligne = (action, id, icone, titre, sous) => `<button class="ligne-menu" data-action="${action}" data-id="${id}">${I[icone]}<span><strong>${titre}</strong><small>${sous}</small></span><span class="chevron-droit">${I.droite}</span></button>`;
  return `<div class="menu bloc-zone">
      ${z ? ligne('zone', z.id, 'liste', `Zone : ${esc(z.nom)}`, `${pl(Z.suivis(z).length, 'suivi')} vus ensemble`) : S.blessures().length > 1 ? ligne('regrouper', b.id, 'liste', 'Regrouper dans une zone', 'Avec un autre suivi au même endroit, sans les fusionner') : ''}
      ${ligne('decrire', b.id, 'crayon', l.length ? 'Description' : 'Décrire cette douleur', l.length ? l.map(([t, v]) => `${t} : ${esc(v)}`).join('<br>') : 'Où exactement, ce que ça fait, ce qui la réveille')}
    </div>${d.sensations?.some((x) => x === 'Fourmillements' || x === 'Se propage') ? '<p class="note-sante">Des fourmillements ou une douleur qui se propage : dis-le à un médecin ou à un kiné, c\'est utile pour trouver d\'où ça vient.</p>' : ''}`;
}

export function fenetreDecrire(b) {
  const d = b.details || {};
  const connus = (cle, base) => [...new Set([...base, ...S.blessures().flatMap((x) => x.details?.[cle] || [])])];
  const cases = (cle, base) => `<div class="choix">${connus(cle, base).map((x) => `<label class="puce puce-case"><input type="checkbox" name="${cle}" value="${esc(x)}" ${d[cle]?.includes(x) ? 'checked' : ''}>${esc(x)}</label>`).join('')}</div>`;
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${esc(b.nom)} <small>décrire</small></h2>
      <p class="aide">Tout est facultatif. C'est ce qui aide à voir si deux douleurs proches sont la même.</p>
      <label class="champ"><span>Où exactement ?</span><input name="ou" autocomplete="off" autocapitalize="sentences" value="${esc(d.ou || '')}" placeholder="En haut, côté hanche, en profondeur…"></label>
      <div><p class="titre-choix">Ça fait quoi ?</p>${cases('sensations', Z.SENSATIONS)}</div>
      <div><p class="titre-choix">Ce qui la réveille</p>${cases('reveille', Z.REVEILLE)}
        <label class="champ autre-symptome"><input name="autre" autocomplete="off" autocapitalize="sentences" placeholder="Autre : un exercice, un geste…" aria-label="Autre chose qui la réveille"></label></div>
      <div><p class="titre-choix">À ton avis, c'est plutôt</p><div class="choix choix-type" data-groupe><input type="hidden" name="avis" value="${d.avis || ''}">${Object.entries(Z.AVIS).map(([k, t]) => `<button type="button" class="puce ${d.avis === k ? 'choisi' : ''}" data-choix="${k}" data-efface>${t}</button>`).join('')}</div></div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const reveille = fd.getAll('reveille');
    for (const x of String(fd.get('autre') || '').split(',')) { const s = majuscule(x); if (s && !reveille.includes(s)) reveille.push(s); }
    Z.decrire(b, { ou: String(fd.get('ou') || '').trim(), sensations: fd.getAll('sensations'), reveille, avis: fd.get('avis') || '' });
    fermer(); revoir();
  });
}

// --- Zones ---

/** Créer une zone (à partir d'un suivi, ou non) ou la modifier. */
export function fenetreZone(z, b = null) {
  const coche = (x) => (z ? x.zone === z.id : x === b);
  const l = S.blessures().slice().sort((x, y) => coche(y) - coche(x) || y.debut.localeCompare(x.debut));
  ouvrirFenetre(`
    <form class="form-jour">
      <h2>${z ? 'Modifier la zone' : 'Regrouper dans une zone'}</h2>
      <p class="aide">Les suivis restent séparés, avec leurs points et leurs notes. Tu peux défaire la zone quand tu veux.</p>
      <label class="champ"><span>Nom de la zone</span><input name="nom" required autocomplete="off" autocapitalize="sentences" value="${esc(z?.nom || '')}" placeholder="Fessier droit, épaule gauche…"></label>
      <div><p class="titre-choix">Suivis de cette zone</p>
        <div class="menu dans-fenetre">${l.map((x) => { const autre = x.zone && x.zone !== z?.id && Z.zone(x.zone); return `<label class="ligne-menu interrupteur"><span class="lm-texte"><strong>${esc(x.nom)}</strong><small>${bornesSuivi(x)}${autre ? ` · dans « ${esc(autre.nom)} »` : ''}</small></span><input type="checkbox" name="membre" value="${x.id}" ${coche(x) ? 'checked' : ''}><span class="lm-bascule"></span></label>`; }).join('')}</div></div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${z ? '<div class="actions-sec"><button type="button" class="lien danger" data-f="defaire">Défaire la zone, garder les suivis</button></div>' : ''}
    </form>`, (fd) => {
    const nom = majuscule(fd.get('nom')), membres = fd.getAll('membre');
    if (!nom) return toast('Donne un nom à la zone');
    if (!membres.length) return toast('Choisis au moins un suivi');
    const n = Z.enregistrerZone({ id: z?.id, nom, membres });
    fermer(); return z ? revoir() : aller(`#/zone/${n.id}`);
  });
  const d = couche.querySelector('[data-f="defaire"]');
  if (d) d.onclick = () => { if (!confirmerDeux(d)) return; Z.defaireZone(z.id); fermer(); toast('Zone défaite : les suivis sont intacts'); aller('#/sante/blessures'); };
}

/** Les courbes de tous les suivis sur un même axe de temps ; entre deux suivis, le trait de repos à 0. */
function graphe(l) {
  const debut = l[0].debut, fin = l.some((b) => !b.fin) ? aujourdhui() : l.map((b) => b.fin).sort().at(-1);
  const d0 = ajouterJours(debut, -3), d1 = ecartJours(d0, fin) < 13 ? ajouterJours(d0, 13) : fin;
  const jours = ecartJours(d0, d1) + 1;
  const jDe = (x) => ecartJours(d0, x.date) + (x.heure ? (+x.heure.slice(0, 2) * 60 + +x.heure.slice(3)) / 1440 - 0.5 : 0);
  const borne = (j) => Math.min(jours - 0.5, j);
  const points = l.flatMap((b) => b.points.map((x) => ({ j: jDe(x), y: x.intensite, fermeture: x.type === 'fermeture', tip: `${x.intensite}/10 · ${dateCourte(x.date)}${x.heure ? ` · ${x.heure}` : ''}\n${b.nom}${x.note ? `\n${x.note}` : ''}` })));
  const traces = l.flatMap((b) => S.morceauxBlessure(b, b.fin || d1).map((m) => ({ style: m.style, pts: m.pts.map((x) => ({ j: borne(jDe(x) - (x.avant ? 0.0001 : 0)), y: x.intensite })) })));
  // Coupure entre deux suivis : seulement si tous ceux d'avant sont fermés.
  l.slice(1).forEach((b, i) => {
    const avant = l.slice(0, i + 1);
    if (avant.some((x) => !x.fin)) return;
    const f = avant.map((x) => x.fin).sort().at(-1);
    if (f < b.debut) traces.push({ style: 'repos', pts: [{ j: ecartJours(d0, f), y: 0 }, { j: ecartJours(d0, b.debut), y: 0 }] });
  });
  const { seances, libres } = S.activiteEntre(d0, d1);
  const marques = [
    ...seances.map((x) => ({ j: ecartJours(d0, x.date), couleur: x.couleur, tip: `${x.nom} · ${x.programmeNom}\n${dateCourte(x.date)} · ${kg(Math.round(bilan(x).tonnage))} kg` })),
    ...libres.map((x) => ({ j: ecartJours(d0, x.date), libre: true, tip: `${x.nom}\n${dateCourte(x.date)} · activité libre` })),
  ];
  const fonds = l.map((b, i) => ({ de: ecartJours(d0, b.debut), a: ecartJours(d0, b.fin || d1), couleur: TEINTES[i % TEINTES.length] }));
  return G.suiviBlessure({ jours, points, traces, fonds, ronds: S.get().reglages.pointsBlessure !== false && points.length < 40, seances: marques, periode: [0, 0],
    etiquettes: [{ j: 0, texte: dateCourte(d0) }, { j: jours - 1, texte: d1 === aujourdhui() ? "aujourd'hui" : dateCourte(d1) }] });
}

export function vueZone(z) {
  flottant.innerHTML = '';
  const l = Z.suivis(z), h = Z.histoire(l);
  const c = (v, t) => `<span><b>${v}</b><small>${t}</small></span>`;
  const pendant = (x) => S.activiteEntre(x.de, x.a).seances.length;
  const decrits = l.some((b) => b.details);
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne">
      <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
      <button class="bandeau-titre titre-modifiable" data-action="modifier-zone" data-id="${z.id}"><small>Zone · ${pl(l.length, 'suivi')}</small><h1>${esc(z.nom)} <span class="crayon">${I.crayon}</span></h1></button></div></header>
    <div class="carte-graphe carte-zone">
      ${graphe(l)}
      <p class="legende-splits">${l.map((b, i) => `<span><i style="--c:${TEINTES[i % TEINTES.length]}"></i>${esc(b.nom)}</span>`).join('')}</p>
      <div class="ens-chiffres chiffres-maladie">${c(h.jours, 'jours avec douleur')}${c(h.episodes.length, h.episodes.length > 1 ? 'épisodes' : 'épisode')}${c(`${h.pic}/10`, 'au pic')}</div>
    </div>
    ${h.coupures.length ? `<h3 class="titre-section">Coupures sans douleur</h3><div class="menu">${h.coupures.slice().reverse().map((x) => { const n = pendant(x); return `<div class="ligne-menu coupure"><span><strong>${pl(x.jours, 'jour')}</strong><small>du ${dateCourte(x.de)} au ${dateCourte(x.a)} · ${n ? `${pl(n, 'séance')} pendant` : 'aucune séance pendant'}</small></span></div>`; }).join('')}</div>` : ''}
    <h3 class="titre-section">Suivis</h3>
    <div class="menu">${l.map((b, i) => `<button class="ligne-menu" data-action="blessure" data-id="${b.id}"><i class="teinte-zone" style="background:${TEINTES[i % TEINTES.length]}"></i><span><strong>${esc(b.nom)}</strong><small>${bornesSuivi(b)} · pic ${Math.max(0, ...b.points.map((x) => x.intensite))}/10</small></span><span class="chevron-droit">${I.droite}</span></button>`).join('')}</div>
    <h3 class="titre-section">Est-ce la même douleur ?</h3>
    ${decrits ? `<div class="carte-graphe comparer"><table><thead><tr><th></th>${l.map((b, i) => `<th scope="col"><i class="teinte-zone" style="background:${TEINTES[i % TEINTES.length]}"></i>${esc(b.nom)}</th>`).join('')}</tr></thead>
      <tbody>${LIGNES.map(([t, f]) => `<tr><th scope="row">${t}</th>${l.map((b) => `<td>${esc(f(b.details || {}) || '') || '<em>–</em>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
    <p class="aide">${l.every((b) => b.details) ? 'Ce que tu as décrit, côte à côte. Des ressemblances vont dans le sens d\'une même douleur, sans le prouver : un kiné ou un médecin peut trancher.' : 'Décris chaque douleur dans sa fiche (où exactement, ce que ça fait, ce qui la réveille) : elles seront comparées ici, côte à côte.'}</p>`;
  window.scrollTo(0, 0);
}
