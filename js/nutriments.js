// Guide des nutriments : contenu de référence (lecture seule).
// Besoins : références nutritionnelles de l'Anses (2021) pour un homme adulte ;
// protéines, fibres et acides gras : repères de l'Anses (2016). RNP = référence nutritionnelle
// pour la population (couvre les besoins de presque tout le monde) ; AS = apport satisfaisant
// (repère quand les données manquent) ; LSS = limite supérieure de sécurité.
// Teneurs des aliments : ordres de grandeur arrondis (table Ciqual de l'Anses et USDA), par portion courante.
// Les valeurs varient selon les variétés, la cuisson et les marques : ce sont des repères, pas des mesures.

export const FAMILLES = [
  { id: 'lipo', nom: 'Vitamines liposolubles', court: 'Vitamine', couleur: '#c9a35e' },
  { id: 'hydro', nom: 'Vitamines hydrosolubles', court: 'Vitamine', couleur: '#6f8fd0' },
  { id: 'mineral', nom: 'Minéraux', court: 'Minéral', couleur: '#4fa8a0' },
  { id: 'oligo', nom: 'Oligo-éléments', court: 'Oligo-élément', couleur: '#9a88c8' },
  { id: 'autre', nom: 'Autres molécules', court: 'Molécule', couleur: '#d08a6a' },
];

/** Rôles : servent d'étiquettes et de filtres. */
export const ROLES = {
  os: 'Os et dents', muscles: 'Muscles', energie: 'Énergie', sang: 'Sang', nerfs: 'Nerfs et cerveau',
  immunite: 'Immunité', peau: 'Peau et vision', thyroide: 'Thyroïde', coeur: 'Cœur et tension',
  digestion: 'Digestion', antiox: 'Protection des cellules',
};

