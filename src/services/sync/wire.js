// Converts local records <-> the server's format, and gives every record a hash so we know what changed.
// Identity = uuid: customers use `cid`, every other record uses `uid`. The local number `id` (PUR-0007) travels as `no`;
// payments.entryId (local number) travels as the entry's uuid.
export const COLS = ["customers", "items", "entries", "payments", "misc"];
export const keyOf = (col, id) => `${col}:${id}`;

const stable = (v) =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, x[k]]),
        )
      : x,
  );

// cyrb53: small fast string hash (we only compare "same / different")
export function hash(str) {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function toWire(col, rec, entryUidById) {
  const { uid: _u, id, raw: _r, ...rest } = rec;
  if (col === "customers") {
    delete rest.cid;
    return rest;
  }
  rest.no = id;
  if (col === "payments") rest.entryId = rec.entryId ? (entryUidById.get(rec.entryId) ?? null) : null;
  return rest;
}

// Every record of the db as { id, collection, key, data, hash }
export function wireAll(db) {
  const entryUidById = new Map(db.entries.map((e) => [e.id, e.uid]));
  const out = [];
  for (const col of COLS) {
    for (const rec of db[col] || []) {
      const id = col === "customers" ? rec.cid : rec.uid;
      const data = JSON.parse(JSON.stringify(toWire(col, rec, entryUidById)));
      out.push({ id, collection: col, key: keyOf(col, id), data, hash: hash(stable(data)) });
    }
  }
  return out;
}

// Applies changes pulled from the server to db `d` (a working copy). `dirty` = keys with unsent local edits:
// those are skipped (the local edit is newer and will be pushed next). Returns the keys that were applied.
export function applyPulled(d, changes, dirty) {
  const applied = [];
  const ordered = [
    ...changes.filter((c) => c.collection !== "payments"),
    ...changes.filter((c) => c.collection === "payments"),
  ];
  for (const c of ordered) {
    const col = c.collection;
    const idField = col === "customers" ? "cid" : "uid";
    const arr = d[col];
    const key = keyOf(col, c.id);
    const i = arr.findIndex((x) => x[idField] === c.id);
    if (dirty.has(key)) continue;
    if (c.deleted) {
      if (i >= 0) arr.splice(i, 1);
      applied.push(key);
      continue;
    }

    const { no, ...data } = c.data;
    if (col === "payments")
      data.entryId = data.entryId ? (d.entries.find((e) => e.uid === data.entryId)?.id ?? null) : null;
    if (i >= 0) {
      arr[i] = { ...arr[i], ...data, [idField]: c.id };
    } else if (col === "customers") {
      arr.push({ cid: c.id, ...data });
    } else {
      // keep the sender's number if it is free on this device, otherwise take the next free one
      const free = Number.isInteger(no) && !arr.some((x) => x.id === no);
      const id = free ? no : d.nid++;
      d.nid = Math.max(d.nid, id + 1);
      arr.push({ uid: c.id, id, ...data });
    }
    applied.push(key);
  }
  return applied;
}
