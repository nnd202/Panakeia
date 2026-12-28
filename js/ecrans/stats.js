// Écran : stats.
import * as S from '../store.js';
import * as ST from '../stats.js';
import * as G from '../graph.js';
import { aujourdhui, dateCourte, duree, kg, seriesParMuscle } from '../calc.js';
import { blocBilan } from '../ecrans/programmes.js';
import { actifs, musclesDe } from '../ecrans/seance.js';
import { I } from '../icones.js';
import { U, actions, app, couche, ecartJours, esc, fermer, flottant, ouvrirFenetre } from '../ui.js';

function fmtVolume(v, unite) {
  if (unite === 's' || unite === 'temps') return duree(v);
  if (unite === 'min' || unite === 'cardio') return `${kg(Math.round(v * 10) / 10)} min`;
  if (unite === 'reps' || unite === 'pdc') return `${Math.round(v)} reps`;
  return `${kg(Math.round(v))} kg`;
}
const fmtCourt = (v) => kg(Math.round(v));
const pctTexte = (x) => `${x > 0 ? '+' : ''}${Math.round(x * 100)} %`;

export function vueStats(p) {
  flottant.innerHTML = '';
  const b = S.bilanProgramme(p);
  const seances = S.seancesDe(p.id);
  if (!p.debut || !seances.length) {
    app.innerHTML = `${teteStats(p)}<p class="vide">Les stats apparaîtront dès la première séance terminée.</p>`;
    return;
  }
  const { couloirs, ponctuels } = ST.couloirs(p, seances);
  const tonnages = ST.tonnageParSplit(p, seances).filter((x) => x.points.length);
  const rp = ST.ressentiPerformance(seances);
  U.derniersCouloirs = couloirs;

  const carteTonnage = ({ split, points }) => `
    <div class="carte-graphe">
      <p class="graphe-titre"><i style="--c:${split.couleur}"></i>${esc(split.nom)} <small>tonnage par séance</small></p>
      ${G.courbe({ points: points.map((x) => ({ etiquette: dateCourte(x.date), y: x.valeur, tip: `${kg(Math.round(x.valeur))} kg\n${dateCourte(x.date)}` })), format: fmtCourt })}
    </div>`;

  const ligneCouloir = (c) => {
    const pts = c.points;
    const evo = c.evolution;
    return `<li><button class="ligne-couloir" data-action="couloir" data-id="${c.id}">
      <span class="lc-nom"><strong>${esc(c.nom)}</strong><small>${pts.length ? `${pts.length} séance${pts.length > 1 ? 's' : ''}` : 'pas encore fait'}${c.retire ? ` · retiré${c.retireLe ? ` le ${dateCourte(c.retireLe)}` : ' du modèle'}` : ''}</small></span>
      ${pts.length ? G.mini(pts.map((x) => x.volume), pts.map((x, i) => (x.remplace ? i : -1)).filter((i) => i >= 0)) : ''}
      <span class="lc-val">${pts.length ? `<b>${fmtVolume(pts[pts.length - 1].volume, pts[pts.length - 1].unite)}</b><small class="${evo > 0 ? 'hausse' : evo < 0 ? 'baisse' : ''}">${evo != null ? pctTexte(evo) : '–'}</small>` : ''}</span>
    </button></li>`;
  };

  app.innerHTML = `
    ${teteStats(p)}
    <h3 class="titre-section">Bilan${p.statut === 'en-cours' ? ' à ce jour' : ''}</h3>
    ${blocBilan(b)}
    <button class="btn btn-large" data-action="export-donnees" data-id="${p.id}">${I.partage} Exporter les données</button>

    <h3 class="titre-section">Tonnage des séances</h3>
    ${tonnages.map(carteTonnage).join('')}

    <h3 class="titre-section">Exercices</h3>
    <p class="aide stats-aide">Volume de chaque exercice par séance : tonnage, ou reps et durée selon la mesure. Un rond vide marque une séance où il a été remplacé. Touche un exercice pour le détail.</p>
    ${p.splits.map((sp) => {
      const l = couloirs.filter((c) => c.splitId === sp.id);
      return l.length ? `<p class="sous-titre"><i style="--c:${sp.couleur}"></i>${esc(sp.nom)}</p><ul class="couloirs">${l.map(ligneCouloir).join('')}</ul>` : '';
    }).join('')}
    ${couloirs.some((c) => !p.splits.some((sp) => sp.id === c.splitId)) ? `<ul class="couloirs">${couloirs.filter((c) => !p.splits.some((sp) => sp.id === c.splitId)).map(ligneCouloir).join('')}</ul>` : ''}
    ${ponctuels.length ? `<p class="sous-titre">Ponctuels <small>ajoutés « en plus » en séance</small></p>
      <ul class="couloirs">${ponctuels.map((x) => `<li class="ligne-couloir statique"><span class="lc-nom"><strong>${esc(x.nom)}</strong><small>${dateCourte(x.date)} · ${esc(x.texte)}</small></span><span class="lc-val"><b>${fmtVolume(x.volume, x.unite)}</b></span></li>`).join('')}</ul>` : ''}

    ${statsMuscles(p, seances)}

    <h3 class="titre-section">Ressenti</h3>
    ${(() => {
      const items = [...seances.filter((x) => x.ressenti).map((x) => ({ cle: x.date + (x.debut || ''), y: x.ressenti, couleur: x.couleur, tip: `${x.ressenti}/10 · ${x.nom}\n${dateCourte(x.date)}`, etiquette: dateCourte(x.date) })),
        ...S.activitesDe(p).filter((a) => a.ressenti).map((a) => ({ cle: a.date + (a.heureDebut || '12:00'), y: a.ressenti, libre: true, tip: `${a.ressenti}/10 · ${a.nom} (activité libre)\n${dateCourte(a.date)}`, etiquette: dateCourte(a.date) }))]
        .sort((a, b) => a.cle.localeCompare(b.cle));
      return items.length >= 2 ? `<div class="carte-graphe">
        <p class="graphe-titre">Au fil des séances <small>séances et activités libres</small></p>
        ${G.ressenti(items)}
        ${(() => { const sp = p.splits.filter((x) => items.some((it) => !it.libre && it.couleur === x.couleur)); return sp.length || items.some((it) => it.libre) ? `<p class="legende-splits">${sp.map((x) => `<span><i style="--c:${x.couleur}"></i>${esc(x.nom)}</span>`).join('')}${items.some((it) => it.libre) ? '<span><i class="libre"></i>Activité libre</span>' : ''}</p>` : ''; })()}
      </div>` : '<p class="vide">La courbe apparaîtra dès deux séances notées.</p>';
    })()}`;
  window.scrollTo(0, 0);
}

