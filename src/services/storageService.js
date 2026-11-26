// import { seed } from "../data/initialData";
import { LOCAL_MODE } from "./mode";
import { SCHEMA_VERSION, normalizeDb, validateDb } from "../utils/dbSchema";

// Offline storage: IndexedDB (large quota, stores photos fine). Errors are never swallowed:
// a failed save throws so the red "not saved" banner shows.
const DB_NAME = "khata";
const STORE = "kv";
const KEY = "db";
const LEGACY_KEY = "khata-local-db"; // older versions kept everything in localStorage

export class StorageError extends Error {
  constructor(message, code = "storage") {
    super(message);
    this.code = code;
  }
}

let conn;
const open = () =>
  (conn ||= new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => {
      conn = null;
      reject(r.error);
    };
  }));
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error || new Error("transaction failed"));
  });
};

export async function loadData() {
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* optional: asks the browser not to evict our data */
  }
  let raw;
  try {
    raw = await run("readonly", (s) => s.get(KEY));
  } catch (e) {
    throw new StorageError(e.message, "storage");
  }
  if (!raw) {
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY));
      if (legacy) raw = legacy;
    } catch {
      /* no usable legacy data */
    }
  }
  if (raw && !validateDb(raw))
    return {
      db: normalizeDb(raw),
      migrated: raw.version !== SCHEMA_VERSION || !!localStorage.getItem(LEGACY_KEY),
    };
  // Demo data only in local mode. With a server, a new device starts empty and pulls the shop data.
  return { db: normalizeDb({}), migrated: true };
}

export async function saveData(db) {
  try {
    await run("readwrite", (s) => s.put(db, KEY));
    localStorage.removeItem(LEGACY_KEY); // safe: the new copy is stored
  } catch (e) {
    throw new StorageError(
      e?.name === "QuotaExceededError" ? "Device storage is full" : e?.message || "Could not save",
      e?.name === "QuotaExceededError" ? "quota" : "storage",
    );
  }
}

// Sync bookkeeping (what the server confirmed). Kept next to the data, in the same IndexedDB.
export const loadSyncState = () => run("readonly", (st) => st.get("sync")).catch(() => null);
export const saveSyncState = (state) => run("readwrite", (st) => st.put(state, "sync"));
export const clearDb = () => run("readwrite", (st) => st.delete(KEY));
