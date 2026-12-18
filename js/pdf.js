// Petit générateur PDF maison : texte (Helvetica, accents en WinAnsi), traits, rectangles, courbes,
// tableaux. Aucune dépendance, aucun accès au DOM. Points PDF, origine en haut à gauche.
// Mise : mise en page A4 (en-tête, pied « page n / N », sections, tuiles, tableaux, courbes).

// Largeurs Helvetica / Helvetica-Bold (1/1000 em), codes 32 à 255 en WinAnsi.
const L_NORMAL = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
const L_GRAS = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];

const SPECIAUX = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
const REMPLACE = { '−': '-', '≈': '~', '↘': '>', '≥': '>=', '≤': '<=', '→': '->', '←': '<-', ' ': ' ', ' ': ' ', '​': '', '✓': 'v', '\n': ' ', '\t': ' ' };

/** Texte en octets WinAnsi (une lettre = un octet) ; ce qui n'existe pas en WinAnsi est remplacé. */
export function winAnsi(t) {
  let o = '';
  for (const ch of String(t ?? '').normalize('NFC')) {
    if (ch in REMPLACE) { o += REMPLACE[ch]; continue; }
    const c = ch.codePointAt(0);
    if (c >= 32 && c < 127) o += ch;
    else if (c >= 0xa0 && c <= 0xff) o += String.fromCharCode(c);
    else if (SPECIAUX[ch]) o += String.fromCharCode(SPECIAUX[ch]);
    else o += '?';
  }
  return o;
}

export function largeur(t, taille, gras = false) {
  const L = gras ? L_GRAS : L_NORMAL;
  let w = 0;
  for (const c of winAnsi(t)) w += L[c.charCodeAt(0) - 32] || 556;
  return (w * taille) / 1000;
}

/** Coupe un texte en lignes d'au plus max points de large (un mot trop long est coupé net). */
export function couper(t, max, taille, gras = false) {
  const lignes = [];
  for (const para of String(t ?? '').split('\n')) {
    let l = '';
    for (const mot of para.split(/ +/)) {
      const essai = l ? `${l} ${mot}` : mot;
      if (largeur(essai, taille, gras) <= max || !l) {
        if (!l && largeur(mot, taille, gras) > max) { // mot plus large que la colonne
          let m = '';
          for (const c of mot) { if (largeur(m + c, taille, gras) > max && m) { lignes.push(m); m = ''; } m += c; }
          l = m;
        } else l = essai;
      } else { lignes.push(l); l = mot; }
    }
    lignes.push(l);
  }
  return lignes;
}

const n = (v) => String(Math.round(v * 100) / 100);
const echap = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
function rgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => n(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');
}
const K = 0.5523; // arc de cercle en Bézier

export class PDF {
  constructor() { this.pages = []; this.L = 595.28; this.H = 841.89; this.titre = ''; }
  page() { this.p = { ops: [] }; this.pages.push(this.p); return this.p; }
  op(s) { this.p.ops.push(s); }
  Y(y) { return n(this.H - y); }

  /** y : ligne de base du texte. align : g, c ou d (x est alors le bord droit). */
  texte(x, y, t, { taille = 10, gras = false, couleur = '#2f343b', align = 'g' } = {}) {
    const s = winAnsi(t);
    if (!s) return;
    const w = largeur(t, taille, gras);
    const xx = align === 'd' ? x - w : align === 'c' ? x - w / 2 : x;
    this.op(`BT /${gras ? 'F2' : 'F1'} ${n(taille)} Tf ${rgb(couleur)} rg ${n(xx)} ${this.Y(y)} Td (${echap(s)}) Tj ET`);
  }

  style({ couleur = '#2f343b', epaisseur = 0.6, tirets = null, remplir = null } = {}) {
    return `${rgb(couleur)} RG ${n(epaisseur)} w ${tirets ? `[${tirets.join(' ')}] 0 d` : '[] 0 d'} 1 j 1 J${remplir ? ` ${rgb(remplir)} rg` : ''}`;
  }

  trait(x1, y1, x2, y2, o = {}) {
    this.op(`q ${this.style(o)} ${n(x1)} ${this.Y(y1)} m ${n(x2)} ${this.Y(y2)} l S Q`);
  }

  polyligne(pts, o = {}) {
    if (pts.length < 2) return;
    this.op(`q ${this.style(o)} ${pts.map(([x, y], i) => `${n(x)} ${this.Y(y)} ${i ? 'l' : 'm'}`).join(' ')} S Q`);
  }

