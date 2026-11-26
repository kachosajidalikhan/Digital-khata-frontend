import { useEffect, useMemo, useRef, useState } from "react";
import { LOCAL_MODE } from "../services/mode";
import { loadSyncState, saveSyncState, clearDb } from "../services/storageService";
import * as api from "../services/sync/api";
import { createSyncEngine } from "../services/sync/engine";

const IDLE = {
  phase: LOCAL_MODE ? "local" : "idle",
  pending: 0,
  problems: [],
  error: null,
  lastSyncAt: null,
};

// Runs the sync engine: right after start/login, 2 s after a change, when the network comes back,
// when the tab is opened again, and every minute.
export function useSync({ db, upd, setDb, getDb, session }) {
  const [status, setStatus] = useState(IDLE);
  const engine = useMemo(
    () =>
      LOCAL_MODE
        ? null
        : createSyncEngine({
            getDb,
            upd,
            setDb,
            api,
            getSession: () => api.getSession(),
            store: { load: loadSyncState, save: saveSyncState, clearDb },
            isOnline: () => navigator.onLine,
            onStatus: setStatus,
          }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session?.username],
  );
  const timer = useRef(0);
  useEffect(() => {
    if (!engine) return;
    engine.run();
    const go = () => engine.run();
    const vis = () => document.visibilityState === "visible" && engine.run();
    const off = () => engine.refreshPending().then(() => setStatus((s) => ({ ...s, phase: "offline" })));
    window.addEventListener("online", go);
    window.addEventListener("offline", off);
    document.addEventListener("visibilitychange", vis);
    const iv = setInterval(go, 60000);
    return () => {
      window.removeEventListener("online", go);
      window.removeEventListener("offline", off);
      document.removeEventListener("visibilitychange", vis);
      clearInterval(iv);
    };
  }, [engine]);
  useEffect(() => {
    if (!engine || !db) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => engine.run(), 2000);
    return () => clearTimeout(timer.current);
  }, [db, engine]);
  return { status, run: () => engine?.run(), fullResync: () => engine?.fullResync() };
}
