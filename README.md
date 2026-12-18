# Panakeia

Suivi personnel : sport, carnet de santé, nutrition. Application web installable, hors ligne, sans serveur : les données restent sur l'appareil.

En ligne : https://nnd202.github.io/Panakeia/

Née de l'appli Sport, dont elle importe les exports complets. Le dépôt est public : il ne contient que du code, jamais de données réelles.

- `js/app.js` : lancement et actions des boutons ; `js/ecrans/` : un fichier par écran ; `js/historique.js` : retour d'où l'on vient.
- `js/store.js`, `js/stockage.js`, `js/importer.js` : données, écriture sur l'appareil, lecture des sauvegardes.
- `node tools/check.mjs` avant chaque publication ; monter le numéro de `CACHE` dans `sw.js`.