  /** Rectangle (x, y en haut à gauche), arrondi si rayon. remplir et/ou trait (couleur du contour). */
  rect(x, y, w, h, { remplir = null, trait = null, epaisseur = 0.6, rayon = 0 } = {}) {
    const r = Math.min(rayon, w / 2, h / 2);
    let chemin;
    if (!r) chemin = `${n(x)} ${this.Y(y + h)} ${n(w)} ${n(h)} re`;
    else {
      const x0 = x, x1 = x + w, y0 = this.H - y - h, y1 = this.H - y, k = r * K;
      chemin = [`${n(x0 + r)} ${n(y0)} m`, `${n(x1 - r)} ${n(y0)} l`, `${n(x1 - r + k)} ${n(y0)} ${n(x1)} ${n(y0 + r - k)} ${n(x1)} ${n(y0 + r)} c`,
        `${n(x1)} ${n(y1 - r)} l`, `${n(x1)} ${n(y1 - r + k)} ${n(x1 - r + k)} ${n(y1)} ${n(x1 - r)} ${n(y1)} c`,
        `${n(x0 + r)} ${n(y1)} l`, `${n(x0 + r - k)} ${n(y1)} ${n(x0)} ${n(y1 - r + k)} ${n(x0)} ${n(y1 - r)} c`,
        `${n(x0)} ${n(y0 + r)} l`, `${n(x0)} ${n(y0 + r - k)} ${n(x0 + r - k)} ${n(y0)} ${n(x0 + r)} ${n(y0)} c`, 'h'].join(' ');
    }
    const op = remplir && trait ? 'B' : remplir ? 'f' : 'S';
    this.op(`q ${this.style({ couleur: trait || '#000000', epaisseur, remplir })} ${chemin} ${op} Q`);
  }

  disque(x, y, r, { remplir = '#2f343b', trait = null, epaisseur = 0.6 } = {}) {
    const cx = x, cy = this.H - y, k = r * K;
    const c = [`${n(cx + r)} ${n(cy)} m`, `${n(cx + r)} ${n(cy + k)} ${n(cx + k)} ${n(cy + r)} ${n(cx)} ${n(cy + r)} c`,
      `${n(cx - k)} ${n(cy + r)} ${n(cx - r)} ${n(cy + k)} ${n(cx - r)} ${n(cy)} c`, `${n(cx - r)} ${n(cy - k)} ${n(cx - k)} ${n(cy - r)} ${n(cx)} ${n(cy - r)} c`,
      `${n(cx + k)} ${n(cy - r)} ${n(cx + r)} ${n(cy - k)} ${n(cx + r)} ${n(cy)} c`, 'h'].join(' ');
    this.op(`q ${this.style({ couleur: trait || remplir, epaisseur, remplir })} ${c} ${trait ? 'B' : 'f'} Q`);
  }

