// Réordonner une liste en glissant.
import * as S from './store.js';
import { active } from './ecrans/seance.js';

// Glisser-déposer aimanté (splits de l'accueil et blocs de la séance).
// Les écouteurs sont sur la fenêtre : déplacer l'élément dans la page ne coupe pas le geste.
export function activerGlisser(ev) {
  const poignee = ev.target.closest('[data-glisser]');
  if (!poignee) return;
  const item = poignee.closest('[data-id]');
  const liste = item?.parentElement;
  if (!liste?.dataset.liste) return;
  const fenetre = liste.closest('.fenetre'); // liste dans un panneau : c'est lui qui défile
  ev.preventDefault();
  item.classList.add('glisse');
  document.body.classList.add('en-glisse');
  let ty = 0;
  const centre = () => { const r = item.getBoundingClientRect(); return r.top - ty + r.height / 2; };
  const ecart = ev.clientY - centre();
  let derniereY = ev.clientY;
  let defile = 0;

  const placer = (y) => {
    const doigt = y - ecart;
    const voisins = [...liste.children];
    const i = voisins.indexOf(item);
    const prec = voisins[i - 1], suiv = voisins[i + 1];
    const animer = (fn) => {
      const avant = new Map(voisins.filter((x) => x !== item).map((x) => [x, x.getBoundingClientRect().top]));
      fn();
      for (const [x, t] of avant) {
        const d = t - x.getBoundingClientRect().top;
        if (!d) continue;
        x.style.transition = 'none';
        x.style.transform = `translateY(${d}px)`;
        x.getBoundingClientRect();
        x.style.transition = 'transform .18s ease';
        x.style.transform = '';
      }
    };
    if (prec && doigt < prec.getBoundingClientRect().top + prec.offsetHeight / 2) animer(() => liste.insertBefore(item, prec));
    else if (suiv && doigt > suiv.getBoundingClientRect().top + suiv.offsetHeight / 2) animer(() => liste.insertBefore(item, suiv.nextSibling));
    item.style.transition = 'none';
    item.style.transform = '';
    ty = 0;
    ty = doigt - centre();
    item.style.transform = `translateY(${ty}px)`;
  };
  // Défilement automatique près des bords de l'écran.
  const boucle = () => {
    if (!defile) return;
    (fenetre || window).scrollBy(0, defile);
    placer(derniereY);
    requestAnimationFrame(boucle);
  };
  const suivre = (e) => {
    derniereY = e.clientY;
    placer(e.clientY);
    const bord = fenetre?.getBoundingClientRect();
    const haut = bord ? bord.top : 0, h = bord ? Math.min(bord.bottom, window.innerHeight) : window.innerHeight;
    const avant = defile;
    defile = e.clientY < haut + 70 ? -8 : e.clientY > h - (bord ? 70 : 110) ? 8 : 0;
    if (defile && !avant) requestAnimationFrame(boucle);
  };
  const lacher = () => {
    defile = 0;
    window.removeEventListener('pointermove', suivre);
    window.removeEventListener('pointerup', lacher);
    window.removeEventListener('pointercancel', lacher);
    item.style.transition = 'transform .16s ease';
    item.style.transform = '';
    setTimeout(() => {
      item.classList.remove('glisse');
      item.style.transition = '';
      document.body.classList.remove('en-glisse');
    }, 170);
    const ids = [...liste.children].map((x) => x.dataset.id);
    const trier = (arr) => arr.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    if (liste.dataset.liste === 'splits') S.ordonnerSplits(liste.dataset.programme, ids);
    else if (liste.dataset.liste === 'muscles' || liste.dataset.liste === 'categories') {
      trier(liste.dataset.liste === 'muscles' ? S.muscles() : S.idees().categories);
      S.enregistrer();
      if (liste.dataset.liste === 'categories') liste.dispatchEvent(new CustomEvent('range'));
    } else if (liste.dataset.liste === 'modele') {
      trier(S.programme(liste.dataset.programme).splits.find((x) => x.id === liste.dataset.split).blocs);
      S.enregistrer();
    } else {
      const s = active();
      s.blocs.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      S.enregistrer();
    }
  };
  window.addEventListener('pointermove', suivre, { passive: true });
  window.addEventListener('pointerup', lacher);
  window.addEventListener('pointercancel', lacher);
}
