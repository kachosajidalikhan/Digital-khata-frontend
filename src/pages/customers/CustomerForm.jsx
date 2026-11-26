import { useState } from "react";
import { Button } from "../../components/common/Button";
import { Input } from "../../components/common/Field";
import { useI18n } from "../../i18n";
import { fmtCnic } from "../../utils/formatting";
import { applyChanges, stamp } from "../../utils/transactions";
import { uid } from "../../utils/id";
import { parseMoney } from "../../utils/money";
import { isValidCnic } from "../../utils/validation";

export function CustomerForm({ db, init, upd, close, toast, onSaved }) {
  const { t } = useI18n();
  const [f, setF] = useState(
    init
      ? { ...init, cnicNo: init.cnicNo || "" }
      : { cnicNo: "", name: "", phone: "", address: "", opening: 0},
  );
  const [err, setErr] = useState(null); // { key, params }
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
 
  const save = () => {
    if (f.cnicNo && !isValidCnic(f.cnicNo)) return setErr({ key: "customers.errCnicInvalid" });
    const clash = f.cnicNo && db.customers.find((c) => c.cnicNo === f.cnicNo && c.cid !== init?.cid);
    if (clash) return setErr({ key: "customers.errCnicExists", params: { name: clash.name } });
    if (!f.name.trim()) return setErr({ key: "customers.errNameRequired" });
    const opening = parseMoney(String(f.opening ?? "").trim() || "0");
    if (Number.isNaN(opening)) return setErr({ key: "common.errMoney" });
    const o = { name: f.name.trim(), phone: f.phone, address: f.address, opening, cnicNo: f.cnicNo };
    let cid = init?.cid;
    upd((d) => {
      if (init) {
        const rec = d.customers.find((c) => c.cid === init.cid);
        applyChanges(rec, o, "edit");
      } else {
        cid = uid();
        d.customers.push({ cid, ...o || "", arch: false, ...stamp({}) });
      }
      return d;
    });
    close();
    toast(t("customers.saved"));
    if (onSaved) onSaved(cid);
  };
  return (
    <>
      <h2 className="mb-4 pe-6 text-lg font-bold">
        {init ? t("customers.editTitle") : t("customers.newTitle")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label={t("customers.cnicLabel")}
          dir="ltr"
          placeholder="12345-1234567-1"
          inputMode="numeric"
          value={f.cnicNo}
          onChange={(e) => set("cnicNo", fmtCnic(e.target.value))}
        />
        <Input label={t("common.name")} value={f.name} onChange={(e) => set("name", e.target.value)} />
        <Input
          label={t("common.phone")}
          dir="ltr"
          value={f.phone}
          onChange={(e) => set("phone", e.target.value)}
        />
        <Input
          label={t("customers.opening")}
          inputMode="decimal"
          value={f.opening}
          onChange={(e) => set("opening", e.target.value)}
        />
        <div className="sm:col-span-2">
          <Input
            label={t("common.address")}
            value={f.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </div>
      </div>
      {init && <p className="mt-2 text-xs text-slate-400">{t("customers.editKept")}</p>}
      {err && <p className="mt-3 text-sm text-rose-600">{t(err.key, err.params)}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button v="g" onClick={close}>
          {t("common.cancel")}
        </Button>
        <Button onClick={save}>{t("common.save")}</Button>
      </div>
    </>
  );
}
