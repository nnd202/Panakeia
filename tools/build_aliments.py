#!/usr/bin/env python3
"""Construit data/aliments.json, la base d'aliments embarquée dans l'appli (nutrition).

Sources (fichiers bruts hors dépôt, chemins en arguments) :
  - Ciqual 2025, Anses (base : 3 484 aliments, noms français) — Excel + XML des noms anglais
  - BLS 4.0, Max Rubner-Institut (2025) — biotine (B8) pour combler Ciqual
  - USDA FoodData Central SR Legacy (2018) — choline totale
  - USDA Choline Release 2 (2008) — choline, en secours
  - USDA SR Legacy — acides aminés essentiels, lycopène, lutéine + zéaxanthine (même rapprochement)
  - EFSA 2008, « Nitrate in vegetables » — médianes par légume (tableaux 2 à 10), par le nom français
  - USDA Isoflavone Release 2.1 (2015) — isoflavones totales des produits au soja, par le nom français
  - FAO/INFOODS/IZiNCG PhyFoodComp 1.0 (2018) — phytates : médiane par famille en mg par g de matière
    sèche, ramenée à l'eau de Ciqual ; quelques graines peu documentées complétées par la revue de
    Schlemmer et al. 2009 (marquées « estimé »)
  - Agribalyse 3.2 (ADEME) — changement climatique (kg CO2 éq. par kg), par le code Ciqual

Les valeurs étrangères ne font que combler une valeur absente de Ciqual ; l'aliment rapproché
(par les noms anglais) est noté pour être affiché à côté de la valeur.

Usage : build_aliments.py CIQUAL.xlsx CIQUAL_ALIM.xml BLS.xlsx SR_LEGACY.json CHOLINE_DIR AGRIBALYSE.csv SORTIE.json
"""
import json, math, re, sys, unicodedata, warnings, xml.etree.ElementTree as ET
from collections import Counter

import openpyxl

warnings.filterwarnings('ignore')
CIQ, CIQ_XML, BLS, SR, CHOL_DIR, AGB, SORTIE = sys.argv[1:8]

# Ordre des valeurs dans le fichier (une valeur par clé, pour 100 g).
CLES = ['kcal', 'proteines', 'glucides', 'lipides', 'fibres', 'ala', 'epa', 'dha', 'la',
        'a', 'retinol', 'd', 'e', 'k', 'b1', 'b2', 'b3', 'b5', 'b6', 'b8', 'b9', 'b12', 'c',
        'ca', 'mg', 'k-min', 'p', 'fe', 'zn', 'i', 'se', 'cu', 'na', 'choline',
        'sucres', 'ags', 'agmi', 'agpi', 'cholesterol', 'sel', 'alcool',
        'd2', 'd3', 'bcarotene', 'lycopene', 'lutein',
        'his', 'ile', 'leu', 'lys', 'saa', 'aaa', 'thr', 'trp', 'val',
        'nitrates', 'isoflavones', 'phytates', 'co2']

# Colonne Ciqual (début du libellé) → clé.
COL = {
    'Energie,\nRèglement\nUE N°\n1169\n2011 (kcal': 'kcal',
    'Protéines,\nN x\nfacteur de\nJones': 'proteines',
    'Glucides\n(g': 'glucides', 'Lipides\n(g': 'lipides', 'Fibres\nalimentaires': 'fibres',
    'AG 18:3': 'ala', 'AG 20:5': 'epa', 'AG 22:6': 'dha', 'AG 18:2': 'la',
    'Activité\nvitaminique\nA': 'a', 'Rétinol': 'retinol', 'Vitamine\nD (µg': 'd',
    'Vitamine\nE (mg': 'e', 'Alpha-tocophérol': 'e_alpha', 'Vitamine\nK1': 'k', 'Vitamine\nB1': 'b1', 'Vitamine\nB2': 'b2',
    'Vitamine\nB3': 'b3', 'Vitamine B5': 'b5', 'Vitamine\nB6': 'b6',
    'Vitamine B9 ou\nFolates totaux,\néquivalents': 'b9', 'Vitamine\nB12': 'b12', 'Vitamine\nC': 'c',
    'Calcium': 'ca', 'Magnésium': 'mg', 'Potassium': 'k-min', 'Phosphore': 'p', 'Fer (mg': 'fe',
    'Zinc': 'zn', 'Iode': 'i', 'Sélénium': 'se', 'Cuivre': 'cu', 'Sodium': 'na',
    # Équilibre : sucres, graisses par famille, cholestérol, sel, alcool (pour la part d'énergie).
    'Sucres\n(g': 'sucres', 'AG\nsaturés': 'ags', 'AG\nmonoinsaturés': 'agmi', 'AG\npolyinsaturés': 'agpi',
    'Cholestérol': 'cholesterol', 'Sel\nchlorure': 'sel', 'Alcool\n': 'alcool',
    'Eau\n(g': 'eau', 'Vitamine D2': 'd2', 'Vitamine D3': 'd3', 'Beta-Carotène': 'bcarotene',
}


