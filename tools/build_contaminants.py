#!/usr/bin/env python3
"""Construit data/contaminants.json : teneurs moyennes en métaux par famille d'aliments,
et le rattachement de chaque aliment Ciqual à une famille.

Sources (fichiers bruts hors dépôt) :
  - EAT3, Anses (janvier 2026), tome 1 : cadmium, plomb, aluminium, méthylmercure —
    moyennes par groupe d'aliments « tels que consommés » (borne haute, UB), tableaux 12, 18, 25 et 30.
    Les valeurs sont recopiées ci-dessous (le rapport est un PDF).
  - EAT2, Anses (2011), données brutes (annexe 2, Excel) : arsenic total, moyenne par groupe INCA 2
    (ND = 0, NQ = moitié de la limite de quantification). Arsenic inorganique : 70 % de l'arsenic total
    (hypothèse EFSA 2009) ; pour les produits de la mer, surtout organique et peu toxique, 1 à 2 %.
  - Règlement (UE) 2023/915 : teneurs maximales (graines, riz, chocolat) → scénario haut.

Usage : build_contaminants.py CIQUAL.xlsx EAT2.xlsx SORTIE.json
"""
import json, re, sys, unicodedata, warnings
from collections import defaultdict

import openpyxl

warnings.filterwarnings('ignore')
CIQ, EAT2, SORTIE = sys.argv[1:4]

# --- Arsenic total EAT2 par groupe INCA 2 (µg/kg) ----------------------------------------
wb = openpyxl.load_workbook(EAT2, read_only=True)
ws = wb['Contaminants inorg et minéraux']
rows = ws.iter_rows(values_only=True)
h = next(rows)
ia = h.index('As')
grp_as = defaultdict(list)
item_as = defaultdict(list)
for r in rows:
    v = r[ia]
    if isinstance(v, (int, float)):
        x = v * 1000
    elif v == 'ND':
        x = 0
    elif v == 'NQ':
        x = 5  # LQ 10 µg/kg → moitié
    else:
        continue
    grp_as[r[0]].append(x)
    item_as[r[1]].append(x)
moy = lambda l: round(sum(l) / len(l), 1)
AS = {g: moy(l) for g, l in grp_as.items()}
AS_RIZ = moy(item_as['riz'])
print('As riz (cuit) :', AS_RIZ, 'µg/kg')

# --- Familles : EAT3 (µg/kg ; aluminium converti de mg/kg) + arsenic inorganique (EAT2) ----------
# cd, pb, al (µg/kg), mehg, ias
def F(nom, cd, pb, al_mg, ias, mehg=0):
    return {'nom': nom, 'cd': cd, 'pb': pb, 'al': round(al_mg * 1000), 'mehg': mehg, 'ias': ias}

