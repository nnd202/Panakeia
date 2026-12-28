// Point de départ : actions des boutons et lancement.
import * as S from './store.js';
import * as X from './export.js';
import * as G from './graph.js';
import * as N from './nutriments.js';
import * as D from './documents.js';
import * as R from './routine.js';
import { aujourdhui } from './calc.js';
import { suivreMisesAJour } from './maj.js';
import { choisirJour, vueAccueil } from './ecrans/accueil.js';
import { fenetreActivite, fenetreDate } from './ecrans/activites.js';
import { fenetreBlessure, fenetrePointBlessure, fenetreReposPasse, fenetreReprise, vueBlessure } from './ecrans/blessures.js';
import { calToucherJour, vueCalendrier } from './ecrans/calendrier.js';
import * as M from './maladies.js';
import { fenetreCondition, fenetreDateEtape, fenetreEtape, fenetreMaladie, fenetrePointMaladie, fenetrePoussee } from './ecrans/maladies.js';
import * as RP from './reperes.js';
import { basculerArchive, fenetreMarque, fenetreNoteRepere, fenetreReperes } from './ecrans/reperes.js';
import { preparerEnsemble } from './ecrans/ensemble.js';
import { zone } from './zones.js';
import { fenetreDecrire, fenetreZone } from './ecrans/zones.js';
import { montrer } from './quotidien.js';
import { choisirSemaine, fenetreJournee, fenetreNuit, fenetreType } from './ecrans/quotidien.js';
import { fenetreNoter } from './ecrans/carnet.js';
import { corpsPendant, fenetreMesure, fenetrePointCorps, fenetrePoints, fenetreRepere, fenetreTaille } from './ecrans/corps.js';
import { ajouterAuModele, cxIdee, fenetreCategories, fenetreInfosIdee, fenetreNote, fenetreVersIdee, filtreIdees, nomIdee, nouvelleIdee, vueIdee, vueIdees } from './ecrans/exos.js';
import { fenetreConseils, ouvrirLiens } from './ecrans/liens.js';
import { fenetreListeMuscles } from './ecrans/muscles.js';
import { filtreNutrition, vueNutrition } from './ecrans/nutrition.js';
import { choixCouleurSplit, fenetreBascule, vueProgramme } from './ecrans/programmes.js';
import { fenetreAliment, fenetreChoixAliment, fenetreComplement, fenetreElement, fenetreIngredient, fenetreNomAssemblage, fenetrePerso, fenetreRiches, grammesPortion, majRiches, vueAssemblage, vueRoutine } from './ecrans/routine.js';
import { affluenceOuverte, choisirFrise, fenetreHoraires, fenetreHeureAffluence, fenetrePointAffluence, fenetreReglagesAffluence, fenetreSalle, salleDeLaPage, valeurCompteur, vueSalle } from './ecrans/salle.js';
import { fenetreRappel, suivreRappels } from './ecrans/rappels.js';
import * as RAP from './rappels.js';
import { exporterTout, revenirAvantImport, vueIllisible } from './ecrans/sauvegarde.js';
import { basculerVeille, actifs, active, basculerChrono, conseilsExo, fenetreAjout, fenetreDemarrage, fenetreDureeBloc, fenetreExo, fenetreFin, fenetreMenuSeance, fenetreSerie, gererVeille, majFinBloc, remettreChrono, reprendreSiPause, serieIncomplete, tic, trouver, vueRecap, vueSeance } from './ecrans/seance.js';
import { cxSplit, fenetreModeleExo, fenetreModeleRepos, vueSplit } from './ecrans/split.js';
import { fenetreCouloir } from './ecrans/stats.js';
import { commencerReleve, fenetreAvantMesure, fenetrePdfReleves, fenetreTension, mesurerBloc, texteReleveTension, vueReleve, vueTension } from './ecrans/tension.js';
import { activerGlisser } from './glisser.js';
import { demarrerHistorique } from './historique.js';
import { route } from './navigation.js';
import { proteger } from './stockage.js';
import { U, aaaammjj, aller, app, appliquerCouleur, confirmerDeux, couche, esc, fenetreNom, fermer, flottant, maintenantHM, majuscule, ouvrirFenetre, partagerFichier, partagerPdf, remplacer, retour, suivreZoneVisible, toast } from './ui.js';