def nombre(v):
    """'12,3' → 12.3 ; '-' → None (absent) ; 'traces' et '< x' → 0 (sous le seuil)."""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    v = v.strip()
    if v in ('-', ''):
        return None
    if v == 'traces' or v.startswith('<'):
        return 0.0
    try:
        return float(v.replace(',', '.'))
    except ValueError:
        return None


def arrondi(x):
    if x is None:
        return None
    if x == 0:
        return 0
    n = 3 - int(math.floor(math.log10(abs(x)))) - 1
    r = round(x, max(0, n))
    return int(r) if r == int(r) else r


# --- Ciqual ------------------------------------------------------------------------------
wb = openpyxl.load_workbook(CIQ, read_only=True)
ws = wb.active
rows = ws.iter_rows(values_only=True)
entete = next(rows)
idx = {}
for i, h in enumerate(entete):
    for debut, cle in COL.items():
        if h and str(h).startswith(debut) and cle not in idx:
            idx[cle] = i
manque = [c for c in COL.values() if c not in idx]  # noqa
assert not manque, manque
aliments = {}
for r in rows:
    code = str(r[6]).strip()
    aliments[code] = {
        'code': code, 'nom': str(r[7]).strip().replace('\n', ' '), 'grp': str(r[0]).strip().zfill(2), 'ssgrp': str(r[1]).strip().zfill(4),
        'sssgrp': str(r[2]).strip().zfill(6),
        'v': {cle: nombre(r[i]) for cle, i in idx.items()},
    }
    v = aliments[code]['v']
    if v.get('e') is None:  # vitamine E : à défaut, l'alpha-tocophérol
        v['e'] = v.get('e_alpha')
    v.pop('e_alpha', None)
    if v.get('sel') is None and v.get('na') is not None:  # sel = sodium × 2,5
        v['sel'] = v['na'] * 2.5 / 1000
for a in ET.parse(CIQ_XML).getroot():
    code = a.findtext('alim_code').strip()
    if code in aliments:
        aliments[code]['eng'] = (a.findtext('alim_nom_eng') or '').strip()

# --- Rapprochement par les noms anglais -----------------------------------------------------
VIDES = {'and', 'or', 'with', 'without', 'of', 'in', 'the', 'a', 'for', 'to', 'from', 'type', 'food', 'average', 'prepacked',
         'ns', 'nfs', 'plain', 'peel', 'skin', 'whole', 'not', 'fortified', 'unfortified', 'extra', 'virgin', 'regular', 'commercial'}
ETATS = {'raw', 'cooked', 'boiled', 'dried', 'roasted', 'fried', 'canned', 'frozen', 'baked', 'steamed', 'grilled', 'toasted', 'powder', 'ground', 'fresh'}
# Mots de forme : un candidat qui en porte un absent de la requête est une autre chose (boisson d'amande ≠ amande).
FORMES = {'brittle', 'nougat', 'marzipan', 'praline', 'chip', 'snack', 'fry', 'frie', 'pasta', 'noodle', 'dumpling', 'schupfnudeln', 'pesto', 'drink', 'beverage', 'oil', 'cake', 'soup', 'spread', 'sausage', 'biscuit', 'cookie', 'juice', 'sauce', 'bar', 'flour',
          'butter', 'cream', 'liqueur', 'milk', 'stew', 'dish', 'salad', 'sandwich', 'pie', 'tart', 'pastry', 'bread', 'paste',
          'nectar', 'roe', 'liver', 'heart', 'kidney', 'palm', 'syrup', 'jam', 'candy', 'chocolate', 'cereal', 'flake', 'puree', 'dessert'}
