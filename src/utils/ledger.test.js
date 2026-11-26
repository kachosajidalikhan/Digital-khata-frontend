import { describe, expect, it } from "vitest";
import { bal, buildLedger, customerTx, etot, statementFor } from "./ledger";
import { normalizeDb, validateDb, makeBackup, readBackup } from "./dbSchema";
import { parseMoney, r2 } from "./money";

const mk = (over = {}) =>
  normalizeDb({
    customers: [
      { cid: "A", name: "Ali", opening: 100 },
      { cid: "B", name: "Bashir", opening: 0 },
    ],
    items: [],
    entries: [
      {
        id: 1,
        cid: "A",
        date: "2026-01-01",
        paid: 0,
        lines: [{ name: "Rice", qty: 2, unit: "kg", price: 50 }],
      },
    ],
    payments: [{ id: 2, cid: "A", date: "2026-01-02", amount: 60, method: "Cash" }],
    misc: [],
    ...over,
  });

describe("money", () => {
  it("rounds floating point errors", () => {
    expect(r2(0.1 * 3)).toBe(0.3);
    expect(etot({ lines: [{ qty: 3, price: 0.1 }] })).toBe(0.3);
  });
  it("parses only plain amounts", () => {
    expect(parseMoney("1500.5")).toBe(1500.5);
    for (const bad of ["1e5", "-5", "", "abc", "1.234", "NaN"]) expect(parseMoney(bad)).toBeNaN();
  });
});

describe("balance", () => {
  it("opening + udhaar - payments", () => expect(bal(mk(), "A")).toBe(140));
  it("voided records never count", () => {
    const db = mk();
    db.payments[0].voided = true;
    expect(bal(db, "A")).toBe(200);
  });
  it("return reduces, adjustment increase/decrease", () => {
    const db = mk({
      misc: [
        { id: 3, cid: "A", type: "return", date: "2026-01-03", amount: 30 },
        { id: 4, cid: "A", type: "adjustment", direction: "increase", date: "2026-01-04", amount: 5 },
        { id: 5, cid: "A", type: "udhaar", date: "2026-01-05", amount: 10 },
      ],
    });
    expect(bal(db, "A")).toBe(125);
  });
  it("advance payment gives a negative balance", () =>
    expect(bal(mk({ payments: [{ id: 2, cid: "B", date: "2026-01-02", amount: 500 }] }), "B")).toBe(-500));
  it("payment linked to a purchase reduces its remaining", () => {
    const db = mk({ payments: [{ id: 2, cid: "A", date: "2026-01-02", amount: 40, entryId: 1 }] });
    expect(customerTx(db, "A").find((x) => x.kind === "purchase").remaining).toBe(60);
  });
  it("running balance rows", () =>
    expect(buildLedger(mk(), "A").rows.map((r) => r.balance)).toEqual([200, 140]));
});

describe("statementFor", () => {
  it("opening/closing for a date range", () => {
    const st = statementFor(buildLedger(mk(), "A"), { from: "2026-01-02", to: "2026-01-02" });
    expect(st.openingAt).toBe(200);
    expect(st.closingAt).toBe(140);
    expect(st.totals.payments).toBe(60);
  });
});

describe("database schema", () => {
  it("upgrades old CNIC-keyed data without losing links", () => {
    const db = normalizeDb({
      customers: [{ cnic: "36302-1234567-1", name: "Ali" }],
      items: [],
      entries: [{ id: 1, cnic: "36302-1234567-1", date: "2026-01-01", lines: [] }],
      payments: [],
    });
    const c = db.customers[0];
    expect(c.cnicNo).toBe("36302-1234567-1");
    expect(db.entries[0].cid).toBe(c.cid);
    expect(db.entries[0].cnic).toBeUndefined();
    expect(normalizeDb(structuredClone(db)).customers[0].cid).toBe(c.cid); // safe to run twice
  });
  it("rejects broken files", () => {
    expect(validateDb(null)).not.toBeNull();
    expect(
      validateDb({ customers: [], items: [], entries: [{ cid: "A", date: "x", lines: "no" }], payments: [] }),
    ).toBe("badEntry");
    expect(
      validateDb({
        customers: [],
        items: [],
        entries: [],
        payments: [{ cid: "A", date: "x", amount: "abc" }],
      }),
    ).toBe("badPayment");
    expect(validateDb({ ...mk(), version: 99 })).toBe("tooNew");
    expect(validateDb(mk())).toBeNull();
  });
  it("backup round trip + tamper detection", async () => {
    const text = await makeBackup(mk());
    expect((await readBackup(text)).customers).toHaveLength(2);
    const tampered = JSON.parse(text);
    tampered.db.payments[0].amount = 1;
    await expect(readBackup(JSON.stringify(tampered))).rejects.toThrow("checksum");
    await expect(readBackup("not json")).rejects.toThrow("notJson");
  });
});
