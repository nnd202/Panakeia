// Échelles et couleurs des notes, les mêmes partout.
// Double (nuit, journée, forme, humeur) : −5 à +5, 0 = ordinaire. Simple (stress, colère, douleur) : 0 à 10, 0 = il n'y en a pas.
// Blanc : 0. Rouge : ça va mal. Turquoise : ça va bien. « Pas noté » n'a pas de couleur : on voit le fond, avec un point.
export const BLANC = '#ffffff';
export const ROUGES = ['#f9d3cc', '#f0a195', '#dd6a60', '#b93a3a', '#7d1a24'];
export const TURQUOISES = ['#c9ece6', '#8fd6cc', '#4db5ad', '#1f8a89', '#0e5a60'];
/** Appétit : ni bien ni mal, donc ni rouge ni turquoise ; blanc = comme d'habitude. */
export const APPETIT = { sans: '#7c8fb5', normal: BLANC, bon: '#dda945' };
export const FOND = '#dfe5e9';

export function couleurNote(v, double = false) {
  if (v == null) return null;
  if (v === 0) return BLANC;
  if (double) return v < 0 ? ROUGES[Math.min(5, -v) - 1] : TURQUOISES[Math.min(5, v) - 1];
  return ROUGES[Math.min(4, Math.ceil(v / 2) - 1)];
}
/** Couleur du texte posé sur une note. */
export const encre = (v, double = false) => ((double ? Math.abs(v) >= 4 : v >= 7) ? '#fff' : '#23303a');
export const signe = (v, double = false) => (double ? (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0') : String(v));
export const valeurs = (double = false) => Array.from({ length: 11 }, (_, i) => (double ? i - 5 : i));
