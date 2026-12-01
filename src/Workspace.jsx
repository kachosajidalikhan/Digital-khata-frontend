import { useState,useEffect } from "react";
import { ConfirmBox } from "./components/common/ConfirmBox";
import { SyncBadge } from "./components/common/SyncBadge";
import { useSync } from "./hooks/useSync";
import { Login } from "./pages/auth/Login";
import { LOCAL_MODE } from "./services/mode";
import { clearSession, serverLogout } from "./services/sync/api";
import { Modal } from "./components/common/Modal";
import { Toast } from "./components/common/Toast";
import { MainLayout } from "./components/layout/MainLayout";
import { AppContext } from "./context/AppContext";
import { useKhata } from "./hooks/useKhata";
import { useModal } from "./hooks/useModal";
import { useToast } from "./hooks/useToast";
import { apiErrorText, hasKey, useI18n } from "./i18n";
import { Customers } from "./pages/customers/Customers";
import { Dashboard } from "./pages/dashboard/Dashboard";
import { Items } from "./pages/items/Items";
import { CustomerLedger } from "./pages/ledger/CustomerLedger";
import { Khata } from "./pages/khata/Khata";
import { Payments } from "./pages/payments/Payments";
import { Reports } from "./pages/reports/Reports";
import { setShopFallback } from "./services/documents/builders";

const PAGES = {
  dash: Dashboard,
  cust: Customers,
  ledger: CustomerLedger,
  items: Items,
  khata: Khata,
  pay: Payments,
  rep: Reports,
};

export function Workspace({ session, onSession }) {
  const { t } = useI18n();
  const { db, setDb, upd, getDb, loadError, saveError } = useKhata();
  const sync = useSync({ db, upd, setDb, getDb, session });
  const [page, setPage] = useState("dash");
  const [params, setParams] = useState({}); // e.g. { cid } for the customer ledger or a preselected customer
  const go = (p, pr = {}) => {
    setPage(p);
    setParams(pr);
  };
  setShopFallback(session.shopName);
  const { message, toast } = useToast();
  const { modal, open, close } = useModal();
  const Page = PAGES[page];

  useEffect(() => {
    if (sync.status.phase !== "disabled") return;
    clearSession();
    sessionStorage.setItem("khata-notice", "account_disabled");
    onSession(null); // session nahi to app seedha Login screen par chali jati hai
  }, [sync.status.phase]);

  if (loadError) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 p-6 text-center">
        <div>
          <p className="text-lg font-semibold text-rose-600">{t("sys.loadFailed")}</p>
          <p className="mt-1 text-sm text-slate-500">{apiErrorText(loadError)}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              {t("common.retry")}
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!db)
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 text-slate-500">
        {t("common.loading")}
      </div>
    );

  const saveBanner = saveError && t("sys.saveFailed", { reason: apiErrorText(saveError) });

  const doLogout = async () => {
    close();
    await serverLogout();
    clearSession();
    onSession(null);
  };
  const logout = LOCAL_MODE
    ? undefined
    : () =>
      sync.status.pending > 0
        ? open(
          <ConfirmBox
            message={t("sync.logoutPending", { n: sync.status.pending })}
            confirmLabel={t("common.logout")}
            close={close}
            onConfirm={doLogout}
          />,
        )
        : doLogout();
  const badgeClick = () => {
    const ph = sync.status.phase;
    if (ph === "authExpired" || ph === "loggedOut")
      return open(
        <Login
          compact
          onDone={(s) => {
            onSession(s);
            close();
            sync.run();
          }}
        />,
      );
    if (sync.status.problems.length) return open(<SyncProblems problems={sync.status.problems} t={t} />);
    sync.run();
  };
  const ctx = { db, upd, toast, open, close, go, getDb, sync };
  return (
    <AppContext.Provider value={ctx}>
      <MainLayout
        page={page === "ledger" ? "cust" : page}
        setPage={(p) => go(p)}
        shopName={session.shopName || db.settings.shopName}
        onLogout={logout}
      >
        <Page
          db={db}
          setDb={setDb}
          upd={upd}
          setPage={go}
          go={go}
          params={params}
          toast={toast}
          open={open}
          close={close}
        />
      </MainLayout>
      {saveBanner && (
        <div
          role="alert"
          className="fixed inset-x-0 top-0 z-50 bg-rose-600 px-4 py-2 text-center text-sm font-medium text-white"
        >
          {saveBanner}
        </div>
      )}
      {modal && (
        <Modal wide={modal.wide} onClose={close}>
          {modal.node}
        </Modal>
      )}
      <Toast message={message} />
      <SyncBadge status={sync.status} onClick={badgeClick} />
    </AppContext.Provider>
  );
}

function SyncProblems({ problems, t }) {
  return (
    <>
      <h2 className="mb-2 pe-6 text-lg font-bold">{t("sync.problemsTitle")}</h2>
      <p className="mb-3 text-sm text-slate-500">{t("sync.problemsNote")}</p>
      <ul className="space-y-1.5 text-sm">
        {problems.map((p) => (
          <li key={p.key} className="rounded-lg bg-amber-50 px-3 py-2">
            <b>
              <bdi>{p.name || p.collection}</bdi>
            </b>{" "}
            —{" "}
            {hasKey(`sync.reason.${String(p.reason).split(":")[0]}`)
              ? t(`sync.reason.${String(p.reason).split(":")[0]}`)
              : p.reason}
          </li>
        ))}
      </ul>
    </>
  );
}