// --- Actions ------------------------------------------------------------------------

app.addEventListener('pointerdown', activerGlisser);
couche.addEventListener('pointerdown', activerGlisser);

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const s = active();
  const d = el.dataset;
  switch (d.action) {
    case 'retour': return retour();
    case 'accueil': return aller('#/');
    case 'commencer-vide': S.commencerVide(); return vueAccueil();
    case 'reprendre': return aller('#/seance');
    case 'exporter': return exporterTout();
    case 'annuler-import': return revenirAvantImport(el);
    case 'reglages': return aller('#/reglages');
    case 'jour': return choisirJour(d.date);
    case 'type-jour': return fenetreType(d.date);
    case 'nuit': return fenetreNuit(d.date);
    case 'journee': return fenetreJournee(d.date);
    case 'maladies': return aller('#/maladies');
    case 'vaccins': return aller('#/vaccins');
    case 'conseils-recap': return fenetreConseils(S.seance(d.id).blocs.flatMap((b) => b.exos).find((e) => e.id === d.exo));
    case 'conseils-lecture': return fenetreConseils(S.programme(d.programme).splits.find((x) => x.id === d.split).blocs.flatMap((b) => b.exos).find((e) => e.id === d.exo));
    case 'groupe-sanguin': return aller('#/groupe-sanguin');
    case 'nouvelle-maladie': return fenetreMaladie(null);
    case 'maladie': return aller(`#/maladie/${d.id}`);
    case 'modifier-maladie': return fenetreMaladie(M.maladie(d.id));
    case 'point-maladie': return fenetrePointMaladie(M.maladie(d.id), null);
    case 'editer-point-maladie': { const m = M.maladie(d.id); return fenetrePointMaladie(m, m.points.find((x) => x.id === d.point)); }
    case 'etape-maladie': return fenetreEtape(M.maladie(d.id), d.etat);
    case 'date-etape': return fenetreDateEtape(M.maladie(d.id), +d.i);
    case 'pdf-maladie': { const m = M.maladie(d.id); return partagerPdf(`Suivi ${M.nomDe(m)}`, () => D.pdfMaladie(m)); }
    case 'supprimer-maladie':
      if (confirmerDeux(el)) { M.supprimerMaladie(d.id); toast('Suivi supprimé'); aller('#/maladies'); }
      return undefined;
    case 'long-cours': return aller('#/long-cours');
    case 'nouvelle-condition': return fenetreCondition(null);
    case 'condition': return aller(`#/condition/${d.id}`);
    case 'modifier-condition': return fenetreCondition(M.condition(d.id));
    case 'poussee': { const c = M.condition(d.id); return fenetrePoussee(c, c.poussees.find((x) => x.id === d.poussee)); }
    case 'supprimer-condition':
      if (confirmerDeux(el)) { M.supprimerCondition(d.id); toast('Fiche supprimée'); aller('#/long-cours'); }
      return undefined;
    case 'reperes': return aller('#/reperes');
    case 'marque': return aller(`#/repere/${d.id}`);
    case 'nouveau-repere': return fenetreMarque(null);
    case 'modifier-repere': return fenetreMarque(RP.repere(d.id));
    case 'note-repere': return fenetreNoteRepere(RP.noteRepere(d.id));
    case 'archiver-repere': return basculerArchive(d.id);
    case 'supprimer-repere':
      if (confirmerDeux(el)) { RP.supprimerRepere(d.id); toast('Repère supprimé'); aller('#/reperes'); }
      return undefined;
    case 'zone': return aller(`#/zone/${d.id}`);
    case 'modifier-zone': return fenetreZone(zone(d.id));
    case 'regrouper': return fenetreZone(null, d.id ? S.blessure(d.id) : null);
    case 'decrire': return fenetreDecrire(S.blessure(d.id));
    case 'ensemble': preparerEnsemble('jour'); return aller('#/ensemble');
    case 'mon-annee': preparerEnsemble('jour'); return aller('#/ensemble');
    case 'nuits': return aller('#/nuits');
    case 'journees': return aller('#/journees');
    case 'ce-que-je-note': return aller('#/reglages/note');
    case 'types-de-jour': return aller('#/reglages/semaine');
    case 'semaine-type': return choisirSemaine(el);
    case 'noter': return fenetreNoter(d.date);
    case 'carnet': return aller('#/carnet');
    case 'blessures': return aller('#/sante/blessures');
    case 'tensions': return aller('#/sante/tension');
    case 'export-structure': { const pr = S.programme(d.id); return partagerFichier(X.nomStructure(pr), X.texteStructure(pr)); }
    case 'export-donnees': { const pr = S.programme(d.id); return partagerFichier(X.nomDonnees(pr), X.texteDonnees(pr, S.seancesDe(pr.id), S.bilanProgramme(pr), S.activitesDe(pr), corpsPendant(pr))); }
    case 'couleur':
      S.get().reglages.couleur = d.couleur;
      S.enregistrer();
      appliquerCouleur();
      return vueAccueil();
    case 'recap': return aller(`#/recap/${d.id}`);
    case 'activite': return fenetreActivite(d.id ? S.activite(d.id) : null);
    case 'modifier-seance': {
      const se = S.seance(d.id);
      S.rouvrirSeance(se);
      return aller('#/edition');
    }
    case 'dater': { const se = S.seance(d.id); return fenetreDate(se, () => vueRecap(se)); }
    case 'programmes': return aller('#/programmes');
    case 'salle': { const sa = S.salleActive(); return aller(sa ? `#/salle/${sa.id}` : '#/salles'); }
    case 'mes-salles': return aller('#/salles');
    case 'itineraire': { const sa = salleDeLaPage(); return sa?.lien && window.open(sa.lien, '_blank', 'noopener'); }
    case 'voir-salle': return aller(`#/salle/${d.id}`);
    case 'nouvelle-salle': return fenetreSalle(null);
    case 'modifier-salle': { const sa = salleDeLaPage(); return sa && fenetreSalle(sa, () => vueSalle(S.salle(sa.id))); }
    case 'horaires-salle': { const sa = salleDeLaPage(); return sa && fenetreHoraires(sa); }
    case 'frise-repere': return choisirFrise(d.id);
    case 'activer-salle': S.activerSalle(d.id); toast('Salle active'); return vueSalle(S.salle(d.id));
    case 'clore-salle': S.cloreSalle(d.id); toast('Salle close : ses notes sont gardées'); return vueSalle(S.salle(d.id));
    case 'reglages-affluence': { const sa = salleDeLaPage(); return sa && fenetreReglagesAffluence(sa); }
    case 'gerer-muscles': return fenetreListeMuscles();
    case 'ouvrir-programme': return aller(`#/p/${d.id}`);
    case 'lire-split': return aller(`#/lecture/${d.programme}/${d.split}`);
    case 'configurer': return aller(`#/programme/${d.id}`);
    case 'stats': return aller(`#/stats/${d.id}`);
    case 'couloir': return fenetreCouloir(U.derniersCouloirs.find((c) => c.id === d.id));
    case 'calendrier': U.calMode = null; U.calMois = null; S.synchroniserPlan(S.programme(d.id)); return aller(`#/calendrier/${d.id}`);
    case 'cal-mode': {
      U.calMode = U.calMode === d.mode ? null : d.mode;
      return vueCalendrier(S.programme(location.hash.split('/')[2]));
    }
    case 'cal-mois': {
      const [a, m] = U.calMois.split('-').map(Number);
      const n = new Date(a, m - 1 + Number(d.pas), 1);
      U.calMois = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
      return vueCalendrier(S.programme(location.hash.split('/')[2]));
    }
    case 'cal-jour': return calToucherJour(S.programme(location.hash.split('/')[2]), d.date);
    case 'cal-appliquer': {
      const pr = S.programme(d.id);
      S.appliquerPlan(pr);
      U.calMode = null;
      toast('Dates appliquées aux splits');
      return aller(`#/p/${pr.id}`);
    }
    case 'mensurations': return aller('#/corps');
    case 'commencer-releve': return commencerReleve(d.quand);
    case 'mesurer-bloc': { const r = S.releveEnCours(); return r && mesurerBloc(r, r.blocs.find((b) => b.date === d.date && b.moment === d.moment)); }
    case 'prolonger-releve': { const r = S.releve(d.id); if (S.prolongerReleve(r)) toast('Relevé prolongé d\'un jour'); return vueTension(); }
    case 'terminer-releve': { const r = S.releve(d.id); S.terminerReleve(r); toast('Relevé terminé, incomplet'); return location.hash.startsWith('#/sante/releve/') ? vueReleve(r) : vueTension(); }
    case 'supprimer-releve': { if (!confirmerDeux(el)) return toast('Touche encore pour supprimer le relevé et ses mesures'); S.supprimerReleve(d.id); toast('Relevé supprimé'); return aller('#/sante/tension'); }
    case 'releve': return aller(`#/sante/releve/${d.id}`);
    case 'mesure-isolee': return fenetreAvantMesure('Mesure isolée : hors protocole, elle ne comptera pas dans les moyennes.', (contexte) => fenetreTension(null, null, { contexte, isolee: true }));
    case 'isolees-toutes': { U.isoleesToutes = !U.isoleesToutes; const y = window.scrollY; vueTension(); return window.scrollTo(0, y); }
    case 'pdf-releves': return fenetrePdfReleves();
    case 'pdf-releve': return partagerPdf('Relevé tension', () => D.pdfReleves([d.id], { isolees: false }));
    case 'texte-releve': return partagerFichier(`${aaaammjj()} - Relevé tension.txt`, texteReleveTension(S.releve(d.id)));
    case 'tension': return fenetreTension(S.sante().tension.find((m) => m.id === d.id));
    case 'pdf-blessure': { const bl = S.blessure(d.id); return partagerPdf(`Suivi ${bl.nom}`, () => D.pdfBlessure(bl)); }
    case 'pdf-mesures': return partagerPdf('Mensurations', () => D.pdfMensurations());
    case 'pdf-bilan': { const pr = S.programme(d.id); return partagerPdf(`Bilan ${pr.nom}`, () => D.pdfBilan(pr)); }
    case 'pdf-structure': { const pr = S.programme(d.id); return partagerPdf(`Programme ${pr.nom}`, () => D.pdfStructure(pr)); }
    case 'nouveau-suivi': return fenetreBlessure(null);
    case 'blessure': return aller(`#/blessure/${d.id}`);
    case 'point-blessure': return fenetrePointBlessure(S.blessure(d.id), null);
    case 'editer-point': { const b = S.blessure(d.id); return fenetrePointBlessure(b, b.points.find((x) => x.id === d.point)); }
    case 'modifier-blessure': return fenetreBlessure(S.blessure(d.id));
    case 'terminer-blessure': { const b = S.blessure(d.id); S.fermerBlessure(b, { date: aujourdhui(), heure: maintenantHM() }); toast('Suivi terminé : bonne nouvelle !'); return vueBlessure(b); }
    case 'rouvrir-blessure': return fenetreReprise(S.blessure(d.id));
    case 'repos-passe': return fenetreReposPasse(S.blessure(d.id));
    case 'bascule-points-blessure': { const r = S.get().reglages; r.pointsBlessure = r.pointsBlessure === false; S.enregistrer(); return vueBlessure(S.blessure(d.id)); }
    case 'supprimer-blessure':
      if (confirmerDeux(el)) { S.supprimerBlessure(d.id); toast('Suivi supprimé'); aller('#/sante/blessures'); }
      return;
    case 'nouvelle-mesure': return fenetreMesure(null);
    case 'mesure': return fenetreMesure(S.corps().mesures.find((m) => m.id === d.id));
    case 'points-corps': return fenetrePoints();
    case 'taille': return fenetreTaille();
    case 'repere': return fenetreRepere(d.r);
    case 'point-corps': return fenetrePointCorps(S.corps().points.find((x) => x.id === d.id));
    case 'programme': return aller(`#/programme/${d.id}`);
    case 'split': return aller(`#/split/${d.programme}/${d.split}`);
    case 'nouveau-programme':
      return fenetreNom('Nouveau programme', '', 'Il démarre en préparation : tu le construis pendant le programme en cours, puis tu le démarres le jour J.', (n) => {
        const np = S.creerProgramme(n); fermer(); aller(`#/programme/${np.id}`);
      });
    case 'renommer-programme': {
      const pr = S.programme(d.id);
      return fenetreNom('Programme', pr.nom, '', (n) => { pr.nom = n; S.enregistrer(); fermer(); vueProgramme(pr); });
    }
    case 'basculer': return fenetreBascule(S.programme(d.id));
    case 'rouvrir': S.rouvrir(S.programme(d.id)); return vueProgramme(S.programme(d.id));
    case 'supprimer-programme':
      if (S.seanceEnCours()?.programmeId === d.id) return toast("Termine d'abord la séance en cours");
      if (confirmerDeux(el)) { S.supprimerProgramme(d.id); toast('Programme supprimé'); aller('#/programmes'); }
      return;
    case 'nouveau-split': {
      const pr = S.programme(d.programme);
      return fenetreNom('Nouveau split', '', '', (n, fd) => {
        const sp = S.creerSplit(pr, n, fd.get('couleur')); fermer(); aller(`#/split/${pr.id}/${sp.id}`);
      }, choixCouleurSplit(S.couleurLibre(pr)));
    }
    case 'renommer-split': {
      const pr = S.programme(d.programme);
      const sp = pr.splits.find((x) => x.id === d.split);
      return fenetreNom('Split', sp.nom, '', (n, fd) => { sp.nom = n; sp.couleur = fd.get('couleur'); S.enregistrer(); fermer(); vueSplit(pr, sp); }, choixCouleurSplit(sp.couleur));
    }
    case 'supprimer-split': {
      const pr = S.programme(d.programme);
      if (confirmerDeux(el)) { S.supprimerSplit(pr, d.split); toast('Split supprimé'); aller(`#/programme/${pr.id}`); }
      return;
    }
    case 'modele-exo':
    case 'modele-repos':
    case 'modele-enchainer':
    case 'modele-ajouter': {
      const pr = S.programme(d.programme);
      const sp = pr.splits.find((x) => x.id === d.split);
      const bl = d.bloc ? sp.blocs.find((x) => x.id === d.bloc) : null;
      const cx = cxSplit(pr, sp);
      if (d.action === 'modele-exo') return fenetreModeleExo(cx, bl, bl.exos.find((x) => x.id === d.exo));
      if (d.action === 'modele-repos') return fenetreModeleRepos(cx, bl);
      if (d.action === 'modele-enchainer') return ajouterAuModele(cx, bl);
      return ajouterAuModele(cx, null);
    }
    case 'vers-idee': {
      const pr = S.programme(d.programme);
      const sp = pr.splits.find((x) => x.id === d.split);
      return fenetreVersIdee(sp.blocs.find((x) => x.id === d.bloc));
    }
    case 'idees': return aller('#/idees');
    case 'nutrition': return aller('#/nutrition');
    case 'rappels': return aller('#/rappels');
    case 'nouveau-rappel': return fenetreRappel(null);
    case 'rappel': return fenetreRappel(RAP.rappel(d.id));
    case 'nutriment-voisin': return remplacer(`#/nutriment/${d.id}`);
    case 'nutriment': return aller(`#/nutriment/${d.id}`);
    case 'filtre-nutrition': filtreNutrition.famille = d.f; return vueNutrition();
    case 'routine': return aller('#/nutrition/routine');
    case 'ajout-aliment': return fenetreChoixAliment((c) => fenetreElement(c));
    case 'nouvel-assemblage': return fenetreNomAssemblage(null);
    case 'nouveau-complement': return fenetreComplement(null);
    case 'nouvel-aliment-perso': return fenetrePerso(null);
    case 'element-routine': { const e = S.nutrition().routine.find((x) => x.id === d.id); return e && fenetreElement(null, e); }
    case 'comparer-routine': { U.comparerVersion = d.d || null; const y = window.scrollY; vueRoutine(); return window.scrollTo(0, y); }
    case 'assemblage': return aller(`#/nutrition/assemblage/${d.id}`);
    case 'complement': return fenetreComplement(S.nutrition().complements.find((x) => x.id === d.id));
    case 'essai': return R.chargerBase().then(() => fenetreElement({ type: d.type, ref: d.ref }));
    case 'source-routine': {
      // « Où le trouver » : on cherche l'aliment dans la table, tu choisis la bonne entrée ; la portion suit.
      const g = grammesPortion(d.portion);
      const q = d.q.replace(/\s*\(.*\)$/, '').trim();
      return fenetreChoixAliment((x) => fenetreElement({ ...x, g }), { titre: `Essayer : ${d.q}`, assemblages: false, q });
    }
    case 'aliment': return R.chargerBase().then(() => fenetreAliment(d.ref));
    case 'riches-tout': U.richesFiltre = d.v; return majRiches();
    case 'riches-par': U.richesPar = d.v; return majRiches();
    case 'riches-liste': return R.chargerBase().then(() => fenetreRiches(N.nutriment(d.id)));
    case 'ingredient': { const a = S.nutrition().assemblages.find((x) => x.id === d.id); return fenetreChoixAliment((c) => { a.ingredients.push({ ...c, g: 50 }); S.enregistrerAssemblage(a); fenetreIngredient(a, a.ingredients.length - 1); vueAssemblage(a.id); }, { titre: 'Ajouter un ingrédient', assemblages: false }); }
    case 'ingredient-modifier': { const a = S.nutrition().assemblages.find((x) => x.id === d.id); return fenetreIngredient(a, Number(d.i)); }
    case 'renommer-assemblage': return fenetreNomAssemblage(S.nutrition().assemblages.find((x) => x.id === d.id));
    case 'assemblage-routine': return fenetreElement({ type: 'assemblage', ref: d.id });
    case 'supprimer-assemblage': { if (!confirmerDeux(el)) return toast('Touche encore pour supprimer l\'assemblage'); S.supprimerAssemblage(d.id); toast('Assemblage supprimé'); return aller('#/nutrition/routine'); }
    case 'ouvrir-idee': return aller(`#/idee/${d.id}`);
    case 'nouvelle-idee': return nouvelleIdee();
    case 'nouvelle-note': return fenetreNote(null);
    case 'editer-note': return fenetreNote(S.noteExo(d.id));
    case 'categories-idees': return fenetreCategories();
    case 'filtre-idees': filtreIdees.cat = d.cat; return vueIdees();
    case 'infos-idee': return fenetreInfosIdee(S.idee(d.id));
    case 'renommer-idee': {
      const idee = S.idee(d.id);
      return fenetreNom('Nom de l\'exo', nomIdee(idee), 'Vide = les noms des exercices, reliés par « + ».', (n) => { idee.nom = n; S.enregistrer(); fermer(); vueIdee(idee); });
    }
    case 'idee-exo':
    case 'idee-repos':
    case 'idee-enchainer': {
      const idee = S.idee(d.id);
      const cx = cxIdee(idee);
      if (d.action === 'idee-exo') return fenetreModeleExo(cx, idee, idee.exos.find((x) => x.id === d.exo));
      if (d.action === 'idee-repos') return fenetreModeleRepos(cx, idee);
      return ajouterAuModele(cx, idee);
    }
    case 'supprimer-idee':
      if (confirmerDeux(el)) { S.supprimerIdee(d.id); toast('Exo supprimé'); aller('#/idees'); }
      return;
    case 'supprimer-seance':
      if (confirmerDeux(el)) { const pid = S.seance(d.id)?.programmeId; S.supprimerSeance(d.id); aller(pid ? `#/p/${pid}` : '#/'); toast('Séance supprimée'); }
      return;
    case 'ouvrir':
      if (s) {
        if (s.splitId === d.split) return aller('#/seance');
        return toast(s.debut ? "Termine d'abord la séance en cours" : `${s.nom} est déjà ouverte : ferme-la d'abord`);
      }
      S.ouvrir(S.programmeEnCours().id, d.split);
      return aller('#/seance');
    case 'lancer': S.lancer(s); return vueSeance();
    case 'pause-seance': (s.pauses ||= []).push({ de: Date.now(), a: null }); S.enregistrer(); toast('Séance en pause : le temps ne compte plus'); return vueSeance();
    case 'reprendre-seance': reprendreSiPause(s); S.enregistrer(); return vueSeance();
    case 'reprendre-serie': {
      const { e } = trouver(s, d.bloc, d.exo);
      delete e.series[+d.i].saute;
      majFinBloc(s, s.blocs.find((x) => x.id === d.bloc)); S.enregistrer();
      return vueSeance();
    }
    case 'terminer-exo': {
      const bl = s.blocs.find((x) => x.id === d.bloc);
      const fin = () => {
        reprendreSiPause(s);
        actifs(bl).forEach((e) => e.series.forEach((x) => { if (!x.fait) x.saute = true; }));
        s.dernierBloc = bl.id; bl.replie = true;
        majFinBloc(s, bl); S.enregistrer(); vueSeance();
      };
      if (!s.debut) return fenetreDemarrage(s, fin);
      return fin();
    }
    case 'pause-exo': case 'reprendre-pause': {
      // Pause du bloc pour cette séance : ni fait, ni manqué, ni durée. Rien de coché, sinon ce sont des séries passées.
      const bl = s.blocs.find((x) => x.id === d.bloc), l = actifs(bl);
      if (d.action === 'pause-exo') { if (l.some((e) => e.series.some((x) => x.fait))) return; l.forEach((e) => { e.pause = true; e.series.forEach((x) => { x.saute = true; }); }); }
      else l.forEach((e) => { delete e.pause; e.series.forEach((x) => { delete x.saute; }); });
      majFinBloc(s, bl); S.enregistrer(); vueSeance();
      return toast(d.action === 'pause-exo' ? 'En pause pour cette séance' : 'Repris');
    }
    case 'note-pause': {
      const l = actifs(s.blocs.find((x) => x.id === d.bloc)), n = l.find((e) => e.pauseNote)?.pauseNote || '';
      return ouvrirFenetre(`<form><h2>${esc(l.map((e) => e.nom).join(' + '))} <small>en pause</small></h2><label class="champ"><span>Note <small>gardée dans les stats</small></span><textarea name="note" rows="3" maxlength="200" placeholder="Essai d'un remplaçant, épaule sensible…">${esc(n)}</textarea></label><button class="btn btn-principal btn-large">Enregistrer</button></form>`,
        (fd) => { const t = String(fd.get('note') || '').trim(); l.forEach((e) => { if (t) e.pauseNote = majuscule(t); else delete e.pauseNote; }); S.enregistrer(); fermer(); vueSeance(); });
    }
    case 'reprendre-exo': {
      const bl = s.blocs.find((x) => x.id === d.bloc);
      actifs(bl).forEach((e) => { delete e.pause; e.series.forEach((x) => { delete x.saute; }); });
      majFinBloc(s, bl); S.enregistrer();
      return vueSeance();
    }
    case 'veille': {
      basculerVeille();
      return vueSeance();
    }
    case 'menu-seance': return fenetreMenuSeance(s);
    case 'plier': {
      const b = s.blocs.find((x) => x.id === d.bloc);
      b.replie = !b.replie;
      S.enregistrer();
      return vueSeance();
    }
    case 'cocher': {
      const { e } = trouver(s, d.bloc, d.exo);
      const v = e.series[+d.i];
      if (!v.fait && serieIncomplete(e, v)) return fenetreSerie(s, d.bloc, d.exo, +d.i);
      if (!v.fait && !s.debut) return fenetreDemarrage(s, () => { v.fait = true; v.faitA = Date.now(); s.dernierBloc = d.bloc; majFinBloc(s, s.blocs.find((x) => x.id === d.bloc)); S.enregistrer(); vueSeance(); });
      v.fait = !v.fait;
      if (v.fait) { v.faitA = Date.now(); s.dernierBloc = d.bloc; if (!s.debut) S.lancer(s); reprendreSiPause(s); } else delete v.faitA;
      majFinBloc(s, s.blocs.find((x) => x.id === d.bloc));
      S.enregistrer();
      return vueSeance();
    }
    case 'editer-serie': return fenetreSerie(s, d.bloc, d.exo, +d.i);
    case 'liens-exo': return ouvrirLiens(trouver(s, d.bloc, d.exo).e);
    case 'conseils-exo': return conseilsExo(s, d.bloc, d.exo);
    case 'duree-bloc': return fenetreDureeBloc(s, s.blocs.find((x) => x.id === d.bloc));
    case 'editer-exo': return fenetreExo(s, d.bloc, d.exo);
    case 'ajouter-serie': {
      const b = s.blocs.find((x) => x.id === d.bloc);
      actifs(b).forEach((e) => {
        const der = e.series[e.series.length - 1] || {};
        e.series.push({ prevu: null, kg: der.kg, reps: der.reps, sec: der.sec, min: der.min, lest: der.lest || 0, paliers: (der.paliers || []).map((x) => ({ ...x })), fait: false });
      });
      majFinBloc(s, b);
      S.enregistrer();
      return vueSeance();
    }
    case 'retirer-serie': {
      // Retire la dernière série non faite ; sinon la dernière tout court.
      const b = s.blocs.find((x) => x.id === d.bloc);
      let retire = false;
      actifs(b).forEach((e) => {
        if (!e.series.length) return;
        const i = e.series.map((x) => x.fait).lastIndexOf(false);
        e.series.splice(i >= 0 ? i : e.series.length - 1, 1);
        retire = true;
      });
      if (retire) { majFinBloc(s, b); S.enregistrer(); vueSeance(); toast('Série retirée'); }
      return;
    }
    case 'ajouter-exo': return fenetreAjout(s);
    case 'affluence': {
      const zone = el.closest('[data-encart-affluence]');
      S.noterAffluence(s, d.m, valeurCompteur(zone)); affluenceOuverte.delete(d.m);
      return vueSeance();
    }
    case 'affluence-ouvrir': affluenceOuverte.add(d.m); return vueSeance();
    case 'affluence-heure': return fenetreHeureAffluence(s, d.m);
    case 'reperes-seance': return fenetreReperes(s.id);
    case 'affluence-point': return fenetrePointAffluence(s, null);
    case 'affluence-point-modifier': return fenetrePointAffluence(s, d.id);
    case 'affluence-effacer': S.effacerAffluence(s, d.m); affluenceOuverte.delete(d.m); toast('Affluence effacée'); return vueSeance();
    case 'terminer': return fenetreFin(s);
    case 'annuler-edition': { const pid = s.programmeId, id = s.id; S.annulerEdition(s); toast('Modifications annulées'); void pid; return aller(`#/recap/${id}`); }
  }
});

