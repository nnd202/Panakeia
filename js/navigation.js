// Quelle adresse ouvre quel écran.
import * as S from './store.js';
import * as N from './nutriments.js';
import { vueAccueil } from './ecrans/accueil.js';
import { vueBlessure, vueBlessures } from './ecrans/blessures.js';
import { vueCalendrier } from './ecrans/calendrier.js';
import { vueCarnet } from './ecrans/carnet.js';
import { vueCorps } from './ecrans/corps.js';
import * as R from './reperes.js';
import { vueRepere, vueReperes } from './ecrans/reperes.js';
import { vueEnsemble } from './ecrans/ensemble.js';
import { zone } from './zones.js';
import { vueZone } from './ecrans/zones.js';
import * as M from './maladies.js';
import { vueCondition, vueLongCours, vueMaladie, vueMaladies } from './ecrans/maladies.js';
import { vueIdee, vueIdees } from './ecrans/exos.js';
import { vueNutriment, vueNutrition } from './ecrans/nutrition.js';
import { vuePrincipale } from './ecrans/programme.js';
import { vueProgramme, vueProgrammes } from './ecrans/programmes.js';
import { vueAssemblage, vueRoutine } from './ecrans/routine.js';
import { vueCeQueJeNote, vueJournees, vueNuits, vueSemaineType } from './ecrans/quotidien.js';
import { vueReglages } from './ecrans/reglages.js';
import { verifierRappels, vueRappels } from './ecrans/rappels.js';
import { vueGroupe, vueVaccins } from './ecrans/vaccins.js';
import { vueSalle, vueSalles } from './ecrans/salle.js';
import { vueRecap, vueSeance } from './ecrans/seance.js';
import { vueSplit, vueSplitLecture } from './ecrans/split.js';
import { vueStats } from './ecrans/stats.js';
import { vueReleve, vueTension } from './ecrans/tension.js';
import { liens } from './historique.js';
import { fermer } from './ui.js';