  /** Le fichier PDF, en octets. */
  octets() {
    const objs = [];
    const add = (s) => { objs.push(s); return objs.length; };
    const catalogue = add(null), racine = add(null);
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    for (const p of this.pages) {
      const contenu = p.ops.join('\n');
      const c = add(`<< /Length ${contenu.length} >>\nstream\n${contenu}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${racine} 0 R /MediaBox [0 0 ${n(this.L)} ${n(this.H)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
    }
    objs[catalogue - 1] = `<< /Type /Catalog /Pages ${racine} 0 R >>`;
    objs[racine - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    const info = add(`<< /Producer (Panakeia) /Title (${echap(winAnsi(this.titre))}) >>`);
    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const pos = [];
    objs.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogue} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const b = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
    return b;
  }
}

// --- Mise en page ---------------------------------------------------------------------

export const ENCRE = '#2f343b', GRIS = '#7b838c', CLAIR = '#a7aeb6', FILET = '#e1e5e9', ZEBRE = '#f6f7f8', ACCENT = '#7f9ea9';
export const SERIES = ['#5d8fa2', '#a2abb4', '#b39580', '#8c9f7d', '#9a8fb3'];

/** Pas « rond » pour les graduations (1, 2, 2,5, 5 × 10^n). */
function pasRond(etendue, nb) {
  const brut = etendue / Math.max(1, nb);
  const p = 10 ** Math.floor(Math.log10(brut || 1));
  for (const m of [1, 2, 2.5, 5, 10]) if (brut <= m * p) return m * p;
  return 10 * p;
}
const fmt = (v) => (Math.round(v * 100) / 100).toLocaleString('fr-FR');

export class Mise {
  /** titre, sousTitre (période…), date (« 04/12/2026 »). */
  constructor({ titre, sousTitre = '', date = '' }) {
    this.pdf = new PDF();
    this.pdf.titre = titre;
    Object.assign(this, { titre, sousTitre, date });
    this.m = 42;
    this.lg = this.pdf.L - 2 * this.m;
    this.bas = this.pdf.H - 46;
    this.nouvellePage();
  }

  nouvellePage() {
    const p = this.pdf, m = this.m;
    p.page();
    p.texte(m, 50, this.titre, { taille: 15, gras: true });
    if (this.sousTitre) p.texte(m, 65, this.sousTitre, { taille: 9.5, couleur: GRIS });
    if (this.date) p.texte(p.L - m, 50, `Généré le ${this.date}`, { taille: 8.5, couleur: GRIS, align: 'd' });
    p.trait(m, 75, p.L - m, 75, { couleur: ACCENT, epaisseur: 0.7 });
    this.y = 92;
  }

  besoin(h) { if (this.y + h > this.bas) this.nouvellePage(); }
  espace(h) { this.y += h; }

  section(t, sous = '') {
    this.besoin(48);
    this.y += 8;
    const p = this.pdf;
    p.rect(this.m, this.y, 2.5, 11, { remplir: ACCENT });
    p.texte(this.m + 8, this.y + 9.5, t, { taille: 11.5, gras: true });
    if (sous) p.texte(this.m + 14 + largeur(t, 11.5, true), this.y + 9.5, sous, { taille: 8.5, couleur: GRIS });
    this.y += 20;
  }

  /** Paragraphe coupé à la largeur. */
  texte(t, { taille = 9.5, couleur = ENCRE, gras = false, retrait = 0, interligne = 1.38 } = {}) {
    const lh = taille * interligne;
    for (const l of couper(t, this.lg - retrait, taille, gras)) {
      this.besoin(lh);
      this.pdf.texte(this.m + retrait, this.y + taille * 0.85, l, { taille, couleur, gras });
      this.y += lh;
    }
  }

  /** Tuiles de chiffres clés : [{ titre, valeur, sous }]. */
  chiffres(tuiles, colonnes = Math.min(4, tuiles.length)) {
    const gap = 8, w = (this.lg - gap * (colonnes - 1)) / colonnes, h = 48;
    for (let i = 0; i < tuiles.length; i += colonnes) {
      this.besoin(h + gap);
      tuiles.slice(i, i + colonnes).forEach((t, k) => {
        const x = this.m + k * (w + gap), p = this.pdf;
        p.rect(x, this.y, w, h, { trait: FILET, epaisseur: 0.7, rayon: 5 });
        p.texte(x + 9, this.y + 14, t.titre, { taille: 7.8, couleur: GRIS });
        let tv = 14;
        while (tv > 8 && largeur(t.valeur, tv, true) > w - 18) tv -= 0.5;
        p.texte(x + 9, this.y + 31, t.valeur, { taille: tv, gras: true });
        if (t.sous) p.texte(x + 9, this.y + 42, couper(t.sous, w - 18, 7)[0], { taille: 7, couleur: GRIS });
      });
      this.y += h + gap;
    }
  }

  /**
   * Tableau. colonnes : [{ titre, l (fraction de la largeur), align: g | c | d }].
   * lignes : [cellules] où une cellule est un texte ou { t, gras, couleur } ;
   * ou { groupe: 'texte' } pour une ligne d'intertitre. L'en-tête se répète à chaque page.
   */
  tableau(colonnes, lignes, { taille = 8.5, zebre = true } = {}) {
    const p = this.pdf, pad = 4, lh = taille * 1.3;
    const total = colonnes.reduce((a, c) => a + (c.l || 1), 0);
    const ws = colonnes.map((c) => ((c.l || 1) / total) * this.lg);
    const xs = ws.map((_, i) => this.m + ws.slice(0, i).reduce((a, b) => a + b, 0));
    const entete = () => {
      const hs = colonnes.map((c, i) => couper(c.titre, ws[i] - 2 * pad, 7.6, true));
      const h = Math.max(...hs.map((l) => l.length)) * 7.6 * 1.25 + 7;
      this.besoin(h + lh * 2 + 16); // jamais un en-tête seul en bas de page
      colonnes.forEach((c, i) => hs[i].forEach((l, j) => {
        const x = c.align === 'd' ? xs[i] + ws[i] - pad : c.align === 'c' ? xs[i] + ws[i] / 2 : xs[i] + pad;
        p.texte(x, this.y + 8 + j * 7.6 * 1.25, l, { taille: 7.6, gras: true, couleur: GRIS, align: c.align || 'g' });
      }));
      this.y += h;
      p.trait(this.m, this.y, this.m + this.lg, this.y, { couleur: CLAIR, epaisseur: 0.6 });
    };
    entete();
    let rang = 0;
    for (const ligne of lignes) {
      if (ligne.groupe != null) {
        const h = taille * 1.3 + 10;
        if (this.y + h + lh > this.bas) { this.nouvellePage(); entete(); }
        p.texte(this.m + pad, this.y + h - 5, ligne.groupe, { taille: taille + 0.3, gras: true });
        this.y += h;
        p.trait(this.m, this.y, this.m + this.lg, this.y, { couleur: FILET, epaisseur: 0.5 });
        rang = 0;
        continue;
      }
      const cel = ligne.map((c) => (c != null && typeof c === 'object' ? c : { t: c ?? '' }));
      const ls = cel.map((c, i) => couper(String(c.t), ws[i] - 2 * pad, c.taille || taille, c.gras));
      const h = Math.max(1, ...ls.map((l) => l.length)) * lh + 6;
      if (this.y + h > this.bas) { this.nouvellePage(); entete(); }
      if (zebre && rang % 2) p.rect(this.m, this.y, this.lg, h, { remplir: ZEBRE });
      cel.forEach((c, i) => ls[i].forEach((l, j) => {
        const al = colonnes[i].align || 'g';
        const x = al === 'd' ? xs[i] + ws[i] - pad : al === 'c' ? xs[i] + ws[i] / 2 : xs[i] + pad;
        p.texte(x, this.y + 3 + (j + 0.8) * lh, l, { taille: c.taille || taille, gras: c.gras, couleur: c.couleur || ENCRE, align: al });
      }));
      this.y += h;
      rang++;
    }
    this.y += 8;
  }

  /**
   * Courbe. series : [{ points: [{ x, y }], couleur, epaisseur, tirets, marques, nom }].
   * etiquettesX : [{ x, t }] ; seuils : [{ y, t, couleur }] ; zones : [{ de, a, couleur }] (bandes horizontales).
   */
  courbe({ series, etiquettesX = [], seuils = [], zones = [], bande = [], hauteur = 150, yMin = null, yMax = null, formatY = fmt, titre = '', largeurPt = null, x0 = null }) {
    const p = this.pdf;
    const lgT = largeurPt || this.lg, gx = (x0 ?? this.m);
    const decal = bande.length ? 9 : 0; // petits carrés sous l'axe (séances…)
    const haut = (titre ? 14 : 0) + hauteur + 18 + decal + (series.some((s) => s.nom) ? 14 : 0);
    if (x0 == null) { this.besoin(haut + 4); this.y += 4; }
    let y = this.y;
    if (titre) { p.texte(gx, y + 9, titre, { taille: 9, gras: true }); y += 14; }
    const tous = series.flatMap((s) => s.points);
    if (!tous.length) return;
    let lo = Math.min(...tous.map((q) => q.y), ...seuils.map((s) => s.y)), hi = Math.max(...tous.map((q) => q.y), ...seuils.map((s) => s.y));
    if (yMin != null) lo = yMin; if (yMax != null) hi = yMax;
    if (hi === lo) { const d = Math.abs(hi) * 0.1 || 1; hi += d; lo -= d; }
    const pas = pasRond(hi - lo, 4);
    lo = Math.floor(lo / pas) * pas; hi = Math.ceil(hi / pas) * pas;
    if (yMin == null && lo > 0 && tous.every((q) => q.y >= 0) && lo - pas < 0) lo = Math.max(0, lo);
    const xsAll = [...tous.map((q) => q.x), ...bande.map((q) => q.x)];
    const xa = Math.min(...xsAll), xb = Math.max(...xsAll);
    const gauche = gx + 34, droite = gx + lgT - 6, ht = y + 4, hb = y + 4 + hauteur;
    const X = (v) => (xb === xa ? (gauche + droite) / 2 : gauche + ((v - xa) / (xb - xa)) * (droite - gauche));
    const Yv = (v) => hb - ((v - lo) / (hi - lo)) * (hb - ht);
    for (const z of zones) {
      const a = Math.max(lo, z.de ?? lo), b = Math.min(hi, z.a ?? hi);
      if (b > a) p.rect(gauche, Yv(b), droite - gauche, Yv(a) - Yv(b), { remplir: z.couleur });
    }
    for (let v = lo; v <= hi + pas / 1e6; v += pas) {
      p.trait(gauche, Yv(v), droite, Yv(v), { couleur: FILET, epaisseur: 0.4 });
      p.texte(gauche - 5, Yv(v) + 2.6, formatY(v), { taille: 7, couleur: GRIS, align: 'd' });
    }
    for (const s of seuils) {
      p.trait(gauche, Yv(s.y), droite, Yv(s.y), { couleur: s.couleur || CLAIR, epaisseur: 0.7, tirets: [3, 2.5] });
      if (s.t) p.texte(droite - 2, Yv(s.y) - 2.5, s.t, { taille: 6.8, couleur: s.couleur || GRIS, align: 'd' });
    }
    // Étiquettes de l'axe X, éclaircies pour ne pas se chevaucher.
    let finPrec = -Infinity;
    for (const e of etiquettesX) {
      const w = largeur(e.t, 6.8), x = Math.min(Math.max(X(e.x), gauche + w / 2), droite - w / 2);
      if (x - w / 2 < finPrec + 6) continue;
      p.texte(x, hb + 11 + decal, e.t, { taille: 6.8, couleur: GRIS, align: 'c' });
      finPrec = x + w / 2;
    }
    for (const s of series) {
      const pts = s.points.slice().sort((a, b) => a.x - b.x).map((q) => [X(q.x), Yv(q.y)]);
      p.polyligne(pts, { couleur: s.couleur || SERIES[0], epaisseur: s.epaisseur || 1.3, tirets: s.tirets });
      if (s.marques !== false && pts.length <= 60) for (const [x, yy] of pts) p.disque(x, yy, s.rayon || 1.7, { remplir: s.couleur || SERIES[0] });
    }
    for (const q of bande) p.rect(X(q.x) - 2.5, hb + 3, 5, 5, { remplir: q.couleur || CLAIR, rayon: 1 });
    let yl = hb + 18 + decal;
    if (series.some((s) => s.nom)) {
      let x = gauche;
      for (const s of series.filter((q) => q.nom)) {
        p.trait(x, yl + 4, x + 12, yl + 4, { couleur: s.couleur || SERIES[0], epaisseur: 1.6, tirets: s.tirets });
        p.texte(x + 16, yl + 6.5, s.nom, { taille: 7.4, couleur: GRIS });
        x += 26 + largeur(s.nom, 7.4);
      }
      yl += 14;
    }
    if (x0 == null) this.y = yl + 6;
    return yl + 6;
  }

  /** Petits multiples : plusieurs courbes côte à côte (2 par rangée). */
  courbes(liste, { parRangee = 2, hauteur = 95 } = {}) {
    const gap = 16, w = (this.lg - gap * (parRangee - 1)) / parRangee;
    for (let i = 0; i < liste.length; i += parRangee) {
      this.besoin(14 + hauteur + 24);
      let fin = this.y;
      liste.slice(i, i + parRangee).forEach((c, k) => {
        fin = Math.max(fin, this.courbe({ ...c, hauteur, largeurPt: w, x0: this.m + k * (w + gap) }) || fin);
      });
      this.y = fin + 4;
    }
  }

  /** Barres horizontales : [{ nom, a, b, texte }] (a foncé, b clair à la suite). */
  barres(items, { max = null } = {}) {
    const p = this.pdf, lh = 15, col = 120, val = 70;
    const m = max ?? Math.max(1, ...items.map((x) => (x.a || 0) + (x.b || 0)));
    const wb = this.lg - col - val;
    for (const x of items) {
      this.besoin(lh);
      p.texte(this.m, this.y + 10, couper(x.nom, col - 8, 8.5)[0], { taille: 8.5 });
      const wa = ((x.a || 0) / m) * wb, wbb = ((x.b || 0) / m) * wb;
      if (wa > 0) p.rect(this.m + col, this.y + 3, wa, 8, { remplir: ACCENT, rayon: 1.5 });
      if (wbb > 0) p.rect(this.m + col + wa + (wa ? 1 : 0), this.y + 3, wbb, 8, { remplir: '#cfdbe0', rayon: 1.5 });
      p.texte(this.m + this.lg, this.y + 10, x.texte, { taille: 8.5, align: 'd' });
      this.y += lh;
    }
    this.y += 6;
  }

  /** Note de bas de document, en gris. */
  note(t) { this.espace(4); this.texte(t, { taille: 7.8, couleur: GRIS }); }

  octets() {
    const p = this.pdf, N = p.pages.length;
    p.pages.forEach((pg, i) => { p.p = pg; p.texte(p.L - this.m, p.H - 24, `page ${i + 1} / ${N}`, { taille: 7.5, couleur: CLAIR, align: 'd' }); });
    return p.octets();
  }
}