/** Séries faites par muscle, en moyenne par semaine depuis le début du programme. */
function statsMuscles(p, seances) {
  const exos = [];
  const par = new Map();
  for (const x of seances) for (const bl of x.blocs) for (const e of actifs(bl)) { exos.push(e); par.set(e, x); }
  const v = seriesParMuscle(exos, { faites: true, musclesDe: (e) => musclesDe(par.get(e), e) });
  if (!v.total) return '';
  const fin = p.fin && p.fin < aujourdhui() ? p.fin : aujourdhui();
  const semaines = Math.max(1, (ecartJours(p.debut, fin) + 1) / 7);
  const l = S.muscles().filter((m) => v.parMuscle.has(m.id)).map((m) => ({ m, ...v.parMuscle.get(m.id) })).sort((a, b) => b.p - a.p || b.s - a.s);
  const max = Math.max(...l.map((x) => (x.p + x.s) / semaines), 1);
  const f = (n) => (n / semaines).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `<h3 class="titre-section">Séries par muscle</h3>
    <div class="carte-graphe">
      <p class="graphe-titre">Par semaine, en moyenne <small>séries faites · clair : en soutien (secondaire)</small></p>
      ${l.length ? `<ul class="barres-muscles">${l.map((x) => `<li><span class="bm-nom">${esc(x.m.nom)}</span>
        <span class="bm-barre"><i style="width:${(x.p / semaines / max) * 100}%"></i><i class="sec" style="width:${(x.s / semaines / max) * 100}%"></i></span>
        <span class="bm-val"><b>${x.p ? f(x.p) : ''}</b>${x.s ? `<small>+${f(x.s)}</small>` : ''}</span></li>`).join('')}</ul>` : ''}
      ${v.sansMuscle ? `<p class="volume-sans">${f(v.sansMuscle)} série${v.sansMuscle / semaines >= 2 ? 's' : ''} par semaine sans muscle indiqué : ajoute-les dans la config de tes splits.</p>` : ''}
    </div>`;
}

