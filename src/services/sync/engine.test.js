import { describe, expect, it } from "vitest";
import { bal } from "../../utils/ledger";
import { normalizeDb } from "../../utils/dbSchema";
import { uid } from "../../utils/id";
import { createSyncEngine } from "./engine";

// A tiny fake of the real server: shop-wide seq counter, push/pull, duplicate CNIC rule, server-side defaults.
function fakeServer() {
  const rows = new Map();
  let seq = 0;
  let down = false;
  const authed = async (path, opts = {}) => {
    if (down) throw Object.assign(new Error("net"), { status: 0, code: "network" });
    if (path.startsWith("/api/sync/push")) {
      return {
        results: opts.body.changes.map((c) => {
          const dup =
            c.collection === "customers" &&
            c.data.cnicNo &&
            [...rows.values()].some(
              (r) => r.collection === "customers" && r.id !== c.id && r.data.cnicNo === c.data.cnicNo,
            );
          if (dup) return { id: c.id, status: "rejected", reason: "duplicate" };
          rows.set(c.id, {
            id: c.id,
            collection: c.collection,
            deleted: false,
            seq: ++seq,
            data: { note: "", history: [], ...JSON.parse(JSON.stringify(c.data)) },
          });
          return { id: c.id, status: "ok", seq };
        }),
      };
    }
    const since = Number(new URL("http://x" + path).searchParams.get("since"));
    const changes = [...rows.values()].filter((r) => r.seq > since).sort((a, b) => a.seq - b.seq);
    return {
      changes: structuredClone(changes),
      nextSince: changes.length ? changes.at(-1).seq : since,
      hasMore: false,
    };
  };
  return { authed, rows, setDown: (v) => (down = v) };
}

function device(server) {
  let db = normalizeDb({});
  let st = null;
  const getDb = () => db;
  const setDb = (n) => {
    db = n;
  };
  const upd = (fn) => {
    db = { ...fn(structuredClone(db)) };
    return db;
  };
  const engine = createSyncEngine({
    getDb,
    upd,
    setDb,
    api: { authed: server.authed },
    store: {
      load: async () => st,
      save: async (s) => {
        st = structuredClone(s);
      },
      clearDb: async () => {},
    },
    getSession: () => ({ shopId: "S" }),
  });
  const addCustomer = (name, cnicNo = "") => {
    const cid = uid();
    upd((d) => {
      d.customers.push({ cid, name, cnicNo, opening: 0 });
      return d;
    });
    return cid;
  };
  const addEntry = (cid, price) =>
    upd((d) => {
      d.entries.push({
        uid: uid(),
        id: d.nid++,
        cid,
        date: "2026-01-01",
        paid: 0,
        lines: [{ name: "Rice", qty: 1, unit: "kg", price }],
      });
      return d;
    }).entries.at(-1);
  const addPayment = (cid, amount, entry) =>
    upd((d) => {
      d.payments.push({
        uid: uid(),
        id: d.nid++,
        cid,
        date: "2026-01-02",
        amount,
        ...(entry ? { entryId: entry.id } : {}),
      });
      return d;
    });
  return { engine, getDb, upd, addCustomer, addEntry, addPayment };
}

describe("offline-first sync", () => {
  it("device A -> server -> device B, links and balances intact", async () => {
    const s = fakeServer(),
      A = device(s),
      B = device(s);
    const cid = A.addCustomer("Ali", "36302-1234567-1");
    const e = A.addEntry(cid, 500);
    A.addPayment(cid, 200, e);
    await A.engine.run();
    await B.engine.run();
    const bdb = B.getDb();
    expect(bdb.customers).toHaveLength(1);
    expect(bal(bdb, cid)).toBe(300);
    expect(bdb.payments[0].entryId).toBe(bdb.entries[0].id); // numeric link rebuilt from the uuid
    expect(A.engine.status().pending).toBe(0); // own echo does not count as a change
  });

  it("works offline, keeps the changes, uploads when back online", async () => {
    const s = fakeServer(),
      A = device(s);
    s.setDown(true);
    const cid = A.addCustomer("Bashir");
    A.addEntry(cid, 100);
    await A.engine.run();
    expect(A.engine.status().phase).toBe("offline");
    expect(A.engine.status().pending).toBe(2);
    expect(s.rows.size).toBe(0);
    s.setDown(false);
    await A.engine.run();
    expect(s.rows.size).toBe(2);
    expect(A.engine.status().pending).toBe(0);
  });

  it("two devices using the same number get separate records", async () => {
    const s = fakeServer(),
      A = device(s),
      B = device(s);
    A.addEntry(A.addCustomer("X"), 10);
    B.addEntry(B.addCustomer("Y"), 20);
    await A.engine.run();
    await B.engine.run();
    await A.engine.run();
    for (const d of [A, B]) {
      const ids = d.getDb().entries.map((x) => x.id);
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(2);
    }
  });

  it("edits travel, and a local unsent edit is never overwritten by a pull", async () => {
    const s = fakeServer(),
      A = device(s),
      B = device(s);
    const cid = A.addCustomer("Ali");
    await A.engine.run();
    await B.engine.run();
    A.upd((d) => {
      d.customers[0].name = "Ali Raza";
      return d;
    });
    await A.engine.run();
    await B.engine.run();
    expect(B.getDb().customers[0].name).toBe("Ali Raza");
    B.upd((d) => {
      d.customers[0].phone = "0300";
      return d;
    }); // not synced yet
    A.upd((d) => {
      d.customers[0].address = "Skardu";
      return d;
    });
    await A.engine.run();
    await B.engine.run(); // pushes its phone, then pulls
    expect(B.getDb().customers[0].phone).toBe("0300");
    expect(B.getDb().customers.find((c) => c.cid === cid).name).toBe("Ali Raza");
  });

  it("server refusal (duplicate CNIC) is reported, not retried forever", async () => {
    const s = fakeServer(),
      A = device(s),
      B = device(s);
    A.addCustomer("Ali", "36302-1234567-1");
    B.addCustomer("Ali again", "36302-1234567-1");
    await A.engine.run();
    await B.engine.run();
    expect(B.engine.status().problems.map((p) => p.reason)).toEqual(["duplicate"]);
    expect(s.rows.size).toBe(1);
    expect(
      await (async () => {
        await B.engine.run();
        return B.engine.status().pending;
      })(),
    ).toBe(0);
  });
});
