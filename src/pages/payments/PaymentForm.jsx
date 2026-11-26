import { useRef, useState } from "react";
import { Button } from "../../components/common/Button";
import { Card } from "../../components/common/Card";
import { Input, Select } from "../../components/common/Field";
import { METHODS } from "../../constants";
import { useI18n } from "../../i18n";
import { methodLabel } from "../../utils/labels";
import { bal, customerTx, findTx } from "../../utils/ledger";
import { rs, today } from "../../utils/formatting";
import { uid } from "../../utils/id";
import { parseMoney, r2 } from "../../utils/money";
import { stamp } from "../../utils/transactions";

export function PaymentForm({ db, upd, toast, onSaved, prefillCid }) {
  const { t, dir } = useI18n();
  const act = db.customers.filter((c) => !c.arch);
  const [f, setF] = useState({
    cid: prefillCid && act.some((c) => c.cid === prefillCid) ? prefillCid : act[0]?.cid || "",
    amount: "",
    method: "Cash",
    date: today(),
    note: "",
    entryId: "",
  });
  const [err, setErr] = useState(null); // { key, params }
  const saveKey = useRef(uid()); // same key = same save, so a double click cannot add it twice
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const b = f.cid ? bal(db, f.cid) : 0;
  // purchases of this customer that still have an unpaid remainder (a payment can be applied to one of them)
  const open_ = f.cid
    ? customerTx(db, f.cid).filter((x) => x.kind === "purchase" && !x.voided && x.remaining > 0)
    : [];
  const target = open_.find((x) => String(x.id) === String(f.entryId));
  const typed = parseMoney(f.amount);
  const advance = typed > 0 && typed > Math.max(0, b) && !target;

  const save = () => {
    if (!f.cid) return setErr({ key: "payments.errSelectCustomer" });
    if (!(typed > 0)) return setErr({ key: "common.errMoney" });
    if (target && typed > target.remaining)
      return setErr({ key: "payments.errTooMuchTx", params: { remaining: rs(target.remaining) } });
    // Paying more than the balance is allowed (advance payment): the balance simply goes negative.
    const draft = {
      uid: saveKey.current,
      cid: f.cid,
      date: f.date,
      amount: typed,
      method: f.method,
      note: f.note,
      ...(target ? { entryId: target.id } : {}),
    };
    let id = null;
    const next = upd((d) => {
      if (!d.payments.some((p) => p.uid === draft.uid)) {
        id = d.nid++;
        d.payments.push(stamp({ ...draft, id }));
      }
      return d;
    });
    if (id === null) return; // already saved
    saveKey.current = uid();
    setF((s) => ({ ...s, amount: "", note: "", entryId: "" }));
    setErr(null);
    toast(t("payments.toastSaved"));
    onSaved(findTx(next, draft.cid, `p${id}`), next);
  };
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          label={t("common.customer")}
          value={f.cid}
          onChange={(e) => setF((s) => ({ ...s, cid: e.target.value, entryId: "" }))}
        >
          {act.map((c) => (
            <option key={c.cid} value={c.cid}>
              {t("payments.customerOption", { name: c.name, amount: rs(bal(db, c.cid)) })}
            </option>
          ))}
        </Select>
        <Input
          label={t("common.amount")}
          inputMode="decimal"
          placeholder="0"
          value={f.amount}
          onChange={(e) => set("amount", e.target.value)}
        />
        <Select label={t("common.method")} value={f.method} onChange={(e) => set("method", e.target.value)}>
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {methodLabel(m)}
            </option>
          ))}
        </Select>
        <Input
          label={t("common.date")}
          type="date"
          value={f.date}
          onChange={(e) => set("date", e.target.value)}
        />
        <Select
          label={t("payments.againstTx")}
          value={f.entryId}
          onChange={(e) => set("entryId", e.target.value)}
        >
          <option value="">{t("payments.generalPayment")}</option>
          {open_.map((x) => (
            <option
              key={x.id}
              value={x.id}
            >{`${x.ref} · ${x.date} · ${t("ledger.remaining")} ${rs(x.remaining)}`}</option>
          ))}
        </Select>
        <Input label={t("common.note")} value={f.note} onChange={(e) => set("note", e.target.value)} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
        <div className="text-sm text-slate-500">
          {t("payments.currentBalance")}: <b className="text-rose-600">{rs(b)}</b>
          {typed > 0 && (
            <>
              {" "}
              {dir === "rtl" ? "←" : "→"} {t("payments.afterPayment")}:{" "}
              <b className="text-emerald-600">{rs(r2(b - typed))}</b>
            </>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            v="o"
            onClick={() => set("amount", String(Math.max(0, target ? Math.min(b, target.remaining) : b)))}
          >
            {t("payments.fullAmount")}
          </Button>
          <Button onClick={save}>{t("payments.save")}</Button>
        </div>
      </div>
      {advance && (
        <p className="mt-2 text-sm text-amber-600">
          {t("payments.advanceNote", { extra: rs(r2(typed - Math.max(0, b))) })}
        </p>
      )}
      {err && <p className="mt-2 text-sm text-rose-600">{t(err.key, err.params)}</p>}
    </Card>
  );
}
