import { useCallback, useEffect, useRef, useState } from "react";
import { loadData, saveData } from "../services/storageService";

// db is kept in a ref as well as in state, so every update starts from the latest data (never a stale render snapshot).
export function useKhata() {
  const [db, setDbState] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const dbRef = useRef(null);
  const timer = useRef(0);
  const saving = useRef(false);
  const again = useRef(false);

  // One save at a time; if data changes while saving, one more save follows
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current) {
      again.current = true;
      return;
    }
    saving.current = true;
    try {
      do {
        again.current = false;
        await saveData(dbRef.current);
      } while (again.current);
      setSaveError(null);
    } catch (e) {
      setSaveError(e);
    } finally {
      saving.current = false;
    }
  }, []);
  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 300);
  }, [flush]);

  useEffect(() => {
    loadData()
      .then(({ db: d, migrated }) => {
        dbRef.current = d;
        setDbState(d);
        if (migrated) schedule();
      })
      .catch(setLoadError);
  }, [schedule]);

  // Save right away when the tab is hidden/closed, so the last change is never lost to the 300 ms delay
  useEffect(() => {
    const h = () => {
      if (document.visibilityState === "hidden" && dbRef.current) flush();
    };
    document.addEventListener("visibilitychange", h);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", h);
      window.removeEventListener("pagehide", flush);
      clearTimeout(timer.current);
    };
  }, [flush]);

  const setDb = useCallback(
    (next) => {
      dbRef.current = next;
      setDbState(next);
      schedule();
    },
    [schedule],
  );
  // upd(fn): fn edits a copy of the data and returns it. Runs immediately (not later), so ids taken inside fn
  // (d.nid++) are always unique. Returns the new data.
  const upd = useCallback(
    (fn) => {
      const next = { ...fn(structuredClone(dbRef.current)) };
      setDb(next);
      return next;
    },
    [setDb],
  );
  const getDb = useCallback(() => dbRef.current, []);
  return { db, setDb, upd, getDb, loadError, saveError };
}