SYNONYMES = {'soymilk': 'soy drink', 'filbert': 'hazelnut', 'garbanzo': 'chickpea', 'ground': 'powder', 'linseed': 'flaxseed', 'flax': 'flaxseed'}
ESPECES = {'beef', 'veal', 'pork', 'chicken', 'turkey', 'lamb', 'mutton', 'duck', 'goose', 'rabbit', 'horse', 'salmon', 'trout', 'tuna', 'cod'}
SECS = {'0203', '0205', '0301', '0304'}  # légumineuses, oléagineux, céréales, farines : « sec » = « cru »
PHRASES = [r'no added salt', r'without (added )?salt', r'with salt( added)?', r'unsalted', r'salt added', r'\(average\)', r'average food']


def mots(t):
    t = unicodedata.normalize('NFKD', t.lower()).encode('ascii', 'ignore').decode()
    for ph in PHRASES:
        t = re.sub(ph, ' ', t)
    for a, b in SYNONYMES.items():
        t = re.sub(rf'\b{a}s?\b', b, t)
    out = []
    for m in re.findall(r'[a-z]+', t):
        if m in VIDES or len(m) < 2:
            continue
        if len(m) > 3 and m.endswith('ies'):
            m = m[:-3] + 'y'
        elif len(m) > 4 and m.endswith('oes'):
            m = m[:-2]
        elif len(m) > 3 and m.endswith('s') and not m.endswith('ss'):
            m = m[:-1]
        out.append(m)
    return out


class Index:
    def __init__(self, noms):
        self.noms = noms
        self.toks = [set(mots(n)) for n in noms]
        df = Counter(t for s in self.toks for t in s)
        N = len(noms)
        self.idf = {t: math.log(N / c) for t, c in df.items()}
        self.par = {}
        for i, s in enumerate(self.toks):
            for t in s:
                self.par.setdefault(t, []).append(i)

    def meilleur(self, nom, sec=False):
        lst = mots(nom)
        if sec:
            lst = ['raw' if m == 'dried' else m for m in lst]
        if not lst:
            return None, 0
        tete, q = lst[0], set(lst)
        w = lambda s: sum(self.idf.get(t, 3) for t in s) or 1
        best, score = None, 0
        for i in self.par.get(tete, []):  # la tête (premier mot) doit être présente
            s = self.toks[i]
            inter = q & s
            if sec:
                s = {'raw' if m == 'dried' else m for m in s}
                inter = q & s
            if (q & ESPECES) ^ (s & ESPECES):  # l'espèce doit concorder
                continue
            if 'potato' in s and ('sweet' in s) != ('sweet' in q):  # pomme de terre ≠ patate douce
                continue
            rec = w(inter) / w(q)
            if rec < 0.75:  # l'essentiel de la requête doit se retrouver (cœur de bœuf ≠ cœur de dinde)
                continue
            sc = 0.5 * rec + 0.5 * w(inter) / w(s)
            if (s - q) & FORMES:
                sc *= 0.3
            eq, es = q & ETATS, s & ETATS
            if eq and es and not (eq & es):
                sc *= 0.7
            if sc > score or (sc == score and best is not None and len(s) < len(self.toks[best])):
                best, score = i, sc
        return best, score


SEUIL = 0.6

# BLS : biotine
wb = openpyxl.load_workbook(BLS, read_only=True)
ws = wb.active
rows = ws.iter_rows(values_only=True)
h = list(next(rows))
ib, ine = h.index('BIOT Biotin [µg/100g]'), h.index('Food name')
bls = [(r[ine], nombre(r[ib]) if not (isinstance(r[ib], str) and 'LOQ' in r[ib]) else 0.0) for r in rows if r[ine]]
ix_bls = Index([n for n, _ in bls])

