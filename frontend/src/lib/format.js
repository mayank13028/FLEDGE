import { getTokens } from "./api";

const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
const COOKIE_MODE = import.meta.env.VITE_COOKIE_MODE === "true";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const numFormatter = new Intl.NumberFormat("en-IN");

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
});

export function formatInrPaise(paise) {
  if (paise == null || Number.isNaN(Number(paise))) return null;
  return inrFormatter.format(Number(paise) / 100);
}

export function formatNumber(n) {
  if (n == null || Number.isNaN(Number(n))) return null;
  return numFormatter.format(Number(n));
}

export function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return dateFormatter.format(d);
}

export function safeHttpUrl(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function isProtectedFilePath(raw) {
  return typeof raw === "string" && /^\/files\/[1-9]\d*$/.test(raw.trim());
}

export async function fetchProtectedFileBlobUrl(path) {
  const headers = {};
  const { access } = getTokens();
  if (!COOKIE_MODE && access) {
    headers.Authorization = `Bearer ${access}`;
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "GET",
    headers,
    credentials: COOKIE_MODE ? "include" : "same-origin",
  });
  if (!res.ok) {
    throw new Error(`Failed to load file (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

const CRITERION_LABELS = {
  traction: "Traction",
  team: "Team",
  market: "Market",
  funding_history: "Funding History",
  future_planning: "Future Planning",
  product: "Product",
  ask_realism: "Ask Realism",
};

export function criterionLabel(key) {
  return CRITERION_LABELS[key] ?? key.replace(/_/g, " ");
}
