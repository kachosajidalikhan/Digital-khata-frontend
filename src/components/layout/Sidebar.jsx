import { useEffect, useRef } from "react";
import { BarChart3, BookOpen, Store, LayoutDashboard, LogOut, Package, Users, Wallet } from "lucide-react";
import { useI18n } from "../../i18n";
import { cx } from "../../utils/formatting";
import { LanguageSwitcher } from "../common/LanguageSwitcher";
import { ThemeToggle } from "../common/ThemeToggle";

export const NAV = [
  ["dash", "nav.dashboard", LayoutDashboard],
  ["cust", "nav.customers", Users],
  ["items", "nav.items", Package],
  ["khata", "nav.khata", BookOpen],
  ["pay", "nav.payments", Wallet],
  ["rep", "nav.reports", BarChart3],
];

const iconBtn =
  "grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-emerald-100 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60";

export function Sidebar({ page, setPage, shopName, onLogout }) {
  const { t } = useI18n();
  const navRef = useRef(null);

  // Mobile: the selected tab is always scrolled into view (centered)
  useEffect(() => {
    navRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [page]);

  return (
    <aside className="flex shrink-0 flex-col bg-gradient-to-b from-emerald-900 to-emerald-950 p-3 text-emerald-50 md:sticky md:top-0 md:h-screen md:w-64 md:overflow-hidden md:p-5">
      {/* Header: shop name is the logo */}
      <div className="flex shrink-0 items-center gap-3 pb-3 md:mb-4 md:border-b md:border-white/10 md:pb-4">
        <div className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400 text-emerald-950 shadow-md md:grid">
          <Store size={24} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="shop-logo6 line-clamp-2 break-words uppercase text-amber-300" title={shopName}>
            {shopName || t("app.name")}
          </p>
          <div className="mt-0.5 truncate font-mono text-[10px] text-emerald-100/80">{t("app.tagline")}</div>
        </div>

        {/* Mobile only: language + theme + logout at the end side */}
        <div className="flex items-center gap-1.5 md:hidden">
          <LanguageSwitcher tone="dark" vertical />
          <div className="flex flex-col gap-1.5">
            <ThemeToggle />
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label={t("common.logout")}
                title={t("common.logout")}
                className={iconBtn}
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Menu: swipe row on mobile, scrolling list on desktop (footer stays pinned) */}
      <nav
        ref={navRef}
        aria-label="Main"
        className="nav-scroll -mx-3 flex snap-x gap-1.5 overflow-x-auto px-3 pb-1 md:mx-0 md:min-h-0 md:flex-1 md:snap-none md:flex-col md:gap-1 md:overflow-y-auto md:overflow-x-hidden md:px-0 md:pb-0 md:pe-1"
      >
        {NAV.map(([k, label, Icon]) => {
          const on = page === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setPage(k)}
              aria-current={on ? "page" : undefined}
              className={cx(
                "group relative flex shrink-0 snap-center items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-start text-sm font-medium uppercase transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 md:w-full md:snap-none md:gap-3 md:px-3",
                on
                  ? "bg-white/15 text-white shadow-inner ring-1 ring-white/10 before:absolute before:inset-y-2 before:start-0 before:hidden before:w-1 before:rounded-full before:bg-amber-300 md:before:block"
                  : "text-emerald-200 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon
                size={18}
                className={cx(
                  "shrink-0 transition",
                  on ? "text-amber-300" : "text-emerald-300/80 group-hover:text-emerald-100",
                )}
              />
              {t(label)}
            </button>
          );
        })}
      </nav>

      {/* Desktop footer (always visible, never scrolls away) */}
      <div className="hidden shrink-0 md:mt-4 md:block md:border-t md:border-white/10 md:pt-4">
        <div className="mb-1.5 text-xs text-emerald-300">{t("lang.label")}</div>
        <LanguageSwitcher tone="dark" />

        <div className="mt-3 flex items-center justify-between gap-2">
          {onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
            >
              <LogOut size={14} />
              {t("common.logout")}
            </button>
          ) : (
            <span />
          )}
          <ThemeToggle />
        </div>

        <p className="mt-4 text-center text-[10px] leading-tight text-emerald-300/50">
          Developed &amp; Designed By
          <br />
          <span className="font-bold">OrientSoft Solution Skardu Branch</span>
        </p>
      </div>
    </aside>
  );
}