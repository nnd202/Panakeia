// Revenir d'où l'on vient. Chaque écran ouvert garde sa place dans une pile (pile[position] = adresse) ;
// la position est écrite dans l'historique du navigateur : la flèche et le bouton précédent du téléphone
// suivent donc le même chemin. Un panneau ouvert ajoute une entrée à part, que « précédent » referme d'abord.

const CLE = 'panakeia-pile';
const actuelle = () => location.hash || '#/';

/** Ce que l'appli confie à ce fichier (voir navigation.js et ui.js). */
export const liens = {
  afficher: () => {}, // dessine l'écran de l'adresse actuelle
  existe: () => true, // l'écran de cette adresse existe-t-il encore (suivi supprimé, séance finie…) ?
  parent: () => '#/', // où aller quand il n'y a rien derrière (appli ouverte directement sur cet écran)
  panneauOuvert: () => false,
  fermerPanneau: () => {}, // (vrai) : fermé par « précédent », son entrée est déjà retirée
};
/** On quitte l'écran depuis un panneau : il se ferme d'abord, avec son entrée. */
const sansPanneau = () => { if (liens.panneauOuvert()) liens.fermerPanneau(false); };

let pile = ['#/'];
let pos = 0;
let remplace = false; // le prochain changement d'adresse remplace l'écran actuel au lieu de s'ajouter
let attente = false; // un retour qui retire l'entrée d'un panneau est en cours
let ensuite = null; // ce qu'il faudra faire juste après
const hauteurs = []; // défilement de chaque écran de la pile

const garder = () => { try { sessionStorage.setItem(CLE, JSON.stringify(pile)); } catch { /* sans gravité */ } };
export const pileActuelle = () => ({ pile: pile.slice(0, pos + 1), pos });

/** À appeler une fois, avant le premier affichage. */
export function demarrerHistorique() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const st = history.state;
  let gardee = null;
  try { gardee = JSON.parse(sessionStorage.getItem(CLE)); } catch { /* absente */ }
  if (st?.pos != null && Array.isArray(gardee) && gardee[st.pos] === actuelle()) { pile = gardee; pos = st.pos; }
  else { pile = [actuelle()]; pos = 0; }
  // Page rechargée pendant qu'un panneau était ouvert : son entrée n'a plus lieu d'être.
  if (st?.panneau) { attente = true; history.back(); } else history.replaceState({ pos }, '');
  garder();
  window.addEventListener('popstate', surPrecedent);
  window.addEventListener('hashchange', surChangement);
}

function surPrecedent() {
  if (attente) {
    attente = false;
    const f = ensuite; ensuite = null;
    if (f) f();
    return;
  }
  if (liens.panneauOuvert()) liens.fermerPanneau(true);
}

function surChangement() {
  const h = actuelle();
  const st = history.state;
  if (st?.pos != null) { // écran déjà visité : précédent ou suivant
    const recule = st.pos <= pos;
    pos = st.pos;
    pile[pos] = h;
    if (!liens.existe(h)) { // l'écran n'existe plus : on passe au-dessus
      if (recule && pos > 0) return history.back();
      return remplacer(liens.parent(h));
    }
    garder();
    liens.afficher();
    window.scrollTo(0, hauteurs[pos] || 0);
    if (st.panneau) { attente = true; history.back(); } // entrée d'un panneau resté derrière : on la saute
    return;
  }
  if (!remplace) { pos += 1; pile.length = pos; hauteurs.length = pos; }
  remplace = false;
  pile[pos] = h;
  history.replaceState({ pos }, '');
  garder();
  liens.afficher();
}

/** Remplace l'écran actuel (onglets, élément suivant…) : le retour ne repassera pas par lui. */
export function remplacer(h) {
  sansPanneau();
  if (attente) { ensuite = () => remplacer(h); return; }
  if (h === actuelle()) return liens.afficher();
  if (pos > 0 && pile[pos - 1] === h) return history.back();
  remplace = true;
  location.replace(h);
}

/** Va à un écran. S'il est déjà derrière soi, on y revient au lieu de l'empiler une deuxième fois. */
export function aller(h) {
  sansPanneau();
  if (attente) { ensuite = () => aller(h); return; }
  if (h === actuelle()) return liens.afficher();
  const i = pile.lastIndexOf(h, pos - 1);
  hauteurs[pos] = window.scrollY;
  if (pos > 0 && i >= 0) return history.go(i - pos);
  location.hash = h;
}

/** La flèche : l'écran d'où l'on vient, ou l'écran parent s'il n'y a rien derrière. */
export function retour() {
  sansPanneau();
  if (attente) { ensuite = retour; return; }
  if (pos > 0) return history.back();
  const h = liens.parent(actuelle());
  if (h) remplacer(h);
}

/** Un panneau s'ouvre : « précédent » devra le fermer, pas quitter l'écran. */
export function entreePanneau() {
  if (attente) { const avant = ensuite; ensuite = () => { if (avant) avant(); if (liens.panneauOuvert()) entreePanneau(); }; return; }
  if (!history.state?.panneau) history.pushState({ pos, panneau: true }, '');
}
/** Le panneau s'est fermé autrement (croix, fond, enregistrement) : on retire son entrée. */
export function sortiePanneau() {
  if (attente || !history.state?.panneau) return;
  attente = true;
  history.back();
}
