// Petits graphiques SVG, sobres : une série en bleu Lagon foncé, un repère éventuel en gris.
// Chaque point a une zone de toucher large qui porte une bulle (data-tip).

const ACCENT = '#1f7f99';
const REPERE = '#a3aab3';
const GRILLE = '#e6eaee';
const TEXTE = '#7b8290';

const escSvg = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Graduations rondes (1, 2, 5 × 10ⁿ). */
export function graduations(min, max, n = 4, temps = false) {
  if (min === max) { const d = Math.abs(min) * 0.1 || 1; min -= d; max += d; }
  const brut = (max - min) / n;
  const p = 10 ** Math.floor(Math.log10(brut));
  // Durées : pas ronds en secondes et minutes (15 s, 30 s, 1 min…).
  const pas = temps ? [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].find((x) => x >= brut) || 3600
    : [1, 2, 5, 10].map((k) => k * p).find((x) => x >= brut);
  const bas = Math.floor(min / pas) * pas;
  const haut = Math.ceil(max / pas) * pas;
  const t = [];
  for (let v = bas; v <= haut + pas / 2; v += pas) t.push(Math.round(v * 1e6) / 1e6);
  return t;
}

/**
 * Courbe d'une série dans le temps.
 * points : [{ etiquette, y, tip, creux }] ; reference : valeurs grises facultatives (même longueur).
 */
export function courbe({ points, reference = null, format = (v) => v, hauteur = 150, zero = false, temps = false, seuils = [], bande = null }) {
  // bande : une couleur (ou null) par point, en petits carrés sous la courbe (séances du jour…).
  const L = 320, H = hauteur + (bande ? 10 : 0), g = 42, d = 52, h = 10, b = bande ? 32 : 22;
  const valeurs = points.map((p) => p.y).concat(reference || [], seuils);
  let min = Math.min(...valeurs), max = Math.max(...valeurs);
  if (zero) min = Math.min(0, min);
  const t = graduations(min, max, 4, temps);
  const y0 = t[0], y1 = t[t.length - 1];
  const n = points.length;
  const r = n > 12 ? 3 : 4;
  const X = (i) => (n === 1 ? g + (L - g - d) / 2 : g + (i * (L - g - d)) / (n - 1));
  const Y = (v) => h + (H - h - b) * (1 - (v - y0) / (y1 - y0 || 1));
  const grille = t.map((v) => `<line x1="${g}" x2="${L - d + 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRILLE}" stroke-width="1"/>
    <text x="${g - 6}" y="${Y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="${TEXTE}">${escSvg(format(v))}</text>`).join('');
  const ligne = (vals, couleur) => (vals.length > 1 ? `<polyline points="${vals.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}" fill="none" stroke="${couleur}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '');
  const ref = (reference ? ligne(reference, REPERE) : '')
    + seuils.map((v) => `<line x1="${g}" x2="${L - d + 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="${REPERE}" stroke-width="1" stroke-dasharray="3 3"/>`).join('');
  const refPoints = reference && n > 1 ? reference.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${r - 1}" fill="${REPERE}"/>`).join('') : '';
  const serie = ligne(points.map((p) => p.y), ACCENT);
  const points_ = points.map((p, i) => (p.creux
    ? `<circle cx="${X(i)}" cy="${Y(p.y)}" r="${r + 0.5}" fill="#fff" stroke="${ACCENT}" stroke-width="2"/>`
    : `<circle cx="${X(i)}" cy="${Y(p.y)}" r="${r}" fill="${ACCENT}" stroke="#fff" stroke-width="${n > 12 ? 1.5 : 2}"/>`)).join('');
  const pas = n > 1 ? (L - g - d) / (n - 1) : L - g - d;
  // Zone de toucher : un rond autour du point (pas de colonne sur toute la hauteur).
  const zones = points.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.y)}" r="${Math.max(7, Math.min(13, pas / 2))}" fill="transparent" data-tip="${escSvg(p.tip)}"/>`).join('');
  const der = points[n - 1];
  const fin = `<text x="${X(n - 1) + 8}" y="${Y(der.y) + 4}" font-size="11" font-weight="600" fill="#3f4652">${escSvg(format(der.y))}</text>`;
  const etiq = `<text x="${X(0)}" y="${H - 6}" font-size="10.5" fill="${TEXTE}" text-anchor="${n === 1 ? 'middle' : 'start'}">${escSvg(points[0].etiquette)}</text>
    ${n > 1 ? `<text x="${X(n - 1)}" y="${H - 6}" font-size="10.5" fill="${TEXTE}" text-anchor="end">${escSvg(der.etiquette)}</text>` : ''}`;
  const carres = bande ? bande.map((c, i) => (c ? `<rect x="${X(i) - 3}" y="${H - b + 6}" width="6" height="6" rx="1.5" fill="${c}"/>` : '')).join('') : '';
  return `<svg class="graphe" viewBox="0 0 ${L} ${H}" role="img">${grille}${ref}${refPoints}${serie}${points_}${fin}${etiq}${carres}${zones}</svg>`;
}