// Réglages à bascule
app.addEventListener('change', (ev) => {
  const m = ev.target.closest('[data-montrer]');
  if (m) return montrer(m.dataset.montrer, m.checked);
  const c = ev.target.closest('[data-reglage]');
  if (!c) return;
  S.get().reglages[c.dataset.reglage] = c.checked;
  S.enregistrer();
  if (c.dataset.reglage === 'antiVeille' && c.checked && !('wakeLock' in navigator)) toast("Ce navigateur ne peut pas garder l'écran allumé");
});

flottant.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-action="chrono-reset"]')) return remettreChrono();
  if (ev.target.closest('[data-action="chrono"]')) basculerChrono();
});

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { gererVeille(); tic(); } });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !couche.hidden) fermer(); });
// Notes : sans « field-sizing » (anciens navigateurs), la zone grandit à la main jusqu'à ~6 lignes.
if (!(window.CSS && CSS.supports('field-sizing', 'content'))) {
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (!t.matches?.('textarea[name="note"]')) return;
    t.style.height = 'auto';
    t.style.height = `${Math.min(t.scrollHeight + 4, 170)}px`;
  });
}

// Écriture refusée (mémoire pleine) : le message reste tant que le problème dure.
const alerte = document.getElementById('alerte');
alerte.addEventListener('click', (ev) => { if (ev.target.closest('button')) exporterTout(); });
S.surEcriture((reussie) => { alerte.hidden = reussie; });
S.surAutreFenetre(() => route());

async function lancer() {
  appliquerCouleur();
  G.activerBulles();
  suivreZoneVisible();
  try { await S.demarrer(); S.migrer(); } catch (e) { console.error(e); return vueIllisible(app); }
  demarrerHistorique();
  route();
  setInterval(tic, 250);
  suivreRappels();
  proteger();
}
lancer();

if (location.protocol === 'https:') suivreMisesAJour();
