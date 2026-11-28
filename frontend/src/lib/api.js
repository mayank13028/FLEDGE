const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
const COOKIE_MODE = import.meta.env.VITE_COOKIE_MODE === "true";

const ACCESS_KEY = "fledge_access_token";
const REFRESH_KEY = "fledge_refresh_token";

let refreshPromise = null;
let onAuthExpired = null;
let onInvestorNotVerified = null;
let onEmailNotVerified = null;

export function setAuthExpiredHandler(handler) {
  onAuthExpired = handler;
}

export function setInvestorNotVerifiedHandler(handler) {
  onInvestorNotVerified = handler;
}

export function setEmailNotVerifiedHandler(handler) {
  onEmailNotVerified = handler;
}

export function getTokens() {
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY),
  };
}

export function setTokens(access, refresh) {
  if (access) localStorage.setItem(ACCESS_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

function normalizeSuccess(body) {
  if (body && typeof body === "object" && "data" in body) {
    return { data: body.data, meta: body.meta ?? null, error: null };
  }
  return { data: body ?? null, meta: null, error: null };
}

function normalizeError(body, status) {
  return {
    data: null,
    meta: null,
    error: body?.error ?? {
      code: status ? `HTTP_${status}` : "NETWORK_ERROR",
      message: status
        ? `The server returned HTTP ${status}. Please try again.`
        : "Could not reach the FLEDGE API. Please try again in a moment.",
      details: [],
    },
  };
}

async function refreshSession() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const { refresh } = getTokens();
    if (!COOKIE_MODE && !refresh) return false;
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: COOKIE_MODE ? "include" : "same-origin",
        // Contract: send { refresh_token } or empty {} in cookie mode; no extra fields
        body: JSON.stringify(COOKIE_MODE ? {} : { refresh_token: refresh }),
      });
      if (!res.ok) return false;
      const body = await res.json();
      if (!COOKIE_MODE && body?.access_token) {
        setTokens(body.access_token, body.refresh_token);
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/**
 * Core fetch wrapper.
 * Rules (AGENTS.md):
 *  - No query strings except on contract list endpoints — callers append them.
 *  - No body on GET/DELETE — enforced here by ignoring body for those methods.
 *  - Send only contract fields — callers must pass sanitised payloads.
 */
async function request(path, options = {}, retried = false) {
  const { body, headers = {}, isForm = false, method = "GET", ...rest } = options;

  // Enforce: GET and DELETE never carry a body
  const isBodyless = method === "GET" || method === "DELETE";
  const finalBody = isBodyless
    ? undefined
    : isForm
    ? body
    : body !== undefined
    ? JSON.stringify(body)
    : undefined;

  const finalHeaders = { ...headers };
  if (!isForm && !isBodyless && body !== undefined && !finalHeaders["Content-Type"]) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const { access } = getTokens();
  if (!COOKIE_MODE && access) {
    finalHeaders.Authorization = `Bearer ${access}`;
  }

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      method,
      headers: finalHeaders,
      credentials: COOKIE_MODE ? "include" : "same-origin",
      body: finalBody,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      return {
        data: null,
        meta: null,
        error: { code: "ABORTED", message: "Request cancelled.", details: [] },
      };
    }
    return normalizeError(null, 0);
  }

  if (res.status === 401 && !retried && !path.startsWith("/auth/")) {
    const ok = await refreshSession();
    if (ok) return request(path, options, true);
    clearTokens();
    if (onAuthExpired) onAuthExpired();
  }

  const contentType = res.headers.get("content-type") || "";
  const parsed = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : null;

  if (!res.ok) {
    if (res.status === 403 && parsed?.error?.code === "EMAIL_NOT_VERIFIED" && onEmailNotVerified) {
      onEmailNotVerified(parsed.error);
    }
    if (
      res.status === 403 &&
      parsed?.error?.code === "INVESTOR_NOT_VERIFIED" &&
      onInvestorNotVerified
    ) {
      onInvestorNotVerified(parsed.error);
    }
    return normalizeError(parsed, res.status);
  }
  return normalizeSuccess(parsed);
}

export const api = {
  // No body enforced server-side; callers must not add query strings outside contract lists
  get:    (path)        => request(path, { method: "GET" }),
  post:   (path, body)  => request(path, { method: "POST", body }),
  put:    (path, body)  => request(path, { method: "PUT",  body }),
  patch:  (path, body)  => request(path, { method: "PATCH", body }),
  delete: (path)        => request(path, { method: "DELETE" }),
  upload: (path, fd, opts = {}) => request(path, { method: "POST", body: fd, isForm: true, ...opts }),
};