# SR Legacy : choline totale ; base spéciale en secours
sr = json.load(open(SR))
sr = [x for x in sr[list(sr)[0]] if x]
chol = []
for x in sr:
    for n in x.get('foodNutrients') or []:
        if n and ((n.get('nutrient') or {}).get('name') or '').startswith('Choline, total') and n.get('amount') is not None:
            chol.append((x['description'], float(n['amount'])))
            break
noms_ch = {}
for l in open(f'{CHOL_DIR}/FOOD_DES.txt', encoding='latin-1'):
    p = l.strip().split('^')
    noms_ch[p[0].strip('~')] = p[2].strip('~')
for l in open(f'{CHOL_DIR}/NUT_DATA.txt', encoding='latin-1'):
    p = l.strip().split('^')
    if p[1].strip('~') == '421':
        nm = noms_ch.get(p[0].strip('~'))
        if nm and not any(nm == c[0] for c in chol):
            chol.append((nm, float(p[2])))
ix_ch = Index([n for n, _ in chol])

# SR Legacy : acides aminés essentiels (g/100 g) et caroténoïdes (µg/100 g)
AA = {'Histidine': 'his', 'Isoleucine': 'ile', 'Leucine': 'leu', 'Lysine': 'lys', 'Methionine': 'met', 'Cystine': 'cys',
      'Phenylalanine': 'phe', 'Tyrosine': 'tyr', 'Threonine': 'thr', 'Tryptophan': 'trp', 'Valine': 'val'}
aa, caro = [], []
for x in sr:
    vals = {}
    for n in x.get('foodNutrients') or []:
        nom = ((n or {}).get('nutrient') or {}).get('name') or ''
        if n.get('amount') is None:
            continue
        if nom in AA:
            vals[AA[nom]] = float(n['amount'])
        elif nom == 'Protein':
            vals['prot'] = float(n['amount'])
        elif nom == 'Lycopene':
            vals['lycopene'] = float(n['amount'])
        elif nom == 'Lutein + zeaxanthin':
            vals['lutein'] = float(n['amount'])
    if all(k in vals for k in ('his', 'ile', 'leu', 'lys', 'met', 'phe', 'thr', 'trp', 'val')):
        aa.append((x['description'], {
            'his': vals['his'], 'ile': vals['ile'], 'leu': vals['leu'], 'lys': vals['lys'], 'thr': vals['thr'], 'trp': vals['trp'], 'val': vals['val'],
            'saa': vals['met'] + vals.get('cys', 0), 'aaa': vals['phe'] + vals.get('tyr', 0)}, vals.get('prot')))
    if 'lycopene' in vals and 'lutein' in vals:
        caro.append((x['description'], {'lycopene': vals['lycopene'], 'lutein': vals['lutein']}))
ix_aa, ix_caro = Index([n for n, _, _ in aa]), Index([n for n, _ in caro])

stats = Counter()
for a in aliments.values():
    eng = a.get('eng') or ''
    a['src'] = {}
    if a['v'].get('b8') is None:
        i, sc = ix_bls.meilleur(eng, a['ssgrp'] in SECS)
        if i is not None and sc >= SEUIL and bls[i][1] is not None:
            a['v']['b8'] = bls[i][1]
            a['src']['b8'] = f'BLS · {bls[i][0]}'
            stats['b8'] += 1
    if a['v'].get('choline') is None:
        i, sc = ix_ch.meilleur(eng, a['ssgrp'] in SECS)
        if i is not None and sc >= SEUIL:
            a['v']['choline'] = chol[i][1]
            a['src']['choline'] = f'USDA · {chol[i][0]}'
            stats['choline'] += 1
    if a['v'].get('proteines'):
        i, sc = ix_aa.meilleur(eng, a['ssgrp'] in SECS)
        if i is not None and sc >= SEUIL:
            # Profil USDA ramené à la teneur en protéines de Ciqual (le profil varie peu, la teneur si).
            k = a['v']['proteines'] / aa[i][2] if aa[i][2] else 1
            a['v'].update({c: x * k for c, x in aa[i][1].items()})
            a['src']['aa'] = f'USDA · {aa[i][0]}'
            stats['aa'] += 1
    i, sc = ix_caro.meilleur(eng, a['ssgrp'] in SECS)
    if i is not None and sc >= SEUIL:
        a['v'].update(caro[i][1])
        a['src']['caro'] = f'USDA · {caro[i][0]}'
        stats['caro'] += 1