// [adresse, ce qu'elle désigne (null si ça n'existe plus), écran, écran parent]
const ECRANS = [
  [/^#\/seance$/, () => S.seanceEnCours(), () => vueSeance(), () => `#/p/${S.seanceEnCours()?.programmeId}`],
  [/^#\/edition$/, () => S.seanceEdition(), () => vueSeance(), () => `#/recap/${S.seanceEdition()?.id}`],
  [/^#\/recap\/([^/]+)$/, (id) => S.seance(id), vueRecap, (id) => `#/p/${S.seance(id)?.programmeId}`],
  [/^#\/p\/([^/]+)$/, (id) => S.programme(id), vuePrincipale, () => '#/'],
  [/^#\/calendrier\/([^/]+)$/, (id) => S.programme(id), vueCalendrier, (id) => `#/p/${id}`],
  [/^#\/stats\/([^/]+)$/, (id) => S.programme(id), vueStats, (id) => `#/p/${id}`],
  [/^#\/programmes$/, () => true, () => vueProgrammes(), () => '#/'],
  [/^#\/programme\/([^/]+)$/, (id) => S.programme(id), vueProgramme, () => '#/programmes'],
  [/^#\/split\/([^/]+)\/([^/]+)$/, (id, sp) => S.programme(id)?.splits.find((x) => x.id === sp), (sp, id) => vueSplit(S.programme(id), sp), (id) => `#/programme/${id}`],
  [/^#\/lecture\/([^/]+)\/([^/]+)$/, (id, sp) => S.programme(id)?.splits.find((x) => x.id === sp), (sp, id) => vueSplitLecture(S.programme(id), sp), (id) => `#/p/${id}`],
  [/^#\/carnet$/, () => true, () => vueCarnet(), () => '#/'],
  [/^#\/reglages$/, () => true, () => vueReglages(), () => '#/'],
  [/^#\/reglages\/note$/, () => true, () => vueCeQueJeNote(), () => '#/reglages'],
  [/^#\/reglages\/semaine$/, () => true, () => vueSemaineType(), () => '#/reglages'],
  [/^#\/vaccins$/, () => true, () => vueVaccins(), () => '#/carnet'],
  [/^#\/groupe-sanguin$/, () => true, () => vueGroupe(), () => '#/carnet'],
  [/^#\/maladies$/, () => true, () => vueMaladies(), () => '#/carnet'],
  [/^#\/maladie\/([^/]+)$/, (id) => M.maladie(id), vueMaladie, () => '#/maladies'],
  [/^#\/long-cours$/, () => true, () => vueLongCours(), () => '#/carnet'],
  [/^#\/condition\/([^/]+)$/, (id) => M.condition(id), vueCondition, () => '#/long-cours'],
  [/^#\/reperes$/, () => true, () => vueReperes(), () => (S.salleActive() ? `#/salle/${S.salleActive().id}` : '#/salles')],
  [/^#\/repere\/([^/]+)$/, (id) => R.repere(id), vueRepere, () => '#/reperes'],
  [/^#\/zone\/([^/]+)$/, (id) => zone(id), vueZone, () => '#/sante/blessures'],
  [/^#\/ensemble$/, () => true, () => vueEnsemble(), () => '#/carnet'],
  [/^#\/nuits$/, () => true, () => vueNuits(), () => '#/carnet'],
  [/^#\/journees$/, () => true, () => vueJournees(), () => '#/carnet'],
  [/^#\/corps$/, () => true, () => vueCorps(), () => '#/carnet'],
  [/^#\/sante\/tension$/, () => true, () => vueTension(), () => '#/carnet'],
  [/^#\/sante\/releve\/([^/]+)$/, (id) => S.releve(id), vueReleve, () => '#/sante/tension'],
  [/^#\/sante\/blessures$/, () => true, () => vueBlessures(), () => '#/carnet'],
  [/^#\/blessure\/([^/]+)$/, (id) => S.blessure(id), vueBlessure, () => '#/sante/blessures'],
  [/^#\/rappels$/, () => true, () => vueRappels(), () => '#/'],
  [/^#\/salles$/, () => true, () => vueSalles(), () => '#/'],
  [/^#\/salle\/([^/]+)$/, (id) => S.salle(id), vueSalle, () => '#/'],
  [/^#\/idees$/, () => true, () => vueIdees(), () => '#/programmes'],
  [/^#\/idee\/([^/]+)$/, (id) => S.idee(id), vueIdee, () => '#/idees'],
  [/^#\/nutrition$/, () => true, () => vueNutrition(), () => '#/'],
  [/^#\/nutriment\/([^/]+)$/, (id) => N.nutriment(id), vueNutriment, () => '#/nutrition'],
  [/^#\/nutrition\/routine$/, () => true, () => vueRoutine(), () => '#/nutrition'],
  [/^#\/nutrition\/assemblage\/([^/]+)$/, (id) => S.nutrition().assemblages.find((x) => x.id === id), (a) => vueAssemblage(a.id), () => '#/nutrition/routine'],
];

function trouver(h) {
  for (const [motif, objet, vue, parent] of ECRANS) {
    const m = h.match(motif);
    if (m) return { objet: objet(...m.slice(1)), vue, ids: m.slice(1), parent };
  }
  return null;
}

export function route() {
  fermer();
  setTimeout(verifierRappels, 600); // une fois l'écran dessiné
  const e = trouver(location.hash || '#/');
  if (e?.objet) return e.vue(e.objet, ...e.ids);
  return vueAccueil();
}

liens.afficher = route;
liens.existe = (h) => h === '#/' || !!trouver(h)?.objet;
liens.parent = (h) => {
  if (h === '#/') return null;
  const e = trouver(h);
  const p = e ? e.parent(...e.ids) : '#/';
  return p !== h && liens.existe(p) ? p : '#/';
};
