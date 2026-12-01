import { BarChart3, BookOpen, Store, LayoutDashboard, LogOut, Package, Users, Wallet } from "lucide-react";
import { useI18n } from "../../i18n";
import { cx } from "../../utils/formatting";
import { LanguageSwitcher } from "../common/LanguageSwitcher";

export const NAV = [
  ["dash", "nav.dashboard", LayoutDashboard],
  ["cust", "nav.customers", Users],
  ["items", "nav.items", Package],
  ["khata", "nav.khata", BookOpen],
  ["pay", "nav.payments", Wallet],
  ["rep", "nav.reports", BarChart3],
];

export function Sidebar({ page, setPage, shopName, onLogout }) {
  const { t } = useI18n();
  return (
    <aside className="flex shrink-0 flex-col bg-gradient-to-b from-emerald-900 to-emerald-950 p-3 text-emerald-50 md:sticky md:top-0 md:h-screen md:w-64 md:p-5">
      {/* <div className="py-2 md:mb-6 flex justify-center items-center "> */}
      <div className="flex items-center gap-2 py-3 md:mb-6 md:py-4">
        <div className="grid md:flex hidden h-10 w-12 justify-center place-items-center rounded-xl bg-amber-400 text-emerald-950 md:w-16">
          <Store size={26} />
        </div>

        {/* flex-1 + min-w-0 + truncate: naam lamba ho to ... ban jaye, controls ko dhakka na de */}
        <p className="shop-logo6 md:w-60 uppercase text-amber-300 md:mt-2" title={shopName}>
          {shopName || t("app.name")}
        <div className="text-[10px] shop-logo text-white">{t("app.tagline")}</div>
        </p>

        {/* sirf mobile: shop name ke opposite side (end) par */}
        <div className="ms-auto flex flex-col items-center gap-1.5 md:hidden">
          <LanguageSwitcher tone="dark" vertical />
          {onLogout && (
            <button
              onClick={onLogout}
              aria-label={t("common.logout")}
              title={t("common.logout")}
              className="grid h-9 w-full place-items-center rounded-lg bg-white/10 text-emerald-100 hover:bg-white/20"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>

      {/* </div> */}
      <nav className="flex gap-1 overflow-x-auto md:flex-col">
        {NAV.map(([k, label, Icon]) => (
          <button
            key={k}
            onClick={() => setPage(k)}
            className={cx(
              "flex items-center gap-3 uppercase whitespace-nowrap rounded-xl px-3 py-2.5 text-start text-sm font-medium transition",
              page === k ? "bg-white/15 text-white shadow-inner" : "text-emerald-200 hover:bg-white/10",
            )}
          >
            <Icon size={18} className={page === k ? "text-amber-300" : ""} />
            {t(label)}
          </button>
        ))}
      </nav>


      <div className="mt-3 space-y-3 md:block hidden border-t border-white/10 px-2 pt-3 md:mt-auto">
        <div>
          <div className="mb-1.5 text-xs text-emerald-300">{t("lang.label")}</div>
          <LanguageSwitcher tone="dark" />
        </div>
        {(onLogout) && (
          <div className="flex items-center justify-between gap-2">
            {onLogout && (
              <button
                onClick={onLogout}
                className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-white/10"
              >
                <LogOut size={14} />
                {t("common.logout")}
              </button>
            )}
          </div>
        )}
      </div>




      <p className="text-[10px] md:block hidden opacity-40 text-green-400">
        Developed By: <br />
        OrientSoft Solution Skardu Branch
      </p>
    </aside >
  );
}