# Acides aminés des aliments non rapprochés : profil moyen (g d'acide aminé par g de protéines) des aliments
# rapprochés du même sous-groupe Ciqual (au moins 3), sinon du groupe. Le profil varie peu dans une famille.
CLES_AA = ['his', 'ile', 'leu', 'lys', 'saa', 'aaa', 'thr', 'trp', 'val']
profils = {}
for a in aliments.values():
    if 'aa' in a['src'] and a['v'].get('proteines'):
        for g in (a['ssgrp'], a['grp']):
            profils.setdefault(g, []).append({c: a['v'][c] / a['v']['proteines'] for c in CLES_AA})
moyen = {g: {c: sum(p[c] for p in l) / len(l) for c in CLES_AA} for g, l in profils.items() if len(l) >= 3}
for a in aliments.values():
    if 'aa' in a['src'] or not a['v'].get('proteines'):
        continue
    g = a['ssgrp'] if a['ssgrp'] in moyen else a['grp'] if a['grp'] in moyen else None
    if g:
        a['v'].update({c: moyen[g][c] * a['v']['proteines'] for c in CLES_AA})
        a['src']['aa'] = 'profil moyen de la famille (estimé)'
        stats['aa_famille'] += 1

# --- Nitrates : médianes EFSA (mg/kg, produit cru) par le nom français ------------------------
def sa(t):
    return unicodedata.normalize('NFKD', t.lower()).encode('ascii', 'ignore').decode()

NITRATES = [  # (début du nom, mg/kg) ; l'ordre compte (le plus précis d'abord)
    ('roquette', 4800), ('amarante', 2660), ('mache', 2130), ('rhubarbe', 2808), ('coriandre', 2468), ('basilic', 1827),
    ('laitue', 1338), ('salade', 1338), ('batavia', 1553), ('feuille de chene', 1553), ('lollo', 1553), ('mesclun', 1878),
    ('endive', 1475), ('chicoree', 1475), ('scarole', 298), ('frisee', 298), ('pissenlit', 202), ('cresson', 12),
    ('blette', 1510), ('bette', 1510), ('epinard', 785), ('betterave', 1100), ('radis noir', 1245), ('radis blanc', 1256),
    ('radis', 735), ('celeri-rave', 263), ('celeri rave', 263), ('celeri', 693), ('fenouil', 783), ('poireau', 257),
    ('asperge', 24), ('chou chinois', 870), ('pak-choi', 870), ('pak choi', 870), ('chou-rave', 940), ('chou rave', 940),
    ('chou kale', 267), ('kale', 267), ('chou frise', 267), ('chou rouge', 250), ('chou de bruxelles', 1),
    ('chou-fleur', 122), ('chou fleur', 122), ('brocoli', 209), ('chou', 223), ('choucroute', 42), ('navet', 312),
    ('carotte', 125), ('panais', 16), ('salsifis', 12), ('artichaut', 21), ('pomme de terre', 106),
    ('courgette', 297), ('aubergine', 303), ('concombre', 156), ('cornichon', 40), ('tomate', 26), ('poivron', 28),
    ('piment', 52), ('potiron', 392), ('citrouille', 392), ('courge', 392), ('potimarron', 392),
    ('haricot vert', 293), ('haricot beurre', 293), ('petit pois', 1), ('pois mange-tout', 1), ('oignon', 60), ('echalote', 60),
    ('ail', 70), ('champignon', 43), ('persil', 480), ('aneth', 1123), ('ciboulette', 307), ('bourrache', 1536),
]
CUIT = re.compile(r'\b(cuit|cuite|cuits|cuites|bouilli|bouillie|appertise|appertisee|en conserve|puree)\b')

