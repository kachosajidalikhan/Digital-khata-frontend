import { useState } from "react";
import { Users, BookOpen, Wallet, Plus, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "../../components/common/Button";
import { Card } from "../../components/common/Card";
import { DataTable, Td } from "../../components/common/DataTable";
import { Ltr } from "../../components/common/Ltr";
import { DocButtons } from "../../components/documents/DocButtons";
import { PageHeader } from "../../components/layout/PageHeader";
import { useToday } from "../../hooks/useToday";
import { useI18n } from "../../i18n";
import { allTx, buildReportDoc, typeLabel } from "../../services/documents/builders";
import { bal } from "../../utils/calculations";
import { cx, fmtNum, rs } from "../../utils/formatting";
import { KIND_TONE } from "../ledger/TransactionDetail";

const PERIODS = [
  ["day", "dashboard.daily", "dashboard.periodDay"],
  ["month", "dashboard.monthly", "dashboard.periodMonth"],
  ["year", "dashboard.yearly", "dashboard.periodYear"],
];

export function Dashboard({ db, setPage, go }) {
  const { t } = useI18n();
  const day = useToday();
  const [period, setPeriod] = useState("day");
  const [anchor, setAnchor] = useState(null); // null = aaj (raat 12 baje khud aage barh jata hai)

  const base = anchor || day;
  const cut = (d) => (period === "day" ? d : period === "month" ? d.slice(0, 7) : d.slice(0, 4));
  const prefix = cut(base);
  const isCurrent = prefix === cut(day);
  // aaj/is mahine/is saal ya chuni hui tareekh khud dikhao
  const periodName = isCurrent ? t(PERIODS.find(([k]) => k === period)[2]) : prefix;

  const act = db.customers.filter((c) => !c.arch);
  const owe = act.reduce((a, c) => a + Math.max(0, bal(db, c.cid)), 0);
  const tx = allTx(db).filter((r) => !r.voided);
  const years = [...new Set([...tx.map((r) => r.date.slice(0, 4)), day.slice(0, 4)])].sort().reverse();
  const pick =
    "rounded-xl border border-slate-200 bg-surface px-3 py-1.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100";
  const inPeriod = tx.filter((r) => r.date.startsWith(prefix));
  const newU = inPeriod.reduce((a, r) => a + r.udhaar, 0);
  const rec = inPeriod.reduce((a, r) => a + r.payment, 0);
  const recent = inPeriod.slice(period === "day" ? -8 : -20).reverse();
  const stats = [
    [t("dashboard.totalCustomers"), act.length, Users, "bg-sky-50 text-sky-600"],
    [t("dashboard.receivable"), rs(owe), ArrowUpRight, "bg-rose-50 text-rose-600"],
    [`${t("dashboard.credit")} (${periodName})`, rs(newU), BookOpen, "bg-amber-50 text-amber-600"],
    [`${t("dashboard.paymentsIn")} (${periodName})`, rs(rec), ArrowDownLeft, "bg-emerald-50 text-emerald-600"],
  ];
  return (
    <>
      <PageHeader
        action={
          <DocButtons build={() => buildReportDoc(db, "summary")} filename={`dashboard-summary-${day}.pdf`} />
        }
      >
        {t("nav.dashboard")}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
          {PERIODS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={period === k}
              onClick={() => setPeriod(k)}
              className={cx(
                "rounded-lg px-3.5 py-1.5 transition",
                period === k ? "bg-white text-emerald-800 shadow-sm" : "text-slate-600 hover:bg-white/70",
              )}
            >
              {t(label)}
            </button>
          ))}
        </div>

        {period === "day" && (
          <input
            type="date"
            dir="ltr"
            value={base}
            max={day}
            onChange={(e) => e.target.value && setAnchor(e.target.value)}
            className={pick}
          />
        )}
        {period === "month" && (
          <input
            type="month"
            dir="ltr"
            value={base.slice(0, 7)}
            max={day.slice(0, 7)}
            onChange={(e) => e.target.value && setAnchor(`${e.target.value}-01`)}
            className={pick}
          />
        )}
        {period === "year" && (
          <select value={base.slice(0, 4)} onChange={(e) => setAnchor(`${e.target.value}-01-01`)} className={pick}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
        {anchor && (
          <button
            type="button"
            onClick={() => setAnchor(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            {t("dashboard.backToToday")}
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([l, v, Icon, tone]) => (
          <Card key={l} className="flex items-center gap-4">
            <div className={cx("grid h-12 w-12 shrink-0 place-items-center rounded-xl", tone)}>
              <Icon size={22} />
            </div>
            <div>
              <div className="text-xs text-slate-500">{l}</div>
              <div className="text-xl font-bold tabular-nums">{v}</div>
            </div>
          </Card>
        ))}
      </div>
      <div className="my-5 flex flex-wrap gap-3">
        <Button onClick={() => setPage("cust")}>
          <Plus size={16} />
          {t("dashboard.addCustomer")}
        </Button>
        <Button onClick={() => setPage("khata")}>
          <BookOpen size={16} />
          {t("dashboard.newEntry")}
        </Button>
        <Button v="o" onClick={() => setPage("pay")}>
          <Wallet size={16} />
          {t("dashboard.receivePayment")}
        </Button>
      </div>
      <Card>
        <h2 className="mb-2 font-semibold">
          {t("dashboard.recent")} ({periodName})
        </h2>
        <DataTable
          head={[t("common.date"), t("common.customer"), t("dashboard.type"), t("common.amount")]}
          right={[3]}
        >
          {recent.map((r) => (
            <tr key={r.key}>
              <Td>
                <Ltr>{r.date}</Ltr>
              </Td>
              <Td>
                <button
                  type="button"
                  onClick={() => go("ledger", { cid: r.cid })}
                  className="font-medium text-emerald-700 hover:underline"
                >
                  <bdi>{r.customer}</bdi>
                </button>
              </Td>
              <Td>
                <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-semibold", KIND_TONE[r.kind])}>
                  {typeLabel(r.kind)}
                </span>
              </Td>
              <Td r className={r.kind === "payment" ? "text-emerald-600" : ""}>
                {r.kind === "payment" || r.kind === "return" ? "−" : ""}
                {fmtNum(r.kind === "adjustment" ? Math.abs(r.adj) : r.total)}
              </Td>
            </tr>
          ))}
        </DataTable>
      </Card>
    </>
  );
}