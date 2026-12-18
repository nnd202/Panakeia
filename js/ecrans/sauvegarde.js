// Écran : exporter, importer une sauvegarde (Panakeia ou Sport), revenir en arrière.
import * as S from '../store.js';
import * as X from '../export.js';
import { aujourdhui, dateCourte } from '../calc.js';
import { vueAccueil } from '../ecrans/accueil.js';
import { I } from '../icones.js';
import { lireSauvegarde, resumer } from '../importer.js';
import { route } from '../navigation.js';
import { aller, confirmerDeux, couche, esc, fermer, ouvrirFenetre, partagerFichier, toast } from '../ui.js';

const CHOIX_FICHIER = '<input type="file" accept=".txt,.json,text/plain,application/json" data-fichier hidden>';
export const boutonImport = (texte, classe = '') => `<label class="btn btn-large fichier ${classe}">${I.article} ${texte}${CHOIX_FICHIER}</label>`;

export function exporterTout() {
  S.get().reglages.dernierExport = new Date().toISOString();
  S.enregistrer();
  partagerFichier(X.nomComplet(), S.contenuSauvegarde());
  if (!location.hash || location.hash === '#/') setTimeout(() => { if (couche.hidden) vueAccueil(); }, 400);
}

export function fenetreSauvegarde() {
  ouvrirFenetre(`
    <h2>Sauvegarde</h2>
    <p class="aide">L'export complet contient tout : programmes, séances, suivis, réglages. C'est lui qui sert à tout restaurer.</p>
    <button class="btn btn-principal btn-large" data-f="exporter">${I.partage} Export complet</button>
    <p class="titre-choix">Importer</p>
    <p class="aide">Un export de Panakeia, ou l'export complet de Sport. Il remplace toutes les données de cet appareil ; tu vois d'abord ce qu'il contient.</p>
    ${boutonImport('Choisir un fichier')}
    ${S.copieDisponible() ? '<div class="actions-sec"><button class="lien" data-f="annuler-import">Revenir aux données d\'avant le dernier import</button></div>' : ''}
    <p class="aide centre">Les exports Structure et Données d'un programme se trouvent sur sa page.</p>`);
  couche.querySelector('[data-f="exporter"]').onclick = exporterTout;
  const annuler = couche.querySelector('[data-f="annuler-import"]');
  if (annuler) annuler.onclick = async () => {
    if (!confirmerDeux(annuler)) return toast('Touche encore : les données actuelles seront remplacées');
    if (!(await S.annulerImport())) return toast('Retour en arrière impossible');
    fermer(); aller('#/'); toast("Données d'avant l'import remises");
  };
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
    <button class="btn btn-principal btn-large" data-f="ok">Importer</button>
    <div class="actions-sec"><button class="lien" data-ferme>Annuler</button></div>`);
  const ok = couche.querySelector('[data-f="ok"]');
  ok.onclick = async () => {
    ok.disabled = true; ok.textContent = 'Import et vérification…';
    let fait;
    try { fait = await S.importer(lu); } catch (e) { console.error(e); return refus('Import annulé', e?.name === 'QuotaExceededError' ? "La mémoire de l'appareil est pleine." : `${e.message}.`); }
    // Les écrans ouverts avant l'import n'existent peut-être plus : on repart de l'accueil.
    if (location.hash && location.hash !== '#/') aller('#/'); else route();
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