FAM = {
    'pain': F('Pain et biscottes', 20, 7.7, 4.1, AS['Pain et panification sèche']),
    'pain-complet': F('Pain complet ou aux céréales', 22, 6.8, 4.0, AS['Pain et panification sèche']),
    'farine': F('Farines (estimé d\'après le pain)', 33, 12, 6.8, AS['Pain et panification sèche'] / 0.6),
    'cereales-pdj': F('Céréales du petit-déjeuner', 28, 8.1, 6.1, AS['Céréales pour petit déjeuner']),
    'pates': F('Pâtes, semoule, céréales raffinées', 9.4, 3.2, 1.2, AS['Pâtes']),
    'pates-completes': F('Pâtes et céréales complètes', 12, 4.9, 1.9, AS['Pâtes']),
    'riz': F('Riz blanc', 9.4, 3.2, 1.2, AS_RIZ),
    'riz-complet': F('Riz complet ou semi-complet', 12, 4.9, 1.9, AS_RIZ),
    'biscuits': F('Viennoiseries, gâteaux, biscuits sucrés', 14, 7.0, 3.9, AS['Biscuits sucrés ou salés et barres']),
    'lait': F('Laits', 0.2, 0.69, 0.052, AS['Lait']),
    'yaourt': F('Yaourts, fromages blancs', 0.43, 1.6, 0.33, AS['Ultra-frais laitier']),
    'fromage': F('Fromages', 0.71, 5.0, 0.4, AS['Fromages']),
    'dessert': F('Desserts lactés, crèmes', 5.7, 2.4, 1.7, AS['Entremets, crèmes desserts et laits gélifiés']),
    'glace': F('Glaces et sorbets', 2.4, 2.6, 1.3, AS['Glaces et desserts glacés']),
    'mg-animale': F('Beurre, crème', 0.34, 1.8, 0.28, AS['Beurre']),
    'mg-vegetale': F('Huiles, margarines', 0.74, 2.9, 0.25, AS['Huile']),
    'oeuf': F('Œufs', 2.7, 1.9, 0.33, AS['Oeufs et dérivés']),
    'viande': F('Viandes', 0.6, 2.2, 0.35, AS['Viande']),
    'volaille': F('Volailles', 1.2, 1.8, 0.43, AS['Volaille et gibier']),
    'charcuterie': F('Charcuterie', 2.7, 5.8, 1.9, AS['Charcuterie']),
    'abats': F('Abats', 51, 14, 1.5, AS['Abats']),
    'poisson': F('Poissons', 6.6, 4.9, 0.86, round(AS['Poissons'] * 0.01, 1), mehg=94),
    'fruits-de-mer': F('Crustacés et mollusques', 81, 34, 21, round(AS['Crustacés et mollusques'] * 0.02, 1), mehg=27),
    'plat-poisson': F('Plats à base de poisson', 11, 15, 1.2, AS['Plats composés'], mehg=19),
    'legumes': F('Légumes', 15, 8.3, 3.1, AS['Légumes (hors pomme de terre)']),
    'legumineuses': F('Légumineuses (cuites)', 2.2, 5.7, 3.4, AS['Légumes secs']),
    'pdt': F('Pommes de terre', 29, 2.1, 1.2, AS['Pommes de terre et apparentés']),
    'fruits': F('Fruits', 1.1, 2.9, 0.66, AS['Fruits']),
    'oleagineux': F('Noix et graines oléagineuses', 13, 24, 1.8, AS['Fruits secs et graines oléagineuses']),
    'chocolat': F('Chocolat et confiserie', 59, 11, 14, AS['Chocolat']),
    'sucre': F('Sucre, miel, confitures', 1.1, 3.4, 0.87, AS['Sucres et dérivés']),
    'boisson': F('Boissons sans alcool', 0.071, 0.84, 0.31, AS['Boissons fraîches sans alcool']),
    'jus': F('Jus de fruits', 0.15, 2.2, 0.33, AS['Boissons fraîches sans alcool']),
    'alcool': F('Boissons alcoolisées', 0.16, 5.5, 0.39, AS['Boissons alcoolisées']),
    'boisson-chaude': F('Café, thé, boissons chaudes', 1.6, 1.4, 1.2, AS['Autres boissons chaudes']),
    'eau': F('Eaux', 0.0091, 0.052, 0.0056, AS['Eaux']),
    'soupe': F('Soupes', 8.5, 3.9, 1.5, AS['Soupes et bouillons']),
    'plat-viande': F('Plats à base de viande', 5.4, 5.8, 1.9, AS['Plats composés']),
    'plat-legumes': F('Plats de légumes ou végétariens', 9.1, 5.6, 2.2, AS['Plats composés']),
    'plat-feculents': F('Plats de pâtes, riz, pommes de terre', 11, 3.2, 1.4, AS['Plats composés']),
    'salade': F('Salades composées', 9.8, 5.0, 1.7, AS['Plats composés']),
    'sandwich': F('Sandwichs, pizzas, tartes salées', 9.6, 5.1, 2.6, AS['Sandwiches, casse-croûte']),
    'aperitif': F('Chips et biscuits apéritifs', 34, 7.1, 4.1, AS['Biscuits sucrés ou salés et barres']),
    'soja': F('Tofu et substituts végétaux', 8.0, 2.5, 2.2, AS['Légumes secs']),
    'sauce': F('Sauces', 11, 6.6, 3.3, AS['Condiments et sauces']),
    'epices': F('Herbes, épices, condiments', 30, 110, 120, AS['Condiments et sauces']),
}
# Arsenic inorganique des aliments terrestres : 70 % de l'arsenic total (hypothèse de l'EFSA, 2009).
# Les produits de la mer ont déjà leur part réduite ci-dessus.
for k, f in FAM.items():
    if k not in ('poisson', 'fruits-de-mer'):
        f['ias'] *= 0.7
    f['ias'] = round(f['ias'], 1)

# --- Ciqual → famille ----------------------------------------------------------------------
def sa(t):
    return unicodedata.normalize('NFKD', t.lower()).encode('ascii', 'ignore').decode()

