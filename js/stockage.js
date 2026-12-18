// Où Panakeia range ses données sur l'appareil : IndexedDB (base « panakeia », table « kv », clé → texte).
// Pas de plafond pratique de 5 Mo comme le stockage local, et une écriture refusée se voit.
// Repli sur le stockage local si IndexedDB est indisponible (navigation privée de certains navigateurs).

const PREFIXE = 'panakeia-';

function local() {
  return {
    sorte: 'local',
    lire: async (k) => localStorage.getItem(PREFIXE + k),
    ecrire: async (k, v) => localStorage.setItem(PREFIXE + k, v),
    effacer: async (k) => localStorage.removeItem(PREFIXE + k),
  };
}

const requete = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });

function ouvrirBase() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('panakeia', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
    r.onblocked = () => ko(new Error('bloquée'));
  });
}

function idb(db) {
  const table = (mode) => db.transaction('kv', mode).objectStore('kv');
  const fin = (t) => new Promise((ok, ko) => { t.oncomplete = () => ok(); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); });
  return {
    sorte: 'indexeddb',
    lire: async (k) => (await requete(table('readonly').get(k))) ?? null,
    ecrire: async (k, v) => { const s = table('readwrite'); s.put(v, k); await fin(s.transaction); },
    effacer: async (k) => { const s = table('readwrite'); s.delete(k); await fin(s.transaction); },
  };
}

export async function ouvrirStockage() {
  if (typeof indexedDB === 'undefined') return local();
  let db;
  try { db = await ouvrirBase(); } catch {
    // Une base qui existe mais refuse de s'ouvrir ne doit pas passer pour une appli vide.
    if (localStorage.getItem(`${PREFIXE}idb`)) throw new Error('stockage');
    return local();
  }
  try { localStorage.setItem(`${PREFIXE}idb`, '1'); } catch { /* sans gravité */ }
  return idb(db);
}

/** Demande au navigateur de ne jamais effacer ces données de lui-même quand l'appareil manque de place. */
export async function proteger() {
  try { return !!(await navigator.storage?.persist?.()); } catch { return false; }
}
