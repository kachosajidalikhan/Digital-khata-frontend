// Money is always rounded to 2 decimals so 0.1 * 3 style errors never reach the ledger.
export const r2 = (n) => Math.round((Number(n) || 0) * 100 + (n < 0 ? -1e-9 : 1e-9)) / 100;
const MONEY_RE = /^\d+(\.\d{1,2})?$/;
// "1500" / "1500.5" -> number, anything else ("1e5", "-5", "abc", "") -> NaN
export const parseMoney = (s) => (MONEY_RE.test(String(s).trim()) ? Number(String(s).trim()) : NaN);
