import { useRef, useState } from "react";
import { Plus, Printer, Save, Trash2, UserPlus } from "lucide-react";
import { Button } from "../../components/common/Button";
import { Card } from "../../components/common/Card";
import { Input, Select, field } from "../../components/common/Field";
import { DocButtons } from "../../components/documents/DocButtons";
import { DocumentPreview } from "../../components/documents/DocumentPreview";
import { METHODS, UNITS } from "../../constants";
import { getLang, useI18n } from "../../i18n";
import { buildReceiptDoc } from "../../services/documents/builders";
import { printDoc } from "../../services/documents/exportDoc";
import { toHtml } from "../../services/documents/html";
import { cx, fmtNum, rs, today } from "../../utils/formatting";
import { unitLabel, methodLabel } from "../../utils/labels";
import { uid } from "../../utils/id";
import { etot, findTx } from "../../utils/ledger";
import { parseMoney, r2 } from "../../utils/money";
import { stamp } from "../../utils/transactions";
import { LINE_FIELD_KEYS, lineMissing, lineTouched } from "../../utils/validation";
import { CustomerForm } from "../customers/CustomerForm";

const blank = () => ({ k: uid(), name: "", qty: 1, unit: "kg", price: 0 }); // k = stable row key (not saved)
export function KhataEntryForm({ db, upd, open, close, toast, prefillCid }) {
  const { t } = useI18n();
  const act = db.customers.filter((c) => !c.arch);
  const [cn, setCn] = useState(
      prefillCid && act.some((c) => c.cid === prefillCid) ? prefillCid : act[0]?.cid || "",
    ),
    [date, setDate] = useState(today()),
    [note, setNote] = useState("");
  const [lines, setLines] = useState([blank()]),
    [err, setErr] = useState(null),
    [tried, setTried] = useState(false); // err: { key, params }
  const [paid, setPaid] = useState(""),
    [paidMethod, setPaidMethod] = useState("Cash");
  const saveKey = useRef(uid()); // same key = same save, so a double click cannot add it twice
  const total = etot({ lines });
  const setLine = (i, patch) => setLines((L) => L.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pick = (i, name) => {
    const it = db.items.find((x) => x.on && x.name === name);
    setLine(i, it ? { name, unit: it.unit, price: it.price } : { name });
  };
  const isNewItem = (name) =>
    name.trim() && !db.items.some((x) => x.name.toLowerCase() === name.trim().toLowerCase());
  const addCustomer = () =>
    open(<CustomerForm db={db} upd={upd} close={close} toast={toast} onSaved={setCn} />);
  const commit = (draft, print) => {
    const fresh = new Set(draft.lines.filter((l) => isNewItem(l.name)).map((l) => l.name.toLowerCase())).size;
    let id = null;
    const next = upd((d) => {
      if (d.entries.some((x) => x.uid === draft.uid)) return d; // already saved
      id = d.nid++; // id is taken from the latest data, at the moment of saving
      d.entries.push({ ...draft, id });
      draft.lines.forEach((l) => {
        if (!d.items.some((x) => x.name.toLowerCase() === l.name.toLowerCase()))
          d.items.push({
            id: d.nid++,
            uid: uid(),
            name: l.name,
            unit: l.unit || "piece",
            price: l.price || 0,
            on: true,
          });
      });
      return d;
    });
    close();
    if (id === null) return;
    saveKey.current = uid();
    setLines([blank()]);
    setNote("");
    setPaid("");
    setErr(null);
    setTried(false);
    toast(fresh ? t("khata.toastSavedItems", { count: fresh }) : t("khata.toastSaved"));
    if (print) printDoc(buildReceiptDoc(next, findTx(next, draft.cid, `e${id}`)));
  };
  const flag = (l, k) =>
    tried && lineTouched(l) && lineMissing(l).includes(k) ? "border-rose-400 ring-2 ring-rose-100" : "";
  const review = () => {
    if (!cn) return setErr({ key: "khata.errCustomerFirst" });
    const used = lines.map((l, i) => ({ l, i })).filter(({ l }) => lineTouched(l));
    if (!used.length) return setErr({ key: "khata.errAtLeastOne" });
    setTried(true);
    const bad = used.find(({ l }) => lineMissing(l).length);
    if (bad)
      return setErr({
        key: "khata.errLine",
        params: {
          n: bad.i + 1,
          fields: lineMissing(bad.l)
            .map((k) => t(LINE_FIELD_KEYS[k]))
            .join(getLang() === "ur" ? "، " : ", "),
        },
      });
    const paidNum = paid.trim() ? parseMoney(paid) : 0;
    if (Number.isNaN(paidNum)) return setErr({ key: "common.errMoney" });
    if (paidNum > total) return setErr({ key: "khata.errPaidTooMuch" });
    setTried(false);
    setErr(null);
    const L = used.map(({ l }) => l);
    // draft has no id yet: the real id is taken when saved. The preview shows the next free number.
    const draft = stamp({
      uid: saveKey.current,
      kind: "purchase",
      cid: cn,
      date,
      note,
      paid: paidNum,
      paidMethod: paidNum > 0 ? paidMethod : "",
      lines: L.map(({ k: _k, ...l }) => ({ ...l, name: l.name.trim(), qty: +l.qty, price: +l.price })),
    });
    const preview = { ...db, entries: [...db.entries, { ...draft, id: db.nid }] };
    const doc = buildReceiptDoc(preview, findTx(preview, cn, `e${db.nid}`));
    open(
      <DocumentPreview
        html={toHtml(doc)}
        extra={
          <>
            <Button onClick={() => commit(draft, false)}>
              <Save size={16} />
              {t("khata.saveBtn")}
            </Button>
            <Button onClick={() => commit(draft, true)}>
              <Printer size={16} />
              {t("khata.saveAndPrint")}
            </Button>
            <Button v="g" onClick={close}>
              {t("khata.back")}
            </Button>
            <DocButtons build={() => doc} filename={`receipt-${doc.header[0][1]}.pdf`} />
          </>
        }
      />,
      true,
    );
  };
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Select label={t("common.customer")} value={cn} onChange={(e) => setCn(e.target.value)}>
            {act.map((c) => (
              <option key={c.cid} value={c.cid}>
                {c.name}
                {c.cnicNo ? ` (${c.cnicNo})` : c.phone ? ` (${c.phone})` : ""}
              </option>
            ))}
          </Select>
          <button
            type="button"
            onClick={addCustomer}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            <UserPlus size={14} />
            {t("khata.addCustomer")}
          </button>
        </div>
        <Input label={t("common.date")} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Input label={t("khata.noteOptional")} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <datalist id="itemlist">
        {db.items
          .filter((i) => i.on)
          .map((i) => (
            <option key={i.id} value={i.name} />
          ))}
      </datalist>
      <datalist id="units">
        {UNITS.map((u) => (
          <option key={u} value={u} label={unitLabel(u)} />
        ))}
      </datalist>
      <div className="mt-5 space-y-2">
        <div className="hidden grid-cols-[2fr_.8fr_1fr_1fr_1fr_36px] gap-2 px-1 text-xs font-medium text-slate-400 md:grid">
          <span>{t("common.item")}</span>
          <span>{t("common.qty")}</span>
          <span>{t("common.unit")}</span>
          <span>{t("common.rate")}</span>
          <span className="text-end">{t("common.total")}</span>
          <span />
        </div>
        {lines.map((l, i) => (
          <div
            key={l.k}
            className="grid grid-cols-2 items-center gap-2 rounded-xl bg-slate-50 p-2 md:grid-cols-[2fr_.8fr_1fr_1fr_1fr_36px] md:bg-transparent md:p-0"
          >
            <input
              className={cx(field, "mt-0 col-span-2 md:col-span-1", flag(l, "name"))}
              list="itemlist"
              dir={l.name ? "auto" : undefined}
              placeholder={t("khata.itemPlaceholder")}
              aria-label={t("common.item")}
              value={l.name}
              onChange={(e) => pick(i, e.target.value)}
            />
            <input
              className={cx(field, "mt-0", flag(l, "qty"))}
              dir="ltr"
              aria-label={t("common.qty")}
              type="number"
              min="0"
              step="any"
              value={l.qty}
              onChange={(e) => setLine(i, { qty: e.target.value })}
            />
            <input
              className={cx(field, "mt-0", flag(l, "unit"))}
              list="units"
              dir={l.unit ? "auto" : undefined}
              aria-label={t("common.unit")}
              value={l.unit}
              onChange={(e) => setLine(i, { unit: e.target.value })}
            />
            <input
              className={cx(field, "mt-0", flag(l, "price"))}
              dir="ltr"
              aria-label={t("common.rate")}
              type="number"
              min="0"
              step="any"
              value={l.price}
              onChange={(e) => setLine(i, { price: e.target.value })}
            />
            <div className="text-end text-sm font-semibold tabular-nums">{rs(r2(l.qty * l.price))}</div>
            <Button
              v="g"
              className="px-2"
              onClick={() => setLines((L) => (L.length > 1 ? L.filter((_, j) => j !== i) : L))}
              aria-label={t("common.remove")}
              title={t("common.remove")}
            >
              <Trash2 size={16} />
            </Button>
            {isNewItem(l.name) && (
              <p className="col-span-2 text-xs text-emerald-700 md:col-span-6">{t("khata.newItemHint")}</p>
            )}
          </div>
        ))}
      </div>
      <Button v="o" className="mt-3" onClick={() => setLines([...lines, blank()])}>
        <Plus size={16} />
        {t("khata.addItem")}
      </Button>
      <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
        <Input
          label={t("khata.paidNow")}
          inputMode="decimal"
          placeholder="0"
          value={paid}
          onChange={(e) => setPaid(e.target.value)}
        />
        {parseMoney(paid) > 0 && (
          <Select
            label={t("common.method")}
            value={paidMethod}
            onChange={(e) => setPaidMethod(e.target.value)}
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {methodLabel(m)}
              </option>
            ))}
          </Select>
        )}
        <div className="sm:col-span-2 sm:ms-auto">
          <div className="text-xs text-slate-400">{t("khata.totalCredit")}</div>
          <div className="text-3xl font-bold tabular-nums text-amber-600">{rs(total)}</div>
          {parseMoney(paid) > 0 && (
            <div className="text-xs text-slate-500">
              {t("ledger.remaining")}: {fmtNum(Math.max(0, r2(total - (parseMoney(paid) || 0))))}
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Button onClick={review} className="px-6 py-3">
          {t("khata.review")}
        </Button>
      </div>
      {err && <p className="mt-2 text-sm text-rose-600">{t(err.key, err.params)}</p>}
    </Card>
  );
}
