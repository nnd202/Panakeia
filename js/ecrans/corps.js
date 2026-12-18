// Écran : corps.
import * as S from '../store.js';
import * as G from '../graph.js';
import { aujourdhui, dateCourte, dateNum, kg, uid } from '../calc.js';
import { I } from '../icones.js';
import { actions, app, confirmerDeux, couche, esc, fermer, flottant, majuscule, num, ouvrirFenetre, toast } from '../ui.js';

// --- Corps : poids et mensurations -----------------------------------------------------

const signe = (x, unite) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${kg(Math.abs(Math.round(x * 10) / 10))} ${unite}`;

export function corpsPendant(p) {
  return S.corps().points.map((pt) => ({ pt, ev: S.evolutionPendant(p, pt.id) })).filter((x) => x.ev)
    .map(({ pt, ev }) => `${pt.nom} : ${kg(ev.depart.valeur)} → ${kg(ev.arrivee.valeur)} ${pt.unite} (${signe(ev.ecart, pt.unite)}) · ${dateCourte(ev.depart.date)} → ${dateCourte(ev.arrivee.date)}`);
}

export function vueCorps() {
  flottant.innerHTML = '';
  const c = S.corps();
  const actifs = c.points.filter((pt) => pt.actif);
  const groupes = [...new Set(actifs.map((pt) => pt.groupe || 'Autres'))];
  const programmes = S.get().programmes.filter((p) => p.debut).sort((a, b) => b.debut.localeCompare(a.debut));

  const lignePoint = (pt) => {
    const serie = S.serieCorps(pt.id);
    const der = serie[serie.length - 1];
    const ecart = serie.length > 1 ? der.valeur - serie[0].valeur : null;
    return `<li><button class="ligne-couloir" data-action="point-corps" data-id="${pt.id}">
      <span class="lc-nom"><strong>${esc(pt.nom)}</strong><small>${der ? (serie.length > 1 ? `depuis le ${dateNum(serie[0].date)}` : dateCourte(der.date, true)) : 'pas encore mesuré'}</small></span>
      ${serie.length > 1 ? G.mini(serie.map((x) => x.valeur)) : ''}
      <span class="lc-val">${der ? `<b>${kg(der.valeur)} ${pt.unite}</b><small>${ecart != null ? signe(ecart, pt.unite) : ''}</small>` : ''}</span>
    </button></li>`;
  };

  const carteProgramme = (p) => {
    const lignes = actifs.map((pt) => ({ pt, ev: S.evolutionPendant(p, pt.id) })).filter((x) => x.ev);
    return `<div class="carte-graphe">
      <p class="graphe-titre">${esc(p.nom)} <small>${dateCourte(p.debut)}${p.fin ? ` → ${dateCourte(p.fin)}` : ' → aujourd\'hui'}</small></p>
      ${lignes.length ? `<ul class="evolutions">${lignes.map(({ pt, ev }) => `<li><span>${esc(pt.nom)}</span><span class="ev-val">${kg(ev.depart.valeur)} → ${kg(ev.arrivee.valeur)} ${pt.unite}</span><b>${signe(ev.ecart, pt.unite)}</b></li>`).join('')}</ul>`
        : '<p class="phrase">Pas assez de mesures : il en faut une au début (ou juste avant) et une autre pendant le programme.</p>'}
    </div>`;
  };

  app.innerHTML = `
    ${enteteSante('mesures', [['nouvelle-mesure', 'plus', 'Mesure'], ['points-corps', 'regle', 'Points'], ...(c.mesures.length ? [['pdf-mesures', 'pdf', 'PDF']] : [])])}

    ${c.mesures.length ? `
      ${carteReperes()}
      ${groupes.map((g) => {
        const l = actifs.filter((pt) => (pt.groupe || 'Autres') === g);
        return `<p class="sous-titre">${esc(g)}</p><ul class="couloirs">${l.map(lignePoint).join('')}</ul>`;
      }).join('')}

      ${programmes.length ? `<h3 class="titre-section">Pendant les programmes</h3>${programmes.map(carteProgramme).join('')}` : ''}

      <h3 class="titre-section">Mesures</h3>
      <ul class="historique">${c.mesures.slice().reverse().map((m) => {
        const n = Object.keys(m.valeurs).length;
        return `<li><button class="ligne-histo mesure" data-action="mesure" data-id="${m.id}">
          <span class="histo-texte"><strong>${dateCourte(m.date, true)}</strong><small>${n} valeur${n > 1 ? 's' : ''}${m.note ? ` · ${esc(m.note)}` : ''}</small></span>
          <span class="chevron-droit">${I.droite}</span></button></li>`;
      }).join('')}</ul>`
    : `<p class="vide">Note ton poids et tes mensurations quand tu veux : l'appli trace leur évolution et la croise avec tes programmes.</p>
       <button class="btn btn-principal btn-large" data-action="nouvelle-mesure">${I.plus} Première mesure</button>`}`;
  window.scrollTo(0, 0);
}

// --- Repères selon la taille (pas d'IMC) ---------------------------------------------

const COULEURS_WHTR = { ok: '#d3ebe3', vigilance: '#f4e4c3', agir: '#f0d2cc' };
const fmtRepere = (v, d = 1) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const TEXTE_WHTR = { bas: 'Sous 0,4 : en dessous des repères', ok: 'Sous la moitié de ta taille : rien de particulier', vigilance: 'Au-dessus de la moitié de ta taille : vigilance', agir: 'Agir : parles-en à ton médecin' };
const RAPPEL_TOUR = 'À mi-chemin entre le bas des côtes et le haut des hanches, en expirant normalement';

function carteReperes() {
  const h = S.taille(), pt = S.pointTourTaille();
  if (!h || !pt) {
    return `<button class="carte-invite" data-action="taille">${I.regle}<span><strong>${h ? 'Choisis ton point « tour de taille »' : 'Ajoute ta taille'}</strong>
      <small>Une seule fois : l'appli en tire des repères liés au tour de taille, plus parlants que l'IMC pour un sportif musclé.</small></span><span class="chevron-droit">${I.droite}</span></button>`;
  }
  const l = S.reperesCorps();
  const tete = `<p class="graphe-titre">Repères<button class="lien" data-action="taille">Modifier</button></p><small class="rp-sous">taille ${kg(h)} cm${l.length ? ` · tour de taille du ${dateCourte(l[l.length - 1].date, true)}` : ''}</small>`;
  if (!l.length) return `<div class="carte-graphe reperes">${tete}<p class="phrase">Mesure ton ${esc(pt.nom.toLowerCase())} (${RAPPEL_TOUR.toLowerCase()}) : les repères apparaîtront.</p></div>`;
  const der = l[l.length - 1], z = S.zoneWhtr(der.whtr), prem = l[0];
  const mg = l.filter((x) => x.ffmiN != null), derMg = mg[mg.length - 1];
  const depuis = (a, b, unite, d = 1) => (l.length > 1 && a !== b ? `${b - a > 0 ? '+' : '−'}${fmtRepere(Math.abs(b - a), d)}${unite} depuis le ${dateNum(prem.date)}` : '');
  return `<div class="carte-graphe reperes">${tete}
    <button class="repere" data-action="repere" data-r="whtr">
      <span class="rp-tete"><span>Tour de taille / taille</span><b>${fmtRepere(der.whtr, 2)}</b></span>
      ${G.jauge({ valeur: der.whtr, zones: S.ZONES_WHTR.map((x) => ({ ...x, couleur: COULEURS_WHTR[x.cle] })), format: (v) => fmtRepere(v) })}
      <small class="rp-texte zone-${z.cle}">${TEXTE_WHTR[z.cle]}</small>
    </button>
    <button class="repere" data-action="repere" data-r="rfm">
      <span class="rp-tete"><span>Graisse estimée <i>RFM</i></span>${l.length > 1 ? G.mini(l.map((x) => x.rfm)) : ''}<b>${fmtRepere(der.rfm)} %</b></span>
      <small class="rp-texte">${depuis(prem.rfm, der.rfm, ' pt') || 'Une estimation à suivre dans le temps'}</small>
    </button>
    ${derMg ? `<button class="repere" data-action="repere" data-r="ffmi">
      <span class="rp-tete"><span>Masse maigre <i>FFMI normalisé</i></span>${mg.length > 1 ? G.mini(mg.map((x) => x.ffmiN)) : ''}<b>${fmtRepere(derMg.ffmiN)}</b></span>
      <small class="rp-texte">${kg(Math.round(derMg.maigre * 10) / 10)} kg de masse maigre estimée · repère : vers 25, limite haute naturelle décrite</small>
    </button>` : '<p class="phrase">Une pesée ajoutera la masse maigre (FFMI).</p>'}
    <p class="aide">Calculés à chaque tour de taille, avec le poids du même jour ou le plus proche. Des estimations : regarde surtout la tendance.</p>
  </div>`;
}

const INFOS_REPERES = {
  whtr: { titre: 'Tour de taille / taille', unite: '', d: 2, aide: "Repère NICE (2022) : garder son tour de taille sous la moitié de sa taille. De 0,4 à 0,49 : rien de particulier ; de 0,5 à 0,59 : vigilance ; 0,6 et plus : agir. Il reflète la graisse autour des organes, mieux que l'IMC.", source: 'NICE, guideline NG246, 2022' },
  rfm: { titre: 'Graisse estimée (RFM)', unite: ' %', d: 1, aide: "Relative fat mass, pour un homme : 64 − 20 × taille / tour de taille. Validée contre la DXA, elle colle mieux à la masse grasse réelle que l'IMC. Pas encore de seuils issus d'études de suivi : regarde la tendance plutôt que la valeur.", source: 'Woolcott et Bergman, Scientific Reports, 2018' },
  ffmi: { titre: 'Masse maigre (FFMI)', unite: '', d: 1, aide: 'Masse maigre = poids × (1 − graisse estimée). FFMI = masse maigre / taille² ; normalisé à 1,80 m en ajoutant 6,3 × (1,8 − taille). Repère : vers 25, la limite haute décrite chez des pratiquants sans produits dopants. Il enchaîne deux estimations : suis la tendance.', source: 'Kouri et coll., Clinical Journal of Sport Medicine, 1995' },
};

export function fenetreRepere(cle) {
  const info = INFOS_REPERES[cle];
  const val = (x) => (cle === 'ffmi' ? x.ffmiN : x[cle]);
  const l = S.reperesCorps().filter((x) => val(x) != null);
  const f = (v) => fmtRepere(v, info.d);
  ouvrirFenetre(`
    <h2>${info.titre}</h2>
    ${l.length > 1 ? G.courbe({ points: l.map((x) => ({ etiquette: dateNum(x.date), y: val(x), tip: `${f(val(x))}${info.unite}\n${dateCourte(x.date, true)} · tour ${kg(x.tour)} cm${x.poids ? ` · ${kg(x.poids)} kg` : ''}` })), format: (v) => f(v), seuils: cle === 'whtr' ? [0.5, 0.6] : cle === 'ffmi' ? [25] : [] }) : '<p class="aide">Une deuxième mesure du tour de taille tracera la courbe.</p>'}
    <p class="aide">${info.aide}</p>
    <table class="table-couloir">
      <thead><tr><th>Date</th><th>Tour</th><th>${cle === 'whtr' ? 'Rapport' : cle === 'rfm' ? 'Graisse' : 'FFMI'}</th></tr></thead>
      <tbody>${l.slice().reverse().map((x) => `<tr><td>${dateCourte(x.date, true)}</td><td>${kg(x.tour)} cm</td><td>${f(val(x))}${info.unite}${cle === 'ffmi' ? ` <small>(brut ${f(x.ffmi)})</small>` : ''}</td></tr>`).join('')}</tbody>
    </table>
    <p class="source">Source : ${info.source}</p>
    <button class="btn btn-large" data-f="ok">Fermer</button>`);
  couche.querySelector('[data-f="ok"]').onclick = fermer;
}

export function fenetreTaille() {
  const pts = S.corps().points.filter((x) => x.unite === 'cm');
  const auto = S.pointTourTaille();
  ouvrirFenetre(`
    <form>
      <h2>Ta taille</h2>
      <p class="aide">Saisie une seule fois. Elle sert aux repères liés au tour de taille ; l'IMC n'est utilisé nulle part.</p>
      <label class="champ"><span>Taille en cm</span><input name="taille" inputmode="decimal" value="${S.taille() ? String(S.taille()).replace('.', ',') : ''}" autocomplete="off"></label>
      <label class="champ"><span>Point du tour de taille</span><select name="point">${pts.map((x) => `<option value="${x.id}" ${auto?.id === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <p class="aide">${RAPPEL_TOUR}.</p>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    const t = num(fd.get('taille'));
    if (!(t >= 120 && t <= 230)) return toast('Indique ta taille en centimètres (ex. 178)');
    S.definirTaille(Math.round(t * 10) / 10);
    S.choisirPointTaille(fd.get('point') || null);
    fermer(); vueCorps(); toast('Taille enregistrée');
  });
}

export function fenetreMesure(m) {
  const c = S.corps();
  const nouvelle = !m;
  m = m || { date: aujourdhui(), valeurs: {}, note: '' };
  const actifs = c.points.filter((pt) => pt.actif || m.valeurs[pt.id] != null);
  const groupes = [...new Set(actifs.map((pt) => pt.groupe || 'Autres'))];
  const derniere = (pt) => { const s = S.serieCorps(pt.id).filter((x) => x.mesureId !== m.id); return s[s.length - 1]?.valeur; };
  ouvrirFenetre(`
    <form>
      <h2>${nouvelle ? 'Nouvelle mesure' : `Mesure du ${dateCourte(m.date, true)}`}</h2>
      <label class="champ"><span>Date</span><input type="date" name="date" value="${m.date}" max="${aujourdhui()}" required></label>
      <p class="aide">Remplis seulement ce que tu as mesuré. En gris : ta dernière valeur.</p>
      ${groupes.map((g) => `<p class="titre-choix">${esc(g)}</p>
        ${actifs.filter((pt) => (pt.groupe || 'Autres') === g).map((pt) => `
          <label class="ligne-mesure"><span>${esc(pt.nom)}${pt.id === S.pointTourTaille()?.id ? `<small class="rappel-mesure">${RAPPEL_TOUR}</small>` : ''}</span>
            <span class="mini-champ"><input name="v-${pt.id}" inputmode="decimal" value="${m.valeurs[pt.id] != null ? String(m.valeurs[pt.id]).replace('.', ',') : ''}" placeholder="${derniere(pt) != null ? String(derniere(pt)).replace('.', ',') : ''}"><span>${pt.unite}</span></span></label>`).join('')}`).join('')}
      <label class="champ"><span>Note</span><textarea name="note" rows="3" placeholder="Le matin à jeun, après la séance…">${esc(m.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouvelle ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cette mesure</button></div>'}
    </form>`, (fd) => {
    const valeurs = {};
    for (const pt of actifs) {
      const v = String(fd.get(`v-${pt.id}`) || '').trim();
      if (v) valeurs[pt.id] = Math.round(num(v) * 100) / 100;
    }
    if (!Object.keys(valeurs).length) return toast('Saisis au moins une valeur');
    Object.assign(m, { date: fd.get('date'), valeurs, note: fd.get('note').trim() });
    S.enregistrerMesure(m);
    fermer(); vueCorps();
    toast(nouvelle ? 'Mesure enregistrée' : 'Mesure modifiée');
  });
  const sup = couche.querySelector('[data-f="supprimer"]');
  if (sup) sup.onclick = () => { if (confirmerDeux(sup)) { S.supprimerMesure(m.id); fermer(); vueCorps(); toast('Mesure supprimée'); } };
}

export function fenetrePoints() {
  const c = S.corps();
  const ligne = (pt) => `
    <div class="ligne-point" data-point="${pt.id}">
      <label class="interrupteur" aria-label="Utiliser ce point"><input type="checkbox" name="actif" ${pt.actif ? 'checked' : ''}><span></span></label>
      <input class="nom-point" name="nom" value="${esc(pt.nom)}" autocapitalize="sentences">
      <select name="unite">${['cm', 'kg', '%'].map((u) => `<option ${u === pt.unite ? 'selected' : ''}>${u}</option>`).join('')}</select>
    </div>`;
  ouvrirFenetre(`
    <form>
      <h2>Points de mesure</h2>
      <p class="aide">Décoche un point pour ne plus le proposer : ses anciennes valeurs restent. Ajoute autant de hauteurs que tu veux (bras haut, milieu, bas…).</p>
      <div data-points>${c.points.map(ligne).join('')}</div>
      <div class="deux"><label class="champ"><span>Nouveau point</span><input name="nouveau" placeholder="Bras gauche, haut" autocapitalize="sentences"></label>
        <label class="champ"><span>Groupe</span><input name="groupe" placeholder="Bras" autocapitalize="sentences"></label></div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd, form) => {
    form.querySelectorAll('[data-point]').forEach((l) => {
      const pt = c.points.find((x) => x.id === l.dataset.point);
      pt.actif = l.querySelector('[name=actif]').checked;
      pt.nom = majuscule(l.querySelector('[name=nom]').value) || pt.nom;
      pt.unite = l.querySelector('[name=unite]').value;
    });
    const n = majuscule(fd.get('nouveau'));
    if (n) {
      const groupe = majuscule(fd.get('groupe')) || 'Autres';
      const pt = { id: uid('m'), nom: n, unite: n.toLowerCase().includes('poids') ? 'kg' : 'cm', groupe, actif: true };
      // Rangé à la fin de son groupe.
      const i = c.points.map((x) => x.groupe).lastIndexOf(groupe);
      c.points.splice(i >= 0 ? i + 1 : c.points.length, 0, pt);
    }
    S.enregistrer(); fermer(); vueCorps();
    toast('Points enregistrés');
  });
}

export function fenetrePointCorps(pt) {
  const serie = S.serieCorps(pt.id);
  const programmes = S.get().programmes.filter((p) => p.debut).sort((a, b) => b.debut.localeCompare(a.debut));
  const evos = programmes.map((p) => ({ p, ev: S.evolutionPendant(p, pt.id) })).filter((x) => x.ev);
  ouvrirFenetre(`
    <h2>${esc(pt.nom)}</h2>
    ${serie.length > 1 ? G.courbe({ points: serie.map((x) => ({ etiquette: dateNum(x.date), y: x.valeur, tip: `${kg(x.valeur)} ${pt.unite}\n${dateCourte(x.date, true)}` })), format: (v) => kg(v) }) : '<p class="aide">Une deuxième mesure tracera la courbe.</p>'}
    ${evos.length ? `<p class="titre-choix">Pendant les programmes</p><ul class="evolutions">${evos.map(({ p, ev }) => `<li><span>${esc(p.nom)}</span><span class="ev-val">${kg(ev.depart.valeur)} → ${kg(ev.arrivee.valeur)}</span><b>${signe(ev.ecart, pt.unite)}</b></li>`).join('')}</ul>` : ''}
    <table class="table-couloir">
      <thead><tr><th>Date</th><th>Valeur</th><th>Écart</th></tr></thead>
      <tbody>${serie.slice().reverse().map((x, i, l) => `<tr><td>${dateCourte(x.date, true)}</td><td>${kg(x.valeur)} ${pt.unite}</td><td>${l[i + 1] ? signe(x.valeur - l[i + 1].valeur, pt.unite) : ''}</td></tr>`).join('')}</tbody>
    </table>
    <button class="btn btn-large" data-f="ok">Fermer</button>`);
  couche.querySelector('[data-f="ok"]').onclick = fermer;
}

// --- Santé : en-tête à onglets, tension, blessures ---------------------------------

const ONGLETS_SANTE = [['mesures', 'Mesures'], ['tension', 'Tension'], ['blessures', 'Blessures']];

export function enteteSante(onglet, acts) {
  const sous = { mesures: 'Poids et mensurations', tension: 'Automesure tensionnelle', blessures: 'Douleurs et blessures' }[onglet];
  return `<header class="bandeau-tete">
      <div class="bandeau-ligne">
        <button class="btn-icone sur-couleur" data-action="retour" aria-label="Retour">${I.retour}</button>
        <div class="bandeau-titre"><small>${sous}</small><h1>Santé</h1></div>
      </div>
      <div class="onglets" role="tablist">${ONGLETS_SANTE.map(([id, n]) => `<button role="tab" aria-selected="${id === onglet}" class="${id === onglet ? 'actif' : ''}" data-action="onglet-sante" data-o="${id}">${n}${id === 'blessures' && S.blessuresActives().length ? `<i class="pastille-onglet">${S.blessuresActives().length}</i>` : ''}</button>`).join('')}</div>
      ${acts.length ? actions(acts) : ''}
    </header>`;
}