/**
 * Ressenti au fil des séances : une séance par point (deux séances le même jour = deux points), toutes
 * reliées dans l'ordre (séances et activités libres : c'est le sport en général). Point d'une séance à la
 * couleur de son split ; activité libre en rond gris. items : [{ y, libre, couleur, tip }] chronologiques.
 */
export function ressenti(items) {
  const L = 320, H = 170, g = 26, d = 12, h = 10, b = 24;
  const n = items.length;
  const X = (i) => (n === 1 ? (g + L - d) / 2 : g + (i * (L - g - d)) / (n - 1));
  const Y = (v) => h + (H - h - b) * (1 - v / 10);
  const grille = [0, 5, 10].map((v) => `<line x1="${g}" x2="${L - d}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRILLE}" stroke-width="1"/>
    <text x="${g - 6}" y="${Y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="${TEXTE}">${v}</text>`).join('');
  const ligne = n > 1 ? `<polyline points="${items.map((x, i) => `${X(i)},${Y(x.y)}`).join(' ')}" fill="none" stroke="${ACCENT}" stroke-width="1.8" stroke-opacity=".6" stroke-linejoin="round"/>` : '';
  const points = items.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.y)}" r="${x.libre ? 4 : 4.5}" fill="${x.libre ? REPERE : x.couleur || ACCENT}" stroke="#fff" stroke-width="1.6"/>
    <circle cx="${X(i)}" cy="${Y(x.y)}" r="12" fill="transparent" data-tip="${escSvg(x.tip)}"/>`).join('');
  const etiq = n > 1 ? `<text x="${g}" y="${H - 6}" font-size="10.5" fill="${TEXTE}">${escSvg(items[0].etiquette || '')}</text>
    <text x="${L - d}" y="${H - 6}" font-size="10.5" fill="${TEXTE}" text-anchor="end">${escSvg(items[n - 1].etiquette || '')}</text>` : '';
  return `<svg class="graphe" viewBox="0 0 ${L} ${H}" role="img">${grille}${ligne}${points}${etiq}</svg>`;
}

/**
 * Suivi d'une blessure : intensité (0 à 10) dans le temps, avec en dessous une bande des séances
 * (un carré par séance, à la couleur de son split ; un rond gris par activité libre).
 * jours : nombre de jours affichés ; points : [{ j, y, tip }] ; seances : [{ j, couleur, tip, libre }] ;
 * periode : [jDebut, jFin] (zone teintée du suivi) ; etiquettes : [{ j, texte }].
 */
export function suiviBlessure({ jours, points, seances, periode, etiquettes, traces = null, ronds: avecRonds = true, fonds = null }) {
  const L = 320, g = 30, d = 12, h = 10, hc = 112, rang = 9;
  const parJour = new Map();
  seances.forEach((x) => parJour.set(x.j, (parJour.get(x.j) || 0) + 1));
  const lignes = Math.min(3, Math.max(1, ...parJour.values(), 1));
  const yBande = h + hc + 12;
  const H = yBande + lignes * rang + 22;
  const X = (j) => g + ((j + 0.5) * (L - g - d)) / jours;
  const Y = (v) => h + hc * (1 - v / 10);
  const pas = (L - g - d) / jours;
  const fond = fonds ? fonds.map((f) => `<rect x="${g + f.de * pas}" y="${h}" width="${Math.max(pas, (f.a - f.de + 1) * pas)}" height="${hc}" fill="${f.couleur}"/>`).join('') : `<rect x="${g + periode[0] * pas}" y="${h}" width="${Math.max(pas, (periode[1] - periode[0] + 1) * pas)}" height="${hc}" fill="#e9f4f5"/>`;
  const grille = [0, 5, 10].map((v) => `<line x1="${g}" x2="${L - d}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRILLE}" stroke-width="1"/>
    <text x="${g - 6}" y="${Y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="${TEXTE}">${v}</text>`).join('');
  // traces : morceaux [{ style: plein | repos | incertain, pts: [{ j, y }] }] ; repos = trait fin clair à 0.
  const STYLES = { plein: `stroke="${ACCENT}" stroke-width="2"`, repos: `stroke="${ACCENT}" stroke-width="1.4" stroke-opacity=".45"`, incertain: `stroke="${ACCENT}" stroke-width="1.6" stroke-dasharray="3 4" stroke-opacity=".7"` };
  const ligne = (traces || [{ style: 'plein', pts: points }]).filter((t) => t.pts.length > 1)
    .map((t) => `<polyline points="${t.pts.map((p) => `${X(p.j)},${Y(p.y)}`).join(' ')}" fill="none" ${STYLES[t.style]} stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  const ronds = points.map((p) => `${avecRonds ? `<circle cx="${X(p.j)}" cy="${Y(p.y)}" r="${p.fermeture ? 3.5 : 4}" fill="${p.fermeture ? '#fff' : ACCENT}" stroke="${p.fermeture ? ACCENT : '#fff'}" stroke-width="2"/>` : ''}
    <circle cx="${X(p.j)}" cy="${Y(p.y)}" r="12" fill="transparent" data-tip="${escSvg(p.tip)}"/>`).join('');
  const vus = new Map();
  const carres = seances.map((x) => {
    const k = vus.get(x.j) || 0; vus.set(x.j, k + 1);
    if (k >= 3) return '';
    const cy = yBande + k * rang + rang / 2;
    const c = Math.max(2, Math.min(7, pas - 1.5));
    const forme = x.libre
      ? `<circle cx="${X(x.j)}" cy="${cy}" r="${c / 2}" fill="${REPERE}"/>`
      : `<rect x="${X(x.j) - c / 2}" y="${cy - c / 2}" width="${c}" height="${c}" rx="1.5" fill="${x.couleur}"/>`;
    return `${forme}<rect x="${X(x.j) - Math.max(pas, 8) / 2}" y="${cy - rang / 2}" width="${Math.max(pas, 8)}" height="${rang}" fill="transparent" data-tip="${escSvg(x.tip)}"/>`;
  }).join('');
  const sep = `<line x1="${g}" x2="${L - d}" y1="${yBande - 5}" y2="${yBande - 5}" stroke="${GRILLE}" stroke-width="1"/>`;
  const etiq = etiquettes.map((e, i) => `<text x="${X(e.j)}" y="${H - 5}" font-size="10.5" fill="${TEXTE}" text-anchor="${i === 0 ? 'start' : i === etiquettes.length - 1 ? 'end' : 'middle'}">${escSvg(e.texte)}</text>`).join('');
  return `<svg class="graphe" viewBox="0 0 ${L} ${H}" role="img">${fond}${grille}${ligne}${ronds}${sep}${carres}${etiq}</svg>`;
}

/** Nuage de points : ressenti (1 à 10) en abscisse, performance en ordonnée, ligne de repère à 100 %. */
export function nuage({ points, format = (v) => v, hauteur = 170 }) {
  const L = 320, H = hauteur, g = 42, d = 14, h = 10, b = 28;
  const ys = points.map((p) => p.y).concat([1]);
  const t = graduations(Math.min(...ys), Math.max(...ys));
  const y0 = t[0], y1 = t[t.length - 1];
  const X = (v) => g + ((v - 1) * (L - g - d)) / 9;
  const Y = (v) => h + (H - h - b) * (1 - (v - y0) / (y1 - y0 || 1));
  const grille = t.map((v) => `<line x1="${g}" x2="${L - d}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRILLE}" stroke-width="1"/>
    <text x="${g - 6}" y="${Y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="${TEXTE}">${escSvg(format(v))}</text>`).join('');
  const repere = `<line x1="${g}" x2="${L - d}" y1="${Y(1)}" y2="${Y(1)}" stroke="${REPERE}" stroke-width="1.5"/>`;
  const axe = [1, 4, 7, 10].map((v) => `<text x="${X(v)}" y="${H - 12}" font-size="10.5" fill="${TEXTE}" text-anchor="middle">${v}</text>`).join('')
    + `<text x="${(L + g) / 2}" y="${H - 1}" font-size="10.5" fill="${TEXTE}" text-anchor="middle">ressenti</text>`;
  // Léger décalage pour les points qui se superposent.
  const vus = new Map();
  const pts = points.map((p) => {
    const k = `${p.x}|${Math.round(p.y * 50)}`;
    const n = vus.get(k) || 0; vus.set(k, n + 1);
    const cx = X(p.x) + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 6;
    return `<circle cx="${cx}" cy="${Y(p.y)}" r="4.5" fill="${ACCENT}" fill-opacity=".85" stroke="#fff" stroke-width="2"/>
      <circle cx="${cx}" cy="${Y(p.y)}" r="13" fill="transparent" data-tip="${escSvg(p.tip)}"/>`;
  }).join('');
  return `<svg class="graphe" viewBox="0 0 ${L} ${H}" role="img">${grille}${repere}${axe}${pts}</svg>`;
}

