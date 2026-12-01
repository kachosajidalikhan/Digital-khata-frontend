import { normalizeDb } from "../../utils/dbSchema";
import { applyPulled, wireAll } from "./wire";

const BATCH = 50;
const emptyState = () => ({ shopId: null, since: 0, synced: {}, problems: {} });
const iso = (s) => {
  const t = new Date(s);
  return Number.isNaN(t.getTime()) ? undefined : t.toISOString();
};

// Offline-first sync. Nothing is "queued" by hand: we compare every record with the hash of what the server
// last confirmed. Different = not sent yet. So no change can be forgotten (even after a crash or a restore).
//   getDb/upd/setDb : the app's data       api.authed : server call       store : { load, save, clearDb }
export function createSyncEngine({
  getDb,
  upd,
  setDb,
  api,
  store,
  getSession,
  isOnline = () => true,
  onStatus = () => { },
}) {
  let state = emptyState();
  let loaded = false;
  let running = false;
  let again = false;
  const status = { phase: "idle", pending: 0, problems: [], error: null, lastSyncAt: null };
  const emit = (p) => {
    Object.assign(status, p);
    onStatus({ ...status, problems: Object.values(state.problems) });
  };

  const pendingKeys = () => wireAll(getDb()).filter((w) => state.synced[w.key] !== w.hash);
  const persist = () => store.save(state);
  async function init() {
    if (loaded) return;
    state = { ...emptyState(), ...((await store.load()) || {}) };
    loaded = true;
  }
  async function refreshPending() {
    await init();
    emit({ pending: pendingKeys().length });
  }

  async function push() {
    const dirty = pendingKeys();
    for (let i = 0; i < dirty.length; i += BATCH) {
      const batch = dirty.slice(i, i + BATCH);
      const res = await api.authed("/api/sync/push", {
        method: "POST",
        body: {
          changes: batch.map((w) => ({
            id: w.id,
            collection: w.collection,
            data: w.data,
            deleted: false,
            clientUpdatedAt: iso(w.data.updatedAt),
          })),
        },
      });
      res.results.forEach((r, k) => {
        const w = batch[k];
        // ok or rejected: either way this exact version is finished (a rejected one never succeeds on retry)
        state.synced[w.key] = w.hash;
        if (r.status === "ok") delete state.problems[w.key];
        else
          state.problems[w.key] = {
            key: w.key,
            collection: w.collection,
            id: w.id,
            reason: r.reason,
            name: w.data.name || w.data.date || "",
          };
      });
      await persist();
    }
  }

  async function pull() {
    for (; ;) {
      const r = await api.authed(`/api/sync/pull?since=${state.since}`);
      if (r.changes.length) {
        let applied = [];
        const next = upd((d) => {
          const dirty = new Set(
            wireAll(d)
              .filter((w) => state.synced[w.key] !== w.hash)
              .map((w) => w.key),
          );
          applied = applyPulled(d, r.changes, dirty);
          return d;
        });
        const now = new Map(wireAll(next).map((w) => [w.key, w.hash]));
        applied.forEach((k) => {
          if (now.has(k)) state.synced[k] = now.get(k);
          else delete state.synced[k];
        });
      }
      state.since = r.nextSince;
      await persist();
      if (!r.hasMore) break;
    }
  }

  async function run() {
    const session = getSession();
    if (!session) return emit({ phase: "loggedOut" });
    if (!isOnline()) {
      await refreshPending();
      return emit({ phase: "offline" });
    }
    if (running) {
      again = true;
      return;
    }
    running = true;
    emit({ phase: "syncing", error: null });
    try {
      await init();
      if (state.shopId && state.shopId !== session.shopId) {
        // data on this device belongs to another shop
        await store.clearDb();
        setDb(normalizeDb({}));
        state = emptyState();
      }
      state.shopId = session.shopId;
      await push();
      await pull();
      await persist();
      emit({ phase: "synced", pending: pendingKeys().length, lastSyncAt: Date.now() });
    } catch (e) {
      if (e.code === "account_disabled") emit({ phase: "disabled" });
      else if (e.code === "auth" || e.status === 401) emit({ phase: "authExpired" });
      else if (e.code === "network" || e.status === 0)
        emit({ phase: "offline", pending: pendingKeys().length });
      else emit({ phase: "error", error: e.message || "Sync failed" });
    } finally {
      running = false;
      if (again) {
        again = false;
        run();
      }
    }
  }

  // Forget what the server confirmed: everything is compared and merged again (use after restoring a backup)
  async function fullResync() {
    await init();
    state = { ...emptyState(), shopId: state.shopId };
    await persist();
    return run();
  }
  return {
    run,
    refreshPending,
    fullResync,
    status: () => ({ ...status, problems: Object.values(state.problems) }),
  };
}
