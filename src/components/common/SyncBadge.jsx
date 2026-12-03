import { AlertTriangle, Cloud, CloudOff, Loader2, LogIn } from "lucide-react";
import { useI18n } from "../../i18n";
import { cx } from "../../utils/formatting";

// Small pill (bottom corner) that always shows whether the data is safely on the server.
export function SyncBadge({ status, onClick }) {
  const { t } = useI18n();
  if (status.phase === "local" || status.phase === "idle") return null;
  const map = {
    synced: [Cloud, t("sync.synced"), "bg-emerald-600"],
    syncing: [Loader2, t("sync.syncing"), "bg-[#334155]"],
    offline: [CloudOff, t("sync.offline", { n: status.pending }), "bg-[#334155]"],
    authExpired: [LogIn, t("sync.loginToSync"), "bg-amber-600"],
    loggedOut: [LogIn, t("sync.loginToSync"), "bg-amber-600"],
    error: [AlertTriangle, t("sync.error"), "bg-rose-600"],
  };
  const showProblems = status.problems.length > 0 && status.phase === "synced";
  const [Icon, text, tone] = showProblems
    ? [AlertTriangle, t("sync.problems", { n: status.problems.length }), "bg-amber-600"]
    : map[status.phase] || map.error;
  return (
    <button
      type="button"
      onClick={onClick}
      title={status.error || ""}
      className={cx(
        "fixed bottom-4 end-4 z-30 flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-white shadow-lg",
        tone,
      )}
    >
      <Icon size={15} className={status.phase === "syncing" ? "animate-spin" : ""} />
      {text}
      {status.pending > 0 && status.phase === "synced" && (
        <span>· {t("sync.pending", { n: status.pending })}</span>
      )}
    </button>
  );
}