/** Petite courbe sans axes pour les listes. */
export function mini(valeurs, creux = []) {
  const L = 76, H = 24, m = 4;
  if (!valeurs.length) return '';
  const min = Math.min(...valeurs), max = Math.max(...valeurs);
  const X = (i) => (valeurs.length === 1 ? L / 2 : m + (i * (L - 2 * m)) / (valeurs.length - 1));
  const Y = (v) => (max === min ? H / 2 : m + (H - 2 * m) * (1 - (v - min) / (max - min)));
  const ligne = valeurs.length > 1 ? `<polyline points="${valeurs.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}" fill="none" stroke="${ACCENT}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>` : '';
  const ronds = valeurs.map((v, i) => (creux.includes(i) ? `<circle cx="${X(i)}" cy="${Y(v)}" r="2.4" fill="#fff" stroke="${ACCENT}" stroke-width="1.3"/>` : '')).join('');
  const i = valeurs.length - 1;
  return `<svg class="mini" viewBox="0 0 ${L} ${H}" aria-hidden="true">${ligne}${ronds}<circle cx="${X(i)}" cy="${Y(valeurs[i])}" r="2.8" fill="${ACCENT}"/></svg>`;
}

/**
 * Bulle d'information : seulement en touchant un point (zone [data-tip]), ancrée au-dessus de lui.
 * En glissant, la cible est recalculée sous le doigt (le navigateur garde sinon la première cible) :
 * la bulle passe au point suivant, ou disparaît entre deux points. Toucher ailleurs la ferme.
 */
