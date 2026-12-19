// Exporter, importer une sauvegarde (Panakeia ou Sport), revenir en arrière.
import { texteDernierExport } from './accueil.js';
import * as S from '../store.js';
import * as X from '../export.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { I } from '../icones.js';
import { lireSauvegarde, resumer } from '../importer.js';
import { route } from '../navigation.js';
import { aller, confirmerDeux, couche, esc, fermer, ouvrirFenetre, partagerFichier, toast } from '../ui.js';

export const CHOIX_FICHIER = '<input type="file" accept=".txt,.json,text/plain,application/json" data-fichier hidden>';
export const boutonImport = (texte, classe = '') => `<label class="btn btn-large fichier ${classe}">${I.article} ${texte}${CHOIX_FICHIER}</label>`;

/** Export complet en un toucher. Le fichier porte sa propre date ; elle n'est retenue ici que s'il est bien parti. */
export async function exporterTout() {
  const r = S.get().reglages;
  const avant = r.dernierExport;
  const date = new Date().toISOString();
  r.dernierExport = date;
  const contenu = S.contenuSauvegarde();
  r.dernierExport = avant;
  if (!(await partagerFichier(X.nomComplet(), contenu))) return;
  S.get().reglages.dernierExport = date;
  S.enregistrer();
  document.querySelectorAll('[data-dernier-export]').forEach((x) => { x.textContent = texteDernierExport(); });
}

/** Remet les données d'avant le dernier import (deux touchers). */
export async function revenirAvantImport(bouton) {
  if (!confirmerDeux(bouton)) return toast('Touche encore : les données actuelles seront remplacées');
  if (!(await S.annulerImport())) return toast('Retour en arrière impossible');
  aller('#/'); toast("Données d'avant l'import remises");
}

/** Lignes « Séances 25 » d'un résumé, sans ce qui est à zéro. */
const listeResume = (l) => `<ul class="resume-import">${l.filter((x) => x.valeur).map((x) => `<li><span>${x.nom}</span><b>${x.valeur.toLocaleString('fr-FR')}${x.unite ? ` ${x.unite}` : ''}</b></li>`).join('') || '<li><span>Aucune donnée dans ce fichier</span></li>'}</ul>`;

const refus = (titre, message) => ouvrirFenetre(`
  <h2>${titre}</h2>
  <p class="aide">${esc(message)}</p>
  <p class="aide">Rien n'a été modifié sur cet appareil.</p>
  ${boutonImport('Choisir un autre fichier')}
  <div class="actions-sec"><button class="lien" data-ferme>Fermer</button></div>`);

async function choisirFichier(f) {
  let lu, resume;
  try { lu = lireSauvegarde(await f.text()); resume = resumer(lu.etat); } catch (e) { return refus('Import impossible', e.message); }
  const se = lu.etat.encours && lu.etat.seances.find((x) => x.id === lu.etat.encours);
  const ici = S.seanceEnCours();
  const quand = lu.exporte ? `, exporté le ${dateCourte(aujourdhui(new Date(lu.exporte)), true)}` : '';
  ouvrirFenetre(`
    <h2>Importer ce fichier ?</h2>
    <p class="aide"><strong>Sauvegarde de ${lu.origine}</strong>${quand}<br><small>${esc(f.name)}</small></p>
    ${listeResume(resume)}
    ${se ? `<p class="aide attention-import">Une séance est en cours dans ce fichier (${esc(se.nom)}). Elle restera en cours ici.</p>` : ''}
    ${ici ? `<p class="aide attention-import">Ta séance en cours ici (${esc(ici.nom)}) sera remplacée.</p>` : ''}
    ${S.estVide() ? '' : '<p class="aide">Les données actuelles de cet appareil seront remplacées. Tu pourras revenir en arrière.</p>'}
    ${lu.origine === 'Sport' && S.PROPRES.some((k) => resumer({ programmes: [], seances: [], [k]: S.get()[k] }).some((x) => x.valeur)) ? "<p class=\"aide\">Ce que tu as noté ici et que Sport ne connaît pas est gardé : nuits, journées, maladies, repères.</p>" : ''}
    <button class="btn btn-principal btn-large" data-f="ok">Importer</button>
    <div class="actions-sec"><button class="lien" data-ferme>Annuler</button></div>`);
  const ok = couche.querySelector('[data-f="ok"]');
  ok.onclick = async () => {
    ok.disabled = true; ok.textContent = 'Import et vérification…';
    let fait;
    try { fait = await S.importer(lu); } catch (e) { console.error(e); return refus('Import annulé', e?.name === 'QuotaExceededError' ? "La mémoire de l'appareil est pleine." : `${e.message}.`); }
    // Les écrans ouverts avant l'import n'existent peut-être plus : on repart de l'accueil.
    if (location.hash && location.hash !== '#/') { aller('#/'); await new Promise((r) => { window.addEventListener('hashchange', () => setTimeout(r), { once: true }); }); } else route();
    ouvrirFenetre(`
      <h2>Import réussi</h2>
      <p class="aide">Tout a été relu et comparé au fichier : rien ne manque.</p>
      ${listeResume(fait)}
      ${lu.origine === 'Sport' ? '<p class="aide">Exporte maintenant : ce sera ton premier fichier Panakeia.</p>' : ''}
      <button class="btn btn-principal btn-large" data-f="exporter">${I.partage} Export complet</button>
      <div class="actions-sec"><button class="lien" data-ferme>Plus tard</button></div>`);
    couche.querySelector('[data-f="exporter"]').onclick = exporterTout;
  };
}

document.addEventListener('change', (ev) => {
  const c = ev.target.closest?.('[data-fichier]');
  const f = c?.files?.[0];
  if (!f) return;
  c.value = '';
  choisirFichier(f);
});
couche.addEventListener('click', (ev) => { if (ev.target.closest('[data-ferme]')) fermer(); });

/** Les données existent mais ne se lisent pas : on n'écrit rien, on propose de les mettre à l'abri. */
export function vueIllisible(app) {
  app.innerHTML = `
    <header class="bandeau-tete"><div class="bandeau-ligne"><div class="bandeau-titre"><h1>Panakeia</h1></div></div></header>
    <div class="carte-texte"><p class="graphe-titre">Les données de cet appareil ne s'ouvrent pas</p>
      <p>Rien n'a été effacé. Ferme complètement l'appli puis rouvre-la. Si le message revient, garde une copie de ce qui est enregistré avant toute autre chose.</p></div>
    <button class="btn btn-principal btn-large" data-brut>Enregistrer une copie brute</button>`;
  app.querySelector('[data-brut]').onclick = async () => {
    const t = await S.texteBrut().catch(() => null);
    if (t == null) return toast('Aucune donnée lisible');
    partagerFichier(`${aujourdhui().replaceAll('-', '')} - Panakeia - Copie brute.txt`, t);
  };
}