def famille(grp, ss, sss, nom):
    n = sa(nom)
    has = lambda *m: any(re.search(x, n) for x in m)
    if grp == '01':
        if ss == '0101': return 'salade'
        if ss == '0102': return 'soupe'
        if ss in ('0104', '0105', '0106'): return 'sandwich'
        return {'010301': 'plat-viande', '010302': 'plat-viande', '010303': 'plat-viande', '010304': 'plat-poisson', '010305': 'plat-poisson',
                '010306': 'plat-legumes', '010307': 'plat-feculents', '010308': 'plat-legumes', '010309': 'plat-legumes'}.get(sss, 'plat-legumes')
    if grp == '02':
        if ss == '0201': return 'legumes'
        if ss == '0202': return 'pdt'
        if ss == '0203': return 'legumineuses'
        if ss == '0204': return 'fruits'
        if ss == '0205': return 'oleagineux'
    if grp == '03':
        if ss == '0301':
            if has(r'\briz\b'): return 'riz-complet' if has('complet', 'brun', 'semi', 'rouge', 'noir', 'sauvage') else 'riz'
            return 'pates-completes' if has('complet', 'quinoa', 'sarrasin', 'avoine', 'epeautre', 'millet', 'orge', 'boulgour', 'son ') else 'pates'
        if ss == '0302': return 'pain-complet' if has('complet', 'cereales', 'seigle', 'son', 'integral', 'campagne') else 'pain'
        if ss == '0303': return 'aperitif'
        if ss == '0304': return 'farine'
        if ss == '0305': return 'biscuits'
    if grp == '04':
        if ss in ('0401', '0402'):
            if sss in ('040108', '040208'): return 'abats'
            if sss in ('040103', '040104', '040203', '040204'): return 'volaille'
            return 'viande'
        if ss == '0403': return 'soja' if sss == '040309' else 'charcuterie'
        if ss == '0404': return 'charcuterie'
        if ss in ('0405', '0406'): return 'poisson'
        if ss in ('0407', '0408'): return 'fruits-de-mer'
        if ss == '0409': return 'fruits-de-mer' if has('crevette', 'moule', 'surimi', 'calmar', 'crabe', 'huitre') else 'poisson'
        if ss == '0410': return 'oeuf'
    if grp == '05':
        if ss == '0501': return 'lait'
        if ss == '0502':
            if sss in ('050203', '050204'): return 'dessert'
            if sss == '050205': return 'soja'
            return 'yaourt'
        if ss == '0503': return 'soja' if sss == '050306' else 'fromage'
        if ss == '0504': return 'mg-animale'
    if grp == '06':
        if ss == '0601': return 'eau'
        if sss in ('060201', '060202'): return 'jus'
        if sss in ('060206', '060207'): return 'boisson-chaude'
        if sss == '060205': return 'soja'
        if ss == '0603': return 'alcool'
        return 'boisson'
    if grp == '07':
        if ss == '0702': return 'chocolat'
        if ss == '0703': return 'chocolat'
        if ss in ('0701', '0704'): return 'sucre'
        if ss == '0707': return 'cereales-pdj'
        return 'biscuits'
    if grp == '08': return 'glace'
    if grp == '09':
        if ss in ('0901', '0905') and not has('vegetal'): return 'mg-animale'
        if ss == '0904': return 'poisson'
        return 'mg-vegetale'
    if grp == '10':
        if ss == '1001': return 'sauce'
        if ss in ('1002', '1004', '1005', '1006'): return 'epices'
        if ss == '1007': return None  # algues : pas dans les EAT
        if ss in ('1009', '1010'): return 'soja'
        return 'sauce'
    return None

# Facteur « sec → tel que consommé » : les EAT mesurent les aliments prêts à manger (cuits).
def facteur(ss, sss, nom):
    n = sa(nom)
    if sss in ('030102', '020303'): return 2.5  # pâtes, riz, céréales, légumineuses crus ou secs
    if sss == '020103': return 6                # légumes déshydratés
    if sss == '020404': return 4                # fruits séchés
    if sss == '060207' and 'poudre' in n: return 8  # poudres à reconstituer
    return 1

# Teneurs maximales de l'UE (µg/kg, produit tel que vendu) → scénario haut.
def plafonds(ss, sss, nom):
    n = sa(nom)
    p = {}
    if ss == '0205':
        if re.match(r'^(tournesol|lin)\b', n): p['cd'] = 500
        elif n.startswith('pavot'): p['cd'] = 1200
        elif re.match(r'^(sesame|courge|chanvre|colza|cameline|nigelle)\b', n): p['cd'] = 100
        elif re.match(r'^(arachide|cacahuete)', n): p['cd'] = 200
    if ss == '0203' and n.startswith('soja'): p['cd'] = 200
    if re.search(r'\briz\b', n) and ss in ('0301', '0304'):
        brut = sss != '030101'
        k = 1 if brut else 1 / 2.5
        p['cd'] = round(150 * k)
        p['ias'] = round((250 if re.search('complet|brun|etuve|semi', n) else 200) * k)
    if re.match(r'^chocolat (noir|au lait)', n) and 'tablette' in n:  # le chocolat lui-même, pas les produits qui en contiennent
        p['cd'] = 800 if 'noir' in n else 300
    if re.search(r'cacao.*poudre|poudre.*cacao', n): p['cd'] = 600
    return p

wb = openpyxl.load_workbook(CIQ, read_only=True)
rows = wb.active.iter_rows(values_only=True)
next(rows)
alim, sans = {}, 0
for r in rows:
    grp, ss, sss = str(r[0]).strip().zfill(2), str(r[1]).strip().zfill(4), str(r[2]).strip().zfill(6)
    code, nom = str(r[6]).strip(), str(r[7]).strip().replace('\n', ' ')
    f = famille(grp, ss, sss, nom)
    if not f:
        sans += 1
        continue
    k, p = facteur(ss, sss, nom), plafonds(ss, sss, nom)
    alim[code] = [f, k, p] if p else ([f, k] if k != 1 else f)

sortie = {
    'version': 'EAT3 (Anses 2026) · EAT2 (Anses 2011) · Règlement (UE) 2023/915',
    'familles': FAM,
    'aliments': alim,
}
json.dump(sortie, open(SORTIE, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(alim), 'aliments rattachés,', sans, 'sans famille (algues, infantiles…)')