export function activerBulles() {
  const bulle = document.createElement('div');
  bulle.className = 'bulle';
  bulle.hidden = true;
  document.body.appendChild(bulle);
  let actuelle = null;
  const cacher = () => { bulle.hidden = true; actuelle = null; };
  const montrer = (ev) => {
    if (ev.type === 'pointermove' && ev.pointerType !== 'mouse' && !ev.buttons && !ev.pressure) return;
    const sous = document.elementFromPoint(ev.clientX, ev.clientY);
    const cible = sous?.closest?.('[data-tip]');
    if (!cible) return cacher();
    if (cible === actuelle) return;
    actuelle = cible;
    bulle.replaceChildren(...cible.dataset.tip.split('\n').map((t, i) => {
      const l = document.createElement(i ? 'span' : 'strong');
      l.textContent = t;
      return l;
    }));
    bulle.hidden = false;
    const z = cible.getBoundingClientRect(), r = bulle.getBoundingClientRect();
    const rond = cible.tagName === 'circle';
    const cx = z.left + z.width / 2;
    const haut = rond ? z.top + z.height / 2 - 6 : z.top; // centre du point, ou haut d'une case / barre
    const x = Math.min(Math.max(8, cx - r.width / 2), window.innerWidth - r.width - 8);
    const y = haut - r.height - 8 < 8 ? (rond ? z.top + z.height / 2 + 10 : z.bottom + 8) : haut - r.height - 8;
    bulle.style.left = `${x}px`;
    bulle.style.top = `${y}px`;
  };
  document.addEventListener('pointerdown', montrer, { passive: true });
  document.addEventListener('pointermove', montrer, { passive: true });
  window.addEventListener('scroll', cacher, { passive: true });
}

