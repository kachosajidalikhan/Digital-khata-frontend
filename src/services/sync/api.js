// Server calls + login session. Tokens live in localStorage; the app keeps working offline without them.
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const KEY = "khata-session";

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const getSession = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};
export const setSession = (s) => localStorage.setItem(KEY, JSON.stringify(s));
export const clearSession = () => localStorage.removeItem(KEY);

async function raw(path, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Could not connect to the server", 0, "network");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new ApiError(
      data.error || data.message || `Server error ${res.status}`,
      res.status,
      data.code || "server",
    );
  return data;
}

export const login = (username, password) =>
  raw("/api/auth/login", { method: "POST", body: { username, password } });
export const register = (shopName, username, password) =>
  raw("/api/auth/register", { method: "POST", body: { shopName, username, password } });

let refreshing = null;
const refreshTokens = () => {
  const s = getSession();
  if (!s?.refreshToken) return Promise.reject(new ApiError("Session expired", 401, "auth"));
  refreshing ||= raw("/api/auth/refresh", { method: "POST", body: { refreshToken: s.refreshToken } })
    .then((n) => {
      setSession({ ...s, ...n });
      return n;
    })
    .catch((e) => {
      throw e.status === 401 ? new ApiError("Session expired", 401, "auth") : e;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

// Access token lasts 15 min: on 401, refresh once and retry.
export async function authed(path, opts = {}) {
  const s = getSession();
  if (!s) throw new ApiError("Not logged in", 401, "auth");
  try {
    return await raw(path, { ...opts, token: s.token });
  } catch (e) {
    if (e.status !== 401) throw e;
    const n = await refreshTokens();
    return raw(path, { ...opts, token: n.token });
  }
}

export const serverLogout = () => authed("/api/auth/logout", { method: "POST" }).catch(() => {});
