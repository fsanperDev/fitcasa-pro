/**
 * Storage for the serverless build (GitHub Pages): data lives in memory so every
 * operation is synchronous, and each change is written through to IndexedDB.
 * Everything is loaded from IndexedDB once, before the app renders.
 */
const DB_NAME = "fitcasa";
const STORES = ["users", "exercises", "plans", "workouts", "trophies", "meta"];

const data = Object.fromEntries(STORES.map((s) => [s, new Map()]));
let idb = null;
export let persistent = false;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readAll(db, store) {
  return new Promise((resolve, reject) => {
    const map = new Map();
    const req = db.transaction(store, "readonly").objectStore(store).openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) return resolve(map);
      map.set(String(cur.key), cur.value);
      cur.continue();
    };
    req.onerror = () => reject(req.error);
  });
}

function write(store, key, value) {
  if (!idb) return;
  try {
    const os = idb.transaction(store, "readwrite").objectStore(store);
    if (value === undefined) os.delete(key);
    else os.put(value, key);
  } catch (e) {
    console.error("No se pudo guardar en IndexedDB", e);
  }
}

export async function openLocalDb() {
  try {
    idb = await openDb();
    for (const s of STORES) data[s] = await readAll(idb, s);
    persistent = true;
  } catch (e) {
    console.warn("IndexedDB no disponible: los datos no se guardarán al cerrar", e);
  }
}

const clone = (v) => (v === undefined ? undefined : structuredClone(v));

export const db = {
  all: (store) => [...data[store].values()].map(clone),
  get: (store, key) => clone(data[store].get(String(key))),
  put(store, key, value) {
    data[store].set(String(key), clone(value));
    write(store, String(key), clone(value));
    return value;
  },
  del(store, key) {
    data[store].delete(String(key));
    write(store, String(key), undefined);
  },
  count: (store) => data[store].size,
};
