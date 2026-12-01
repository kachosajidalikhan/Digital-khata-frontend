import { useState } from "react";
import { BookOpen, Eye, EyeOff } from "lucide-react";
import { Button } from "../../components/common/Button";
import { Input } from "../../components/common/Field";
import { apiErrorText, useI18n } from "../../i18n";
import * as api from "../../services/sync/api";

// Sign in only. Used as the first screen and (compact) when the session expired.
export function Login({ onDone, compact }) {
  const { t } = useI18n();
  const [f, setF] = useState({ username: api.getSession()?.username || "", password: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const [notice] = useState(() => {
    const n = sessionStorage.getItem("khata-notice");
    sessionStorage.removeItem("khata-notice");
    return n;
  });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const s = await api.login(f.username.trim(), f.password);
      api.setSession(s);
      onDone(s);
    } catch (e2) {
      setErr(e2);
    } finally {
      setBusy(false);
    }
  };
  const form = (
    <form onSubmit={submit} className="space-y-3">
      {!compact && (
        <div className="mb-2 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-amber-400 text-emerald-950">
            <BookOpen size={22} />
          </div>
          <h1 className="text-xl font-bold">{t("app.name")}</h1>
        </div>
      )}
      {compact && <h2 className="pe-6 text-lg font-bold">{t("sync.loginAgain")}</h2>}
      <Input
        label={t("login.username")}
        dir="ltr"
        autoComplete="username"
        value={f.username}
        onChange={(e) => set("username", e.target.value)}
      />
      <Input
        label={t("login.password")}
        dir="ltr"
        type={show ? "text" : "password"}
        autoComplete="current-password"
        value={f.password}
        onChange={(e) => set("password", e.target.value)}
        suffix={
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t("login.hide") : t("login.show")}
            title={show ? t("login.hide") : t("login.show")}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:text-emerald-700"
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
      />
      {notice && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t(`api.${notice}`)}</p>}
      {err && <p className="text-sm text-rose-600">{apiErrorText(err)}</p>}
      <Button type="submit" disabled={busy} className="w-full justify-center">
        {busy ? t("login.busy") : t("login.signIn")}
      </Button>
    </form>
  );
  if (compact) return form;
  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">{form}</div>
    </div>
  );
}