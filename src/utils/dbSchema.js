import { uid } from "./id";

// Bump when the saved data shape changes. Old data is upgraded inside normalizeDb.
export const SCHEMA_VERSION = 2;
const LISTS = ["customers", "items", "entries", "payments", "misc"];

// Upgrades old data (v1: customers keyed by CNIC) and fills missing fields. Safe to run repeatedly.
export function normalizeDb(d) {
  const db = d || {};
  db.nid = Math.max(1, Number(db.nid) || 1);
  LISTS.forEach((k) => {
    if (!Array.isArray(db[k])) db[k] = [];
  });
  db.settings = { shopName: "", phone: "", address: "", note: "", ...(db.settings || {}) };

  const byCnic = {};
  db.customers.forEach((c) => {
    if (!c.cid) {
      c.cid = uid();
      if (c.cnic) {
        c.cnicNo = c.cnic;
        byCnic[c.cnic] = c.cid;
      }
    }
    delete c.cnic;
  });
  ["entries", "payments", "misc"].forEach((k) =>
    db[k].forEach((r) => {
      if (!r.cid && r.cnic) r.cid = byCnic[r.cnic] || r.cnic;
      delete r.cnic;
      if (!r.uid) r.uid = uid();
    }),
  );
  db.items.forEach((i) => {
    if (!i.uid) i.uid = uid();
  });
  db.version = SCHEMA_VERSION;
  return db;
}

// Returns null when the data is usable, otherwise a short reason code.
export function validateDb(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return "notObject";
  if (Number(d.version) > SCHEMA_VERSION) return "tooNew";
  for (const k of ["customers", "items", "entries", "payments"])
    if (!Array.isArray(d[k])) return `missing:${k}`;
  if (d.misc !== undefined && !Array.isArray(d.misc)) return "bad:misc";
  const ok = (v) => Number.isFinite(Number(v));
  const ref = (r) => Boolean(r && (r.cid || r.cnic) && r.date);
  if (
    d.customers.some(
      (c) =>
        !c ||
        !String(c.name || "").trim() ||
        !(c.cid || c.cnic) ||
        (c.opening !== undefined && !ok(c.opening)),
    )
  )
    return "badCustomer";
  if (
    d.entries.some(
      (e) => !ref(e) || !Array.isArray(e.lines) || e.lines.some((l) => !l || !ok(l.qty) || !ok(l.price)),
    )
  )
    return "badEntry";
  if (d.payments.some((p) => !ref(p) || !ok(p.amount))) return "badPayment";
  if ((d.misc || []).some((m) => !ref(m) || !ok(m.amount))) return "badMisc";
  return null;
}

// Backup file = { app, version, exportedAt, checksum, db }. Checksum catches a damaged/edited file.
const sha = async (text) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
export async function makeBackup(db) {
  const body = JSON.stringify(db);
  return JSON.stringify({
    app: "khata",
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    checksum: await sha(body),
    db,
  });
}
// Accepts new backups and old plain-db backups. Throws Error(reason) when unusable.
export async function readBackup(text) {
  let p;
  try {
    p = JSON.parse(text);
  } catch {
    throw new Error("notJson");
  }
  const raw = p?.app === "khata" && p.db ? p.db : p;
  if (p?.checksum && p.checksum !== (await sha(JSON.stringify(raw)))) throw new Error("checksum");
  const bad = validateDb(raw);
  if (bad) throw new Error(bad);
  return normalizeDb(structuredClone(raw));
}