/**
 * Jauge horizontale à zones : zones [{ de, a, couleur, t }], valeur marquée d'un rond.
 * bornes : valeurs à écrire sous la jauge (par défaut les limites des zones).
 */
export function jauge({ valeur, zones, min = zones[0].de, max = zones[zones.length - 1].a, format = (v) => v, bornes = null }) {
  const L = 320, H = 34, g = 8, d = 8, y = 9, h = 8;
  const X = (v) => g + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (L - g - d);
  const segs = zones.map((z, i) => `<rect x="${X(z.de) + (i ? 1 : 0)}" y="${y}" width="${Math.max(0, X(z.a) - X(z.de) - (i ? 1 : 0))}" height="${h}" rx="${i === 0 || i === zones.length - 1 ? 3 : 0}" fill="${z.couleur}"/>`).join('');
  const lim = bornes || [...new Set(zones.flatMap((z) => [z.de, z.a]))].slice(1, -1);
  const textes = lim.map((v) => `<text x="${X(v)}" y="${H - 2}" text-anchor="middle" font-size="10" fill="${TEXTE}">${escSvg(format(v))}</text>`).join('');
  const marque = valeur == null ? '' : `<circle cx="${X(valeur)}" cy="${y + h / 2}" r="6" fill="#fff" stroke="#3f4652" stroke-width="2"/>`;
  return `<svg class="jauge" viewBox="0 0 ${L} ${H}" aria-hidden="true">${segs}${marque}${textes}</svg>`;
}