def nitrates(a):
    n, ss = sa(a['nom']), a['ssgrp']
    if ss == '0204':  # fruits : ~10 mg/kg (EFSA), plus concentrés une fois séchés
        return 1.0 * (4 if a.get('sssgrp') == '020404' else 1)
    if ss not in ('0201', '0202', '1006'):
        return None
    if ss == '1006' and ('seche' in n or 'deshydrat' in n or 'poudre' in n):
        return None
    for debut, mg in NITRATES:
        if re.match(rf'{debut}\b', n):
            sec = 6 if a.get('sssgrp') == '020103' else 1  # légumes déshydratés
            return mg / 10 * sec * (0.6 if CUIT.search(n) else 1)  # cuisson à l'eau : environ 40 % perdus (EFSA)
    return None

# --- Isoflavones : USDA R2.1 (mg/100 g, aglycones) par le nom français ------------------------
ISOFLAVONES = [
    (r'^tofu.*fume', 13.1), (r'^tofu.*soyeux', 18.0), (r'^tofu', 22.7), (r'^tempeh', 60.6), (r'^natto', 82.3), (r'^miso', 41.5),
    (r'^(dessert|specialite).*soja.*ferment|yaourt.*soja|soja.*ferment', 33.2), (r'^(dessert|creme dessert).*soja', 9.1),
    (r'^boisson.*soja', 10.7), (r'^sauce soja', 1.2), (r'^farine de soja', 178.1),
    (r'proteine.*soja|soja texture', 172.6), (r'^soja.*(cuit|bouilli)', 65.1), (r'^soja.*(vert|edamame)|^edamame', 49.0),
    (r'^soja, graine', 154.5), (r'^soja', 154.5),
    (r'(steak|galette|burger|saucisse|pave|nuggets).*soja', 6.4),
]

def isoflavones(a):
    n = sa(a['nom'])
    if re.search(r'sans soja|volaille|seitan|^sauce (?!soja)|bolognaise', n):
        return None
    if re.search(r'proteine.*soja.*rehydrat', n):
        return 172.6 * 0.35  # réhydratée : environ trois fois son poids d'eau
    for motif, mg in ISOFLAVONES:
        if re.search(motif, n):
            return mg
    return None

# --- Phytates : mg par g de matière sèche (PhyFoodComp 1.0, médianes ; « * » = Schlemmer 2009) -------
PHYTATES = [  # (motif sur le nom sans accents, mg/g MS, estimé ?)
    (r"^son d'avoine|avoine, son", 25, 0), (r'^son de (ble|riz)|^son\b', 23, 0), (r'germe de ble', 15, 1),
    (r'^riz (complet|semi-complet|rouge|noir|sauvage)', 13, 0), (r'^riz', 1.6, 0),
    (r'^pain.*levain.*(complet|integral)|^pain (complet|integral).*levain', 2, 1), (r'^pain.*seigle', 5.8, 0),
    (r'^pain.*(complet|integral|cereales|son|graines)|^pain de mie complet', 4, 1), (r'^(pain|baguette|biscotte)', 1, 0),
    (r'^farine.*(complete|integrale|t110|t130|t150)|^farine de (seigle|sarrasin|epeautre)', 8, 0), (r'^farine de soja', 8.3, 0),
    (r'^farine de pois chiche', 6.7, 0), (r'^farine de (ble|riz|mais)|^farine\b', 2.8, 0),
    (r'^pates.*(complet|integral)', 7, 0), (r'^(pates|nouilles|vermicelle|spaghetti|macaroni|lasagne)', 2.7, 0),
    (r'^(boulgour|ble\b|ble dur|ble tendre|epeautre)', 6.5, 0), (r'^semoule', 2.5, 0), (r'^(flocons d.avoine|avoine)', 8.9, 0),
    (r'^muesli', 5.6, 0), (r'^cereales pour petit', 3, 0), (r'^orge', 4.7, 0), (r'^seigle', 4.5, 0), (r'^sarrasin', 10, 1),
    (r'^quinoa', 10.7, 0), (r'^amarante', 10, 1), (r'^millet', 5.4, 0), (r'^teff', 7, 1),
    (r'^(polenta|semoule de mais)', 4, 0), (r'^mais', 6.2, 0),
    (r'^tofu', 10.2, 0), (r'^tempeh', 2.2, 0), (r'^boisson.*soja', 5.9, 0), (r'proteine.*soja|soja texture', 8, 1),
    (r'^soja.*vert|^edamame', 9, 0), (r'^soja', 4.8, 0),
    (r'^(haricot (rouge|blanc|noir|coco|mungo|azuki|pinto)|flageolet|haricot sec|mogette|azuki)', 9.9, 0),
    (r'^(pois chiche|houmous|hoummos|falafel)', 6.7, 0), (r'^lentille', 6.5, 0), (r'^pois casse', 7.6, 0),
    (r'^feve', 4.6, 0), (r'^lupin', 2.2, 0),
    (r'^(cacahuete|arachide|beurre de cacahuete|puree de cacahuete)', 7.3, 0), (r'^(sesame|tahin|puree de sesame)', 9.6, 0),
    (r'^noix de cajou', 6.3, 0), (r'^noix du bresil', 15, 1), (r'^noix de pecan', 12, 1), (r'^noix de macadamia', 5, 1),
    (r'^noix de coco', 3, 1), (r'^noix', 6.5, 0), (r'^(amande|puree d.amande)', 7, 0), (r'^noisette', 6, 1),
    (r'^pistache', 6, 1), (r'^(lin|graine de lin)', 20, 1), (r'^(tournesol|graine de tournesol)', 15, 1),
    (r'^(courge, graine|graine de courge|pepin de courge)', 18, 1), (r'^chia|graine de chia', 9, 1), (r'^chanvre', 20, 1),
    (r'^cacao', 6.6, 0), (r'^chocolat noir', 4, 1),
    (r'^pomme de terre', 2.2, 0), (r'^patate douce', 0.6, 0), (r'^champignon', 1.0, 0),
    (r'^(datte|figue, sechee|abricot sec|pruneau|raisin sec)', 1.5, 0),
]