export const NUTRIMENTS = [
  // --- Vitamines liposolubles ---------------------------------------------------------
  {
    id: 'a', symbole: 'A', nom: 'Vitamine A', alias: 'rétinol, bêta-carotène', famille: 'lipo', roles: ['peau', 'immunite'],
    role: "Indispensable à la vision (surtout dans la pénombre), au renouvellement de la peau et des muqueuses, et au bon fonctionnement de l'immunité. Les végétaux apportent du bêta-carotène, que le corps transforme en vitamine A selon ses besoins.",
    besoin: { valeur: 750, unite: 'µg', type: 'RNP', note: 'en équivalents rétinol' }, limite: '3 000 µg/j de rétinol (compléments, abats) ; pas de limite pour le bêta-carotène des aliments',
    sources: [
      ['Carotte', '1 moyenne (80 g)', null, "≈ la totalité du besoin"],
      ['Patate douce cuite', '150 g', null, 'plus que le besoin'],
      ['Épinards cuits', '100 g', null, '≈ les deux tiers du besoin'],
      ['Courge butternut cuite', '150 g', null, '≈ la totalité du besoin'],
      ['Œuf', '1 (50 g)', 80],
      ['Beurre', '10 g', 70],
    ],
    attention: "Les légumes orange et vert foncé suffisent largement. Le bêta-carotène s'absorbe mieux avec un peu de matière grasse (filet d'huile) et quand le légume est cuit.",
  },
  {
    id: 'd', symbole: 'D', nom: 'Vitamine D', alias: 'cholécalciférol', famille: 'lipo', roles: ['os', 'muscles', 'immunite'],
    role: "Permet d'absorber le calcium et de le fixer sur les os ; participe à la fonction musculaire et à l'immunité. La peau la fabrique au soleil : l'alimentation n'en apporte qu'une petite part.",
    besoin: { valeur: 15, unite: 'µg', type: 'AS' }, limite: '100 µg/j',
    sources: [
      ['Œuf', '1 (50 g)', 1],
      ['Champignons exposés aux UV', '100 g', null, 'très variable'],
      ['Boisson végétale enrichie', '250 ml', 1.9],
      ['Beurre', '10 g', 0.1],
    ],
    attention: "Presque aucun aliment végétarien n'en apporte assez. En France, de novembre à mars, le soleil est trop bas pour que la peau en fabrique : c'est une des carences les plus fréquentes. Un complément se discute avec ton médecin (un dosage sanguin est simple).",
    sport: 'Un manque est associé à plus de fatigue musculaire et de blessures osseuses.',
  },
  {
    id: 'e', symbole: 'E', nom: 'Vitamine E', alias: 'tocophérols', famille: 'lipo', roles: ['antiox'],
    role: "Antioxydant qui protège les membranes des cellules (et les oméga-3) de l'oxydation.",
    besoin: { valeur: 10, unite: 'mg', type: 'AS' }, limite: '300 mg/j',
    sources: [
      ['Graines de tournesol', '20 g', 7],
      ['Amandes', '30 g', 7.5],
      ['Huile de tournesol', '1 c. à soupe (10 g)', 4.5],
      ['Noisettes', '30 g', 4.5],
      ['Huile de colza', '1 c. à soupe (10 g)', 2.5],
      ['Avocat', '½ (100 g)', 2],
    ],
    attention: "Une poignée d'oléagineux par jour et une huile végétale crue couvrent le besoin.",
  },
  {
    id: 'k', symbole: 'K', nom: 'Vitamine K', alias: 'phylloquinone (K1)', famille: 'lipo', roles: ['sang', 'os'],
    role: 'Nécessaire à la coagulation du sang et à la minéralisation des os.',
    besoin: { valeur: 79, unite: 'µg', type: 'AS' },
    sources: [
      ['Épinards cuits', '100 g', 400],
      ['Chou kale cuit', '100 g', 400],
      ['Brocoli cuit', '150 g', 150],
      ['Salade verte', '50 g', 50],
      ['Petits pois', '150 g', 35],
    ],
    attention: 'Une portion de légumes verts couvre plusieurs fois le besoin. À signaler au médecin en cas de traitement anticoagulant (antivitamine K).',
  },

  // --- Vitamines hydrosolubles ---------------------------------------------------------
  {
    id: 'b1', symbole: 'B1', nom: 'Vitamine B1', alias: 'thiamine', famille: 'hydro', roles: ['energie', 'nerfs'],
    role: 'Transforme les glucides en énergie ; indispensable au système nerveux.',
    besoin: { valeur: 1.1, unite: 'mg', type: 'RNP', note: '0,1 mg par MJ consommé, ≈ 1,1 mg pour 2 600 kcal' },
    sources: [
      ['Graines de tournesol', '30 g', 0.45],
      ['Pain complet', '100 g', 0.3],
      ['Lentilles cuites', '200 g', 0.35],
      ['Flocons d\'avoine', '50 g', 0.25],
      ['Petits pois', '150 g', 0.35],
    ],
    sport: 'Le besoin suit la dépense : plus tu manges de glucides et te dépenses, plus il augmente (il reste couvert par une alimentation variée et complète).',
  },
  {
    id: 'b2', symbole: 'B2', nom: 'Vitamine B2', alias: 'riboflavine', famille: 'hydro', roles: ['energie', 'peau'],
    role: "Participe à la production d'énergie dans les cellules et à l'entretien de la peau et des yeux.",
    besoin: { valeur: 1.6, unite: 'mg', type: 'RNP' },
    sources: [
      ['Amandes', '30 g', 0.33],
      ['Champignons de Paris', '100 g', 0.4],
      ['Œuf', '1 (50 g)', 0.23],
      ['Yaourt nature', '125 g', 0.23],
      ['Lait', '250 ml', 0.45],
    ],
    attention: 'Les produits laitiers sont une source majeure : si tu en manges peu, mise sur les amandes, les champignons, les œufs et les céréales complètes.',
  },
  {
    id: 'b3', symbole: 'B3', nom: 'Vitamine B3', alias: 'niacine, vitamine PP', famille: 'hydro', roles: ['energie', 'peau', 'nerfs'],
    role: "Indispensable à la production d'énergie, au système nerveux et à la peau. Le corps en fabrique aussi un peu à partir du tryptophane des protéines.",
    besoin: { valeur: 17, unite: 'mg', type: 'RNP', note: '1,6 mg EN par MJ, ≈ 17 mg pour 2 600 kcal' },
    sources: [
      ['Cacahuètes', '30 g', 3.6],
      ['Champignons de Paris', '100 g', 3.6],
      ['Pain complet', '100 g', 4],
      ['Lentilles cuites', '200 g', 2],
    ],
    attention: 'Les protéines (œufs, laitages, légumineuses) comptent aussi, grâce au tryptophane.',
  },
  {
    id: 'b5', symbole: 'B5', nom: 'Vitamine B5', alias: 'acide pantothénique', famille: 'hydro', roles: ['energie', 'peau'],
    role: 'Au cœur de la production d\'énergie et de la fabrication des graisses et de certaines hormones.',
    besoin: { valeur: 6, unite: 'mg', type: 'AS' },
    sources: [
      ['Champignons de Paris', '100 g', 1.5],
      ['Avocat', '½ (100 g)', 1.4],
      ['Lentilles cuites', '200 g', 1.3],
      ['Œuf', '1 (50 g)', 0.7],
      ['Graines de tournesol', '30 g', 2],
    ],
    attention: 'Présente un peu partout (« pantothénique » veut dire « de partout ») : les manques sont très rares.',
  },
  {
    id: 'b6', symbole: 'B6', nom: 'Vitamine B6', alias: 'pyridoxine', famille: 'hydro', roles: ['nerfs', 'immunite', 'muscles'],
    role: "Indispensable à l'utilisation des protéines, à la fabrication des globules rouges et des messagers du cerveau.",
    besoin: { valeur: 1.7, unite: 'mg', type: 'RNP' },
    sources: [
      ['Pistaches', '30 g', 0.5],
      ['Pomme de terre cuite', '200 g', 0.5],
      ['Banane', '1 (120 g)', 0.45],
      ['Graines de tournesol', '30 g', 0.4],
      ['Pois chiches cuits', '200 g', 0.3],
    ],
    attention: "Les compléments très dosés pris longtemps peuvent abîmer les nerfs : pas d'excès sans avis médical.",
    sport: 'Le besoin augmente avec la quantité de protéines consommée.',
  },
  {
    id: 'b8', symbole: 'B8', nom: 'Vitamine B8', alias: 'biotine, vitamine H', famille: 'hydro', roles: ['energie', 'peau'],
    role: 'Participe à la production d\'énergie et à l\'entretien de la peau, des cheveux et des ongles.',
    besoin: { valeur: 40, unite: 'µg', type: 'AS' },
    sources: [
      ['Cacahuètes', '30 g', 20],
      ['Œuf cuit', '1 (50 g)', 10],
      ['Amandes', '30 g', 4],
      ['Patate douce cuite', '150 g', 3],
    ],
    attention: "Le blanc d'œuf cru empêche son absorption : les œufs cuits n'ont pas ce problème. Les compléments de biotine faussent certaines prises de sang : signale-les avant une analyse.",
  },
  {
    id: 'b9', symbole: 'B9', nom: 'Vitamine B9', alias: 'folates, acide folique', famille: 'hydro', roles: ['sang', 'nerfs'],
    role: 'Indispensable à la fabrication des cellules (dont les globules rouges) et de l\'ADN.',
    besoin: { valeur: 330, unite: 'µg', type: 'RNP' }, limite: "1 000 µg/j d'acide folique (compléments, aliments enrichis)",
    sources: [
      ['Lentilles cuites', '200 g', 360],
      ['Pois chiches cuits', '200 g', 340],
      ['Épinards cuits', '100 g', 150],
      ['Asperges', '100 g', 150],
      ['Avocat', '½ (100 g)', 80],
    ],
    attention: "Point fort de l'alimentation végétarienne : légumineuses et légumes verts en regorgent. Fragile à la chaleur et à l'eau de cuisson : cuisson vapeur ou courte.",
  },
  {
    id: 'b12', symbole: 'B12', nom: 'Vitamine B12', alias: 'cobalamine', famille: 'hydro', roles: ['sang', 'nerfs', 'energie'],
    role: 'Indispensable aux globules rouges et au système nerveux. Le corps en stocke pour quelques années : un manque s\'installe lentement et sans bruit.',
    besoin: { valeur: 4, unite: 'µg', type: 'AS' },
    sources: [
      ['Lait', '250 ml', 1.1],
      ['Emmental', '30 g', 0.9],
      ['Œuf', '1 (50 g)', 0.5],
      ['Yaourt nature', '125 g', 0.45],
      ['Boisson végétale enrichie', '250 ml', 1],
    ],
    attention: "LE point de vigilance végétarien : la B12 n'existe pas dans les végétaux (algues et levures non enrichies n'en apportent pas sous une forme utile). Avec peu de laitages et d'œufs, le besoin est difficile à couvrir : parles-en à ton médecin, un complément est souvent conseillé.",
  },
  {
    id: 'c', symbole: 'C', nom: 'Vitamine C', alias: 'acide ascorbique', famille: 'hydro', roles: ['immunite', 'antiox', 'sang', 'peau'],
    role: 'Antioxydant, soutien de l\'immunité, fabrication du collagène (tendons, peau), et surtout : elle multiplie l\'absorption du fer végétal.',
    besoin: { valeur: 110, unite: 'mg', type: 'RNP' },
    sources: [
      ['Poivron rouge cru', '100 g', 150],
      ['Fraises', '150 g', 85],
      ['Brocoli cuit', '150 g', 80],
      ['Orange', '1 (150 g)', 70],
      ['Kiwi', '1 (75 g)', 60],
    ],
    attention: 'Associe une source de vitamine C (crudité, agrume, poivron) à tes repas riches en fer végétal. Elle se perd à la chaleur et à l\'air : fruits et légumes crus ou cuits peu de temps.',
    sport: 'Participe à la fabrication du collagène des tendons et ligaments.',
  },

  // --- Minéraux --------------------------------------------------------------------------
  {
    id: 'ca', symbole: 'Ca', numero: 20, nom: 'Calcium', famille: 'mineral', roles: ['os', 'muscles', 'nerfs'],
    role: 'Constitue l\'essentiel des os et des dents ; indispensable à la contraction musculaire et à la transmission nerveuse.',
    besoin: { valeur: 950, unite: 'mg', type: 'RNP', note: '1 000 mg avant 25 ans' }, limite: '2 500 mg/j',
    sources: [
      ['Eau minérale calcique', '1 l', 450, 'selon la marque (lis l\'étiquette)'],
      ['Tofu au sulfate de calcium', '100 g', 350, 'selon le coagulant'],
      ['Emmental', '30 g', 300],
      ['Boisson végétale enrichie', '250 ml', 300],
      ['Yaourt nature', '125 g', 170],
      ['Chou kale cuit', '100 g', 150],
      ['Amandes', '30 g', 75],
    ],
    attention: 'Avec peu de laitages, le calcium demande de l\'attention : eau minérale riche en calcium, tofu, boissons végétales enrichies, choux, amandes. Les épinards en contiennent mais il est très mal absorbé.',
  },
  {
    id: 'mg', symbole: 'Mg', numero: 12, nom: 'Magnésium', famille: 'mineral', roles: ['muscles', 'energie', 'nerfs', 'os'],
    role: 'Intervient dans des centaines de réactions : production d\'énergie, contraction et relâchement des muscles, système nerveux, os.',
    besoin: { valeur: 380, unite: 'mg', type: 'AS' }, limite: '250 mg/j en complément (au-delà, troubles digestifs)',
    sources: [
      ['Graines de courge', '30 g', 165],
      ['Eau minérale magnésienne', '1 l', 110, 'selon la marque'],
      ['Haricots blancs cuits', '200 g', 100],
      ['Amandes', '30 g', 80],
      ['Lentilles cuites', '200 g', 70],
      ['Flocons d\'avoine', '50 g', 70],
      ['Chocolat noir 70 %', '20 g', 45],
    ],
    attention: 'Les végétariens en mangent souvent plus que la moyenne : céréales complètes, légumineuses et oléagineux en sont riches.',
    sport: 'Pertes accrues par la transpiration ; un manque favorise fatigue et crampes.',
  },
  {
    id: 'k-min', symbole: 'K', numero: 19, nom: 'Potassium', famille: 'mineral', roles: ['coeur', 'muscles'],
    role: 'Règle l\'équilibre de l\'eau dans les cellules, la contraction des muscles (dont le cœur) et la tension artérielle : il compense en partie les effets du sel.',
    besoin: { valeur: 3500, unite: 'mg', type: 'AS' },
    sources: [
      ['Haricots blancs cuits', '200 g', 1000],
      ['Pomme de terre cuite avec la peau', '200 g', 850],
      ['Avocat', '½ (100 g)', 480],
      ['Épinards cuits', '100 g', 470],
      ['Banane', '1 (120 g)', 430],
      ['Abricots secs', '30 g', 350],
    ],
    attention: 'Une alimentation riche en fruits, légumes et légumineuses le couvre bien. Les compléments de potassium ne se prennent que sur avis médical (risque pour le cœur, surtout en cas de souci rénal).',
    sport: 'Perdu dans la sueur ; utile à la récupération.',
  },
  {
    id: 'p', symbole: 'P', numero: 15, nom: 'Phosphore', famille: 'mineral', roles: ['os', 'energie'],
    role: 'Avec le calcium, il forme les os ; il est aussi au cœur du stockage de l\'énergie (ATP) dans les cellules.',
    besoin: { valeur: 550, unite: 'mg', type: 'AS' },
    sources: [
      ['Graines de courge', '30 g', 350],
      ['Lentilles cuites', '200 g', 360],
      ['Emmental', '30 g', 190],
      ['Flocons d\'avoine', '50 g', 200],
      ['Œuf', '1 (50 g)', 100],
    ],
    attention: 'Présent dans presque tous les aliments : les manques sont exceptionnels.',
  },

  // --- Oligo-éléments -----------------------------------------------------------------
  {
    id: 'fe', symbole: 'Fe', numero: 26, nom: 'Fer', famille: 'oligo', roles: ['sang', 'energie', 'muscles'],
    role: 'Transporte l\'oxygène dans le sang (hémoglobine) et les muscles (myoglobine) ; un manque se traduit par de la fatigue et un essoufflement.',
    besoin: { valeur: 11, unite: 'mg', type: 'RNP' },
    sources: [
      ['Lentilles cuites', '200 g', 6],
      ['Pois chiches cuits', '200 g', 5],
      ['Tofu', '100 g', 3.5, 'variable'],
      ['Épinards cuits', '100 g', 3.5],
      ['Graines de courge', '30 g', 2.5],
      ['Chocolat noir 70 %', '20 g', 2.4],
      ['Œuf', '1 (50 g)', 0.9],
    ],
    attention: "Le fer végétal s'absorbe moins bien que celui de la viande : associe-le à de la vitamine C au même repas (poivron, agrumes, kiwi, crudités) et garde le thé et le café à distance (1 h avant ou après). Les laitages pris au même repas le freinent aussi. Trempage, germination et levain améliorent l'absorption.",
    sport: 'Les sportifs d\'endurance en perdent davantage ; une fatigue inhabituelle mérite un dosage de la ferritine chez le médecin.',
    voir: ['c', 'zn'],
  },
  {
    id: 'zn', symbole: 'Zn', numero: 30, nom: 'Zinc', famille: 'oligo', roles: ['immunite', 'peau', 'muscles'],
    role: 'Indispensable à l\'immunité, à la cicatrisation, à la croissance des tissus (dont les muscles) et à la fertilité.',
    besoin: { valeur: 14, unite: 'mg', type: 'RNP', note: 'pour une alimentation riche en phytates (céréales complètes, légumineuses) ; 9,4 mg si elle en est pauvre' }, limite: '25 mg/j',
    sources: [
      ['Pois chiches cuits', '200 g', 3],
      ['Lentilles cuites', '200 g', 2.5],
      ['Graines de courge', '30 g', 2.3],
      ['Flocons d\'avoine', '50 g', 1.8],
      ['Noix de cajou', '30 g', 1.7],
      ['Emmental', '30 g', 1.3],
    ],
    attention: "Les phytates des céréales complètes et des légumineuses freinent son absorption : c'est pourquoi le besoin retenu est plus élevé pour une alimentation végétarienne. Trempage, germination, pain au levain et fermentation (tempeh) aident beaucoup.",
    voir: ['fe'],
  },
  {
    id: 'i', symbole: 'I', numero: 53, nom: 'Iode', famille: 'oligo', roles: ['thyroide', 'energie'],
    role: 'Indispensable à la fabrication des hormones thyroïdiennes, qui règlent le métabolisme et la dépense d\'énergie.',
    besoin: { valeur: 150, unite: 'µg', type: 'AS' }, limite: '600 µg/j',
    sources: [
      ['Sel iodé', '1 g (une pincée)', 12],
      ['Yaourt nature', '125 g', 20],
      ['Œuf', '1 (50 g)', 25],
      ['Lait', '250 ml', 40],
      ['Algues (kombu, wakamé…)', 'quelques grammes', null, 'très variable, parfois excessif'],
    ],
    attention: "Sans poisson et avec peu de laitages, l'iode devient un point de vigilance : utilise du sel iodé (sans saler davantage). Les algues peuvent en contenir des doses très élevées : avec modération.",
  },
  {
    id: 'se', symbole: 'Se', numero: 34, nom: 'Sélénium', famille: 'oligo', roles: ['antiox', 'thyroide', 'immunite'],
    role: 'Antioxydant, nécessaire à la thyroïde et à l\'immunité.',
    besoin: { valeur: 70, unite: 'µg', type: 'AS' }, limite: '255 µg/j',
    sources: [
      ['Noix du Brésil', '1 noix (5 g)', 50, 'très variable selon l\'origine'],
      ['Graines de tournesol', '30 g', 15],
      ['Œuf', '1 (50 g)', 15],
      ['Champignons de Paris', '100 g', 10],
      ['Pain complet', '100 g', 10],
    ],
    attention: 'Une à deux noix du Brésil suffisent largement, pas plus : au-delà, on approche de la limite.',
  },
  {
    id: 'cu', symbole: 'Cu', numero: 29, nom: 'Cuivre', famille: 'oligo', roles: ['sang', 'os', 'nerfs'],
    role: 'Aide à utiliser le fer, à former le tissu conjonctif (cartilages, tendons) et les os.',
    besoin: { valeur: 1.9, unite: 'mg', type: 'AS' }, limite: '5 mg/j',
    sources: [
      ['Noix de cajou', '30 g', 0.65],
      ['Graines de tournesol', '30 g', 0.55],
      ['Lentilles cuites', '200 g', 0.5],
      ['Chocolat noir 70 %', '20 g', 0.35],
    ],
    attention: 'Les végétariens en consomment en général assez (oléagineux, légumineuses, céréales complètes). Le zinc en complément à forte dose peut en provoquer un manque.',
  },

  // --- Autres molécules -----------------------------------------------------------------
  {
    id: 'proteines', symbole: 'Pro', nom: 'Protéines', alias: 'acides aminés, leucine', famille: 'autre', roles: ['muscles', 'immunite'],
    role: 'Matériau de construction des muscles, des tendons, des enzymes et des anticorps. Elles sont faites de 20 acides aminés, dont 9 « essentiels » que l\'alimentation doit apporter.',
    besoin: { valeur: null, unite: 'g', type: 'RNP', texte: '0,83 g par kg de poids et par jour', note: 'pour un adulte peu actif ; en musculation, les repères sportifs vont souvent de 1,2 à 1,7 g/kg (ce n\'est pas une référence de l\'Anses)' },
    sources: [
      ['Seitan', '100 g', 25],
      ['Tempeh', '100 g', 19],
      ['Lentilles cuites', '200 g', 18],
      ['Pois chiches cuits', '200 g', 17],
      ['Skyr ou fromage blanc', '150 g', 15],
      ['Tofu ferme', '100 g', 13],
      ['Œufs', '2 (100 g)', 12.5],
      ['Graines de courge', '30 g', 9],
    ],
    attention: "Céréales (pauvres en lysine) et légumineuses (pauvres en méthionine) se complètent : pas besoin de les associer dans la même assiette, la journée suffit. Le soja, les œufs et les laitages sont « complets » à eux seuls.",
    sport: "Répartir les protéines sur 3 à 4 repas aide la construction musculaire. La leucine déclenche la synthèse musculaire ; les sources végétales en contiennent un peu moins par gramme de protéines, ce que compense une portion un peu plus grande.",
  },
  {
    id: 'omega3', symbole: 'ω3', nom: 'Oméga-3', alias: 'ALA, EPA, DHA', famille: 'autre', roles: ['coeur', 'nerfs'],
    role: "Acides gras essentiels pour le cœur, le cerveau et la vision. L'ALA vient des végétaux ; l'EPA et le DHA, plus actifs, viennent surtout des poissons, et le corps n'en fabrique que peu à partir de l'ALA.",
    besoin: { valeur: 2.6, unite: 'g', type: 'repère', texte: 'ALA : 1 % de l\'énergie (≈ 2,6 g pour 2 600 kcal)', note: 'et 500 mg d\'EPA + DHA, dont 250 mg de DHA (référence pour l\'ensemble des apports)' },
    sources: [
      ['Graines de lin moulues', '1 c. à soupe (10 g)', 2.3],
      ['Noix', '30 g', 2.7],
      ['Graines de chia', '10 g', 1.8],
      ['Huile de colza', '1 c. à soupe (10 g)', 0.9],
      ['Huile de lin', '1 c. à café (5 g)', 2.7],
    ],
    attention: "L'ALA se trouve facilement (noix, lin moulu, colza). L'EPA et le DHA sont en revanche quasi absents d'une alimentation végétarienne : œufs de poules nourries au lin, ou huile de microalgues (seule source végétale directe de DHA), à discuter avec ton médecin. Le lin doit être moulu pour être assimilé ; ces huiles s'utilisent crues.",
  },
  {
    id: 'fibres', symbole: 'Fib', nom: 'Fibres', famille: 'autre', roles: ['digestion', 'coeur'],
    role: 'Nourrissent les bactéries de l\'intestin, régulent le transit, ralentissent l\'absorption des sucres et aident à faire baisser le cholestérol.',
    besoin: { valeur: 30, unite: 'g', type: 'AS' },
    sources: [
      ['Lentilles cuites', '200 g', 16],
      ['Haricots rouges cuits', '200 g', 13],
      ['Framboises', '125 g', 8],
      ['Pain complet', '100 g', 7],
      ['Flocons d\'avoine', '50 g', 5],
      ['Amandes', '30 g', 4],
    ],
    attention: 'Les végétariens atteignent souvent le repère sans effort. Si tu augmentes fort, fais-le progressivement et bois davantage.',
    sport: 'Juste avant une séance, un repas très riche en fibres peut peser : garde-les plutôt loin de l\'entraînement.',
  },
  {
    id: 'choline', symbole: 'Ch', nom: 'Choline', famille: 'autre', roles: ['nerfs', 'muscles'],
    role: 'Sert à fabriquer les membranes des cellules et un messager nerveux essentiel à la commande des muscles (acétylcholine) ; aide aussi le foie à gérer les graisses.',
    besoin: { valeur: 400, unite: 'mg', type: 'AS' },
    sources: [
      ['Œuf', '1 (50 g)', 145],
      ['Pois chiches cuits', '200 g', 85],
      ['Edamame', '150 g', 85],
      ['Brocoli cuit', '150 g', 60],
      ['Quinoa cuit', '150 g', 35],
    ],
    attention: "L'œuf (le jaune) en est de loin la meilleure source : sans œufs, mise sur le soja, les légumineuses et les crucifères.",
  },
  {
    id: 'creatine', symbole: 'Cr', nom: 'Créatine', famille: 'autre', roles: ['muscles', 'energie'],
    role: "Réserve d'énergie immédiate du muscle (phosphocréatine), utilisée pour les efforts brefs et intenses. Le corps en fabrique environ 1 g par jour à partir de trois acides aminés ; elle n'est pas « essentielle ».",
    besoin: { valeur: null, unite: 'g', type: null, texte: 'Pas de besoin défini', note: "les compléments étudiés en musculation se prennent souvent à 3 à 5 g par jour" },
    sources: [
      ['Aliments végétariens', '—', null, 'quasi aucune'],
      ['Viande et poisson (pour comparaison)', '100 g', null, '≈ 0,5 g'],
    ],
    attention: "Sans viande ni poisson, les réserves musculaires sont plus basses : c'est justement chez les végétariens que l'effet d'un complément est le plus net. C'est le complément sportif le plus étudié ; il fait prendre un peu d'eau dans les muscles. À éviter sans avis médical en cas de souci rénal.",
    sport: "Selon l'autorité européenne de sécurité des aliments (EFSA), 3 g par jour améliorent la performance lors d'efforts brefs, intenses et répétés.",
  },
  {
    id: 'cafeine', symbole: 'Caf', nom: 'Caféine', famille: 'autre', roles: ['nerfs', 'coeur'],
    role: "Stimulant qui retarde la sensation de fatigue et améliore la vigilance. Ce n'est pas un nutriment, mais elle compte pour l'entraînement… et pour ta tension.",
    besoin: { valeur: 400, unite: 'mg', type: 'max', texte: "Jusqu'à 400 mg par jour sans risque pour un adulte en bonne santé", note: "et 200 mg maximum en une prise (repères de l'EFSA)" },
    sources: [
      ['Café filtre', '1 tasse (200 ml)', 90],
      ['Expresso', '1 tasse (60 ml)', 80],
      ['Boisson énergisante', '1 canette (250 ml)', 80],
      ['Thé noir', '1 tasse (200 ml)', 45],
      ['Cola', '1 canette (330 ml)', 35],
      ['Chocolat noir 70 %', '20 g', 10],
    ],
    attention: "Elle fait monter la tension pendant quelques heures : évite d'en prendre dans les 30 minutes avant une mesure, et note-le dans le contexte si c'est le cas. Elle gêne le sommeil jusqu'à 6 heures après.",
    sport: "Prise environ une heure avant l'effort, elle améliore l'endurance et la puissance chez beaucoup de sportifs ; l'habitude en atténue l'effet.",
    voir: ['fe'],
  },
];

export const nutriment = (id) => NUTRIMENTS.find((n) => n.id === id);
export const famille = (id) => FAMILLES.find((f) => f.id === id);

/** Index inverse : aliment → nutriments qu'il apporte (pour chercher « lentilles »). */
export function parAliment() {
  const m = new Map();
  for (const n of NUTRIMENTS) for (const [aliment, portion, apport, precision] of n.sources) {
    if (!m.has(aliment)) m.set(aliment, []);
    m.get(aliment).push({ n, portion, apport, precision });
  }
  return m;
}
