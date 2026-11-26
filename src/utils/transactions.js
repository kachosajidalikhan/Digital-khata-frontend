import { nowISO } from "./formatting";
import { uid } from "./id";

// Every saved record carries a uid (safe against double-saves and used for sync) and created/updated timestamps. Edits never overwrite silently:
// the old values are kept in rec.history.
export const stamp = (rec) => {
  const now = nowISO();
  return { ...rec, uid: rec.uid || uid(), createdAt: now, updatedAt: now };
};

export function applyChanges(rec, changes, action = "edit", reason = "") {
  const diff = {};
  Object.entries(changes).forEach(([k, v]) => {
    if (JSON.stringify(rec[k]) !== JSON.stringify(v)) diff[k] = [rec[k] ?? null, v];
  });
  if (!Object.keys(diff).length && action === "edit") return false;
  Object.keys(changes).forEach((k) => {
    rec[k] = changes[k];
  });
  const now = nowISO();
  rec.updatedAt = now;
  rec.history = [...(rec.history || []), { at: now, action, changes: diff, reason }];
  return true;
}