// Fréquentation : du vert (personne) au rouge doux (9 et plus).
export const COULEURS_AFFLUENCE = ['#d5ece4', '#b7dccd', '#efd9a2', '#e8b48e', '#d98a7c'];
const melange = (a, b, t) => {
  const c = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(c(a, i) + (c(b, i) - c(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
};
const couleurAffluence = (v) => { const i = Math.min(3, Math.floor(v)); return melange(COULEURS_AFFLUENCE[i], COULEURS_AFFLUENCE[i + 1], v - i); };

/**
 * ouvertures : [début, fin] en minutes par jour, ou null (fermé) ; hors ouverture, la case reste vide.
 * saisies : à la place de l'affluence, des créneaux [{ j, de, a?, tip }] montrés tels quels, sans calcul.
 * Frise de fréquentation : une ligne par jour (lundi d'abord), de debut à fin (minutes), cases de pas.
 * Plus il y a de séances sur une case, plus elle est franche ; jamais observé = gris.
 */
export function frise({ jours, debut, fin, pas, maintenant = null, ouvertures = null, saisies = null }) {
  const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
  const L = 320, g = 30, d = 4, h0 = 16, rang = 22, haut = 16;
  const lg = (L - g - d) / jours[0].length;
  const H = h0 + rang * 7 + 4;
  const X = (min) => g + ((min - debut) / pas) * lg;
  const hm = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
  const heures = [];
  for (let m = debut; m <= fin; m += 180) heures.push(`<text x="${X(m)}" y="10" text-anchor="${m === fin ? 'end' : 'middle'}" font-size="10" fill="${TEXTE}">${m / 60} h</text><line x1="${X(m)}" x2="${X(m)}" y1="${h0 - 3}" y2="${H - 4}" stroke="#fff" stroke-width="1"/>`);
  const lignes = jours.map((cases, j) => {
    const y = h0 + j * rang;
    const rects = cases.map((c, k) => {
      const m = debut + k * pas;
      const o = ouvertures?.[j];
      const ferme = ouvertures && (!o || m + pas <= o[0] || m >= o[1]);
      if (saisies || (ferme && !c.n)) return ferme ? '' : `<rect x="${X(m)}" y="${y}" width="${lg + 0.2}" height="${haut}" fill="#eceff2"/>`;
      const nb = c.n ? Math.round(c.moy * 10) / 10 : 0;
      const tip = c.n ? `${JOURS[j]} ${hm(m)}–${hm(m + pas)}\n≈ ${String(nb).replace('.', ',')} personne${nb >= 2 ? 's' : ''} en moyenne\n${c.n} séance${c.n > 1 ? 's' : ''}${c.approx ? ` (dont ${c.approx} en tranches, approximative${c.approx > 1 ? 's' : ''})` : ''}` : `${JOURS[j]} ${hm(m)}–${hm(m + pas)}\njamais observé`;
      const fill = c.n ? couleurAffluence(c.rang ?? c.moy) : '#eceff2';
      const op = c.n ? Math.min(1, 0.45 + 0.18 * c.n) : 1;
      return `<rect x="${X(m)}" y="${y}" width="${lg + 0.2}" height="${haut}" fill="${fill}" opacity="${op}" data-tip="${escSvg(tip)}"/>`;
    }).join('');
    // Une seule teinte, même là où deux créneaux se recouvrent : la frise montre, elle ne compte pas.
    const creneaux = (saisies || []).filter((x) => x.j === j).map((x) => {
      const de = Math.max(debut, Math.min(fin, x.de)), a = x.a == null ? null : Math.max(de, Math.min(fin, x.a));
      const l = a == null ? 3 : Math.max(3, X(a) - X(de));
      return `<rect x="${X(de)}" y="${y}" width="${l}" height="${haut}" rx="1.5" fill="#d98a5c"/><rect x="${X(de) - Math.max(0, 12 - l) / 2}" y="${y - 2}" width="${Math.max(12, l)}" height="${haut + 4}" fill="transparent" data-tip="${escSvg(x.tip)}"/>`;
    }).join('');
    return `<text x="${g - 6}" y="${y + 11.5}" text-anchor="end" font-size="10.5" fill="${maintenant?.j === j ? '#3f4652' : TEXTE}" font-weight="${maintenant?.j === j ? 700 : 400}">${JOURS[j]}</text>${rects}${creneaux}`;
  }).join('');
  const now = maintenant && maintenant.min >= debut && maintenant.min <= fin
    ? `<line x1="${X(maintenant.min)}" x2="${X(maintenant.min)}" y1="${h0 + maintenant.j * rang - 2}" y2="${h0 + maintenant.j * rang + haut + 2}" stroke="#3f4652" stroke-width="1.6"/>` : '';
  return `<svg class="graphe frise" viewBox="0 0 ${L} ${H}" role="img">${lignes}${heures.join('')}${now}</svg>`;
}