def phytates(a):
    eau = a['v'].get('eau')
    if eau is None or eau >= 99:
        return None, 0
    n = sa(a['nom'])
    for motif, mg, est in PHYTATES:
        if re.search(motif, n):
            return mg * (100 - eau), est  # mg/g MS × g MS/100 g → mg/100 g
    if a['ssgrp'] in ('0201', '0202'):  # autres légumes : médiane ~1,3 mg/g MS
        return 1.3 * (100 - eau), 0
    if a['ssgrp'] == '0204':  # fruits : ~0,3 mg/g MS
        return 0.3 * (100 - eau), 0
    return None, 0

# --- Agribalyse : kg CO2 éq. par kg de produit, par le code Ciqual ----------------------------
import csv
co2 = {}
with open(AGB, encoding='utf-8') as f:
    for r in csv.DictReader(f):
        try:
            co2.setdefault(r['Code CIQUAL'].strip(), float(r['Changement climatique']))
        except (ValueError, KeyError):
            pass

for a in aliments.values():
    x = nitrates(a)
    if x is not None:
        a['v']['nitrates'] = x
        stats['nitrates'] += 1
    x = isoflavones(a)
    if x is not None:
        a['v']['isoflavones'] = x
        stats['isoflavones'] += 1
    x, est = phytates(a)
    if x is not None:
        a['v']['phytates'] = round(x, 1)
        a['src']['phytates'] = 'PhyFoodComp 1.0, médiane de la famille' + (' (estimé, Schlemmer 2009)' if est else '')
        stats['phytates'] += 1
    if a['code'] in co2:
        a['v']['co2'] = co2[a['code']]
        stats['co2'] += 1

# --- Sortie compacte ------------------------------------------------------------------------
sortie = {
    'version': 'Ciqual 2025 + BLS 4.0 + USDA SR Legacy 2018 + EFSA 2008 + USDA Isoflavones 2.1 + Agribalyse 3.2',
    'cles': CLES,
    'aliments': [[a['code'], a['nom'], a['ssgrp'], [arrondi(a['v'].get(c)) for c in CLES], a['src'] or 0]
                 for a in sorted(aliments.values(), key=lambda x: x['nom'])],
}
json.dump(sortie, open(SORTIE, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(aliments), 'aliments ;', dict(stats))