function teteStats(p) {
  return `<header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${esc(p.nom)}</small><h1>Stats</h1></div>
      </div>
      ${p.debut && S.seancesDe(p.id).length ? actions([['pdf-bilan', 'pdf', 'Bilan PDF', `data-id="${p.id}"`]]) : ''}
    </header>`;
}

function phraseRessenti(rp) {
  const f = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const morceaux = [];
  if (rp.nbBonnes && rp.nbMoins) {
    const ecart = rp.ressentiBonnes - rp.ressentiMoins;
    morceaux.push(Math.abs(ecart) < 0.5
      ? `Ton ressenti ne prédit pas ta performance : ${f(rp.ressentiBonnes)}/10 en moyenne sur tes meilleures séances, ${f(rp.ressentiMoins)}/10 sur les moins bonnes.`
      : ecart < 0
        ? `Tes meilleures séances ont un ressenti <b>plus bas</b> (${f(rp.ressentiBonnes)}/10) que les moins bonnes (${f(rp.ressentiMoins)}/10).`
        : `Tes meilleures séances ont un ressenti plus haut (${f(rp.ressentiBonnes)}/10) que les moins bonnes (${f(rp.ressentiMoins)}/10).`);
  }
  return morceaux.join(' ') || 'Pas encore assez de séances contrastées pour en tirer une tendance.';
}

export function fenetreCouloir(c) {
  const pts = c.points;
  ouvrirFenetre(`
    <h2>${esc(c.nom)}</h2>
    <p class="aide">${c.unite === 'min' ? 'Minutes de cardio' : c.unite === 'kg' ? `Tonnage${c.mesure === 'pdc' ? ' (poids du corps × pourcentage + lest)' : ''}` : c.unite === 'reps' ? 'Répétitions totales' : 'Durée totale'} par séance${c.evolution != null ? ` · <b>${pctTexte(c.evolution)}</b> entre la première et la dernière` : ''}.</p>
    ${c.pauses?.length || c.retireLe ? `<ul class="trace-exo">${[...(c.pauses || []).map((x) => ({ date: x.date, html: `${I.pause}<span>En pause le ${dateCourte(x.date)}${x.note ? ` · <em>${esc(x.note)}</em>` : ''}</span>` })),
      ...(c.retireLe ? [{ date: c.retireLe, html: `${I.croix}<span>Retiré du split le ${dateCourte(c.retireLe)}${c.retireNote ? ` · <em>${esc(c.retireNote)}</em>` : ''}</span>` }] : [])]
      .sort((a, b) => a.date.localeCompare(b.date)).map((x) => `<li>${x.html}</li>`).join('')}</ul>` : ''}
    ${pts.length ? G.courbe({ points: pts.map((x) => ({ etiquette: dateCourte(x.date), y: x.volume, creux: !!x.remplace, tip: `${fmtVolume(x.volume, x.unite)}\n${dateCourte(x.date)}${x.remplace ? ` · remplacé par ${x.remplace}` : ''}` })), format: c.unite === 's' ? (v) => duree(v) : fmtCourt, temps: c.unite === 's' }) : ''}
    <table class="table-couloir">
      <thead><tr><th>Date</th><th>Séries faites</th><th>Volume</th></tr></thead>
      <tbody>${pts.slice().reverse().map((x) => `<tr>
        <td>${dateCourte(x.date)}</td>
        <td>${esc(x.texte)}${x.nbSeries < x.nbPrevues ? ` <em>(${x.nbSeries}/${x.nbPrevues})</em>` : ''}${x.remplace ? `<br><em>remplacé par ${esc(x.remplace)}</em>` : ''}${x.changement ? `<br><em>forme modifiée${x.uni ? ' : unilatéral' : ''}</em>` : ''}</td>
        <td>${fmtVolume(x.volume, x.unite)}${x.chargeMax ? `<br><em>max ${kg(x.chargeMax)} kg</em>` : ''}</td></tr>`).join('')}</tbody>
    </table>
    <button class="btn btn-large" data-f="ok">Fermer</button>`);
  couche.querySelector('[data-f="ok"]').onclick = fermer;
}
