// Browser-side helpers for the price-alert card on game pages.
//
// No account or password: POST /api/alerts/subscribe stores a pending watch and
// emails a 24h confirmation link; the confirm page issues an opaque watchlist
// token that lives in localStorage (msb_watch_token). This module wraps those
// calls and the small local "pending signup" map used to show the
// "check your inbox" state across reloads.
//
// Shared constants (storage keys, limit) must match functions/_shared/alerts.js.

export const WATCHLIST_TOKEN_STORAGE_KEY = "msb_watch_token";
export const PENDING_WATCHES_STORAGE_KEY = "msb_price_alert_pending";
export const SUBSCRIBER_EMAIL_STORAGE_KEY = "msb_price_alert_subscriber";
export const WATCH_LIMIT = 20;

// Price-drop email alerts are opt-in to deploy: on in local dev (against the
// setupProxy mocks) and whenever REACT_APP_PRICE_ALERTS_ENABLED === "true".
// Otherwise the watchlist stays fully local and the email form is replaced by
// a "Coming soon" note (no /api/alerts/* requests are made). Setting the env
// var to "false" locally previews that state in dev.
export const PRICE_ALERTS_ENABLED =
  process.env.REACT_APP_PRICE_ALERTS_ENABLED === "true" ||
  (process.env.NODE_ENV === "development" &&
    process.env.REACT_APP_PRICE_ALERTS_ENABLED !== "false");

export const PRICE_ALERTS_UNAVAILABLE_MESSAGE =
  "Price drop alerts aren't available yet — we're still setting up the email service. Your watchlist still works and is saved on this device.";

const PENDING_TTL_MS = 24 * 60 * 60 * 1000;
const WATCHLIST_CACHE_MS = 30 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

export function isValidEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email || email.length > 254) return false;
  const at = email.indexOf("@");
  if (at < 1 || at !== email.lastIndexOf("@")) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64 || !domain || domain.length > 253) return false;
  if (!/^[^\s@]+$/.test(local) || !/^[^\s@.]+(?:\.[^\s@.]+)+$/.test(domain)) return false;
  return !domain.split(".").some((label) => !label || label.length > 63);
}

// Maps a console card (Switch / Switch 2 / PlayStation) to the alert target.
export function alertTargetForConsole(game) {
  const platformName = String(game?.platform || "");
  const slug = String(game?.Slug || "");
  const isPlaystation =
    /playstation/i.test(platformName) || /-(ps4|ps5)(?:-(?:ps4|ps5))?$/i.test(slug);
  if (isPlaystation) return { platform: "playstation", game: slug, label: "PlayStation" };
  const isSwitch2 = /switch\s*2/i.test(platformName) || /-switch-2$/i.test(slug);
  return {
    platform: "switch",
    game: slug,
    label: isSwitch2 ? "Nintendo Switch 2" : "Nintendo Switch",
  };
}

export function alertTargetForSteam(appid) {
  return { platform: "steam", game: String(appid ?? "").trim(), label: "Steam" };
}

// Device-wide pending signup key (mirrors functions/_shared/alerts.js).
export function pendingAlertKey() {
  return "pending";
}

export function watchGamePath(platform, game) {
  const key = encodeURIComponent(String(game ?? ""));
  return platform === "steam" ? `/steam/games/${key}` : `/games/${key}`;
}

// Human label for a watch row's platform, matching the detail page wording.
export function watchPlatformLabel(platform, game) {
  if (platform === "steam") return "Steam";
  if (platform === "playstation") return "PlayStation";
  if (platform === "switch") {
    return /-switch-2$/i.test(String(game || "")) ? "Nintendo Switch 2" : "Nintendo Switch";
  }
  return "Game";
}

function storage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

// The pending signup (unconfirmed email) is device-wide. localStorage keeps
// only a masked address so a shared device never shows the previous visitor's
// full email; the real address (needed for "Send it again") lives in
// sessionStorage, which is gone when the browser closes.
function sessionStore() {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) return window.sessionStorage;
  } catch (error) {
    // fall through
  }
  return null;
}

// "you@email.com" -> "y***@email.com" for display on shared devices.
export function maskEmail(value) {
  const email = String(value || "").trim();
  const at = email.indexOf("@");
  if (at < 1) return "";
  return `${email.slice(0, 1)}***@${email.slice(at + 1)}`;
}

const PENDING_EMAIL_SESSION_KEY = `${PENDING_WATCHES_STORAGE_KEY}_email`;

export function readPendingEmail() {
  const store = sessionStore();
  if (!store) return "";
  try {
    return String(store.getItem(PENDING_EMAIL_SESSION_KEY) || "");
  } catch (error) {
    return "";
  }
}

function writePendingEmail(email) {
  const store = sessionStore();
  if (!store) return;
  try {
    if (email) store.setItem(PENDING_EMAIL_SESSION_KEY, String(email));
    else store.removeItem(PENDING_EMAIL_SESSION_KEY);
  } catch (error) {
    // ignore
  }
}

export function readWatchToken() {
  const store = storage();
  if (!store) return null;
  try {
    const token = store.getItem(WATCHLIST_TOKEN_STORAGE_KEY);
    return TOKEN_PATTERN.test(String(token || "")) ? token : null;
  } catch (error) {
    return null;
  }
}

export function saveWatchToken(token) {
  const value = String(token || "");
  if (!TOKEN_PATTERN.test(value)) return false;
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(WATCHLIST_TOKEN_STORAGE_KEY, value);
    return true;
  } catch (error) {
    return false;
  }
}

export function clearWatchToken() {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(WATCHLIST_TOKEN_STORAGE_KEY);
  } catch (error) {
    // ignore
  }
}

// Confirmed subscriber email cached after a watchlist fetch, so a trusted
// device can enroll newly watched games without asking for the address again.
export function readSubscriberEmail() {
  const store = storage();
  if (!store) return "";
  try {
    const email = String(store.getItem(SUBSCRIBER_EMAIL_STORAGE_KEY) || "")
      .trim()
      .toLowerCase();
    return isValidEmail(email) ? email : "";
  } catch (error) {
    return "";
  }
}

export function saveSubscriberEmail(email) {
  const value = String(email ?? "").trim().toLowerCase();
  if (!isValidEmail(value)) return false;
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(SUBSCRIBER_EMAIL_STORAGE_KEY, value);
    return true;
  } catch (error) {
    return false;
  }
}

export function clearSubscriberEmail() {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(SUBSCRIBER_EMAIL_STORAGE_KEY);
  } catch (error) {
    // ignore
  }
}

function readPendingMap() {
  const store = storage();
  if (!store) return {};
  try {
    const raw = store.getItem(PENDING_WATCHES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const now = Date.now();
    const map = {};
    for (const [key, value] of Object.entries(parsed)) {
      const at = Number(value?.at);
      if (value && typeof value === "object" && Number.isFinite(at) && now - at < PENDING_TTL_MS) {
        map[key] = { email: typeof value.email === "string" ? value.email : "", at };
      }
    }
    return map;
  } catch (error) {
    return {};
  }
}

function writePendingMap(map) {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(PENDING_WATCHES_STORAGE_KEY, JSON.stringify(map));
  } catch (error) {
    // ignore
  }
}

// Pending state is device-wide: any game returns the single pending entry.
export function readPendingAlert() {
  return readPendingMap()[pendingAlertKey()] || null;
}

export function readAnyPendingAlert() {
  return readPendingAlert();
}

export function clearAllPendingAlerts() {
  writePendingMap({});
  writePendingEmail("");
}

// Stores the masked address locally and the real one for this browser session.
export function savePendingAlert(platform, game, email) {
  const value = String(email || "").trim().toLowerCase();
  writePendingMap({
    [pendingAlertKey()]: { email: maskEmail(value), at: Date.now() },
  });
  writePendingEmail(value);
}

export function clearPendingAlert() {
  clearAllPendingAlerts();
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (error) {
    return null;
  }
}

// `active: true` means the server trusted this device's watchlist token and
// activated the watch immediately (no confirmation email needed).
export async function subscribePriceAlert({ email, platform, game, title, image }) {
  const payload = { email, platform, game };
  if (title) payload.title = title;
  if (image) payload.image = image;
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  const token = readWatchToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const response = await fetch("/api/alerts/subscribe", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await readJson(response);
    if (response.ok && data?.ok) return { ok: true, active: data.active === true };
    return { ok: false, error: data?.error || "server" };
  } catch (error) {
    return { ok: false, error: "network" };
  }
}

let watchlistCache = null;

export function clearWatchlistCache() {
  watchlistCache = null;
}

export async function fetchWatchlist({ force = false } = {}) {
  const token = readWatchToken();
  if (!token) return { ok: false, error: "no_token" };
  const now = Date.now();
  if (!force && watchlistCache && watchlistCache.token === token && watchlistCache.expires > now) {
    return watchlistCache.value;
  }
  try {
    const response = await fetch("/api/alerts/watches", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    const data = await readJson(response);
    if (response.ok && data?.ok && typeof data.email === "string") {
      saveSubscriberEmail(data.email);
    }
    const value =
      response.ok && data?.ok
        ? {
            ok: true,
            email: typeof data.email === "string" ? data.email : "",
            limit: Number(data.limit) || WATCH_LIMIT,
            count: Number(data.count) || (Array.isArray(data.watches) ? data.watches.length : 0),
            watches: Array.isArray(data.watches) ? data.watches : [],
          }
        : { ok: false, error: data?.error || "server" };
    watchlistCache = { token, expires: now + WATCHLIST_CACHE_MS, value };
    return value;
  } catch (error) {
    return { ok: false, error: "network" };
  }
}

// Public count of confirmed watchers for a game ("12 watching").
export async function fetchAlertCount({ platform, game }) {
  if (!platform || !game) return null;
  try {
    const params = new URLSearchParams({ platform: String(platform), game: String(game) });
    const response = await fetch(`/api/alerts/stats?${params}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const data = await readJson(response);
    if (!response.ok || !data?.ok) return null;
    const count = Number(data.count);
    return Number.isFinite(count) && count > 0 ? count : 0;
  } catch (error) {
    return null;
  }
}

// 12 -> "12", 1200 -> "1.2k", 1000 -> "1k", 120000 -> "120k".
export function formatAlertCount(count) {
  const value = Math.max(0, Math.floor(Number(count) || 0));
  if (value < 1000) return String(value);
  const thousands = value / 1000;
  const rounded =
    thousands >= 100 ? String(Math.floor(thousands)) : thousands.toFixed(1).replace(/\.0$/, "");
  return `${rounded}k`;
}

// Asks the server to email a one-time sign-in link to a confirmed address.
// The response is always generic (it never reveals whether the address exists).
export async function requestWatchlistLink(email) {
  const value = String(email ?? "").trim().toLowerCase();
  if (!isValidEmail(value)) return { ok: false, error: "invalid_email" };
  try {
    const response = await fetch("/api/alerts/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: value }),
    });
    const data = await readJson(response);
    if (response.ok && data?.ok) return { ok: true };
    return { ok: false, error: data?.error || "server" };
  } catch (error) {
    return { ok: false, error: "network" };
  }
}

// Signs this device out: revokes the token server-side (best effort) and
// clears the local token, watchlist cache and pending signup.
export async function logoutWatch() {
  const token = readWatchToken();
  if (token) {
    try {
      await fetch("/api/alerts/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: "{}",
        keepalive: true,
      });
    } catch (error) {
      // Offline or blocked: still clear the local session below.
    }
  }
  clearWatchToken();
  clearWatchlistCache();
  clearAllPendingAlerts();
  clearSubscriberEmail();
  return { ok: true };
}

// Turns price-drop alerts off for every game: unsubscribes all watches on the
// server (best effort), then signs this device out. The local watchlist is
// untouched — the games stay saved on the device, just without emails.
export async function stopAllAlerts() {
  const token = readWatchToken();
  if (token) {
    try {
      await fetch("/api/alerts/unsubscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ all: true }),
        keepalive: true,
      });
    } catch (error) {
      // Offline or blocked: still clear the local session below.
    }
  }
  await logoutWatch();
  return { ok: true };
}

export async function removeWatch({ platform, game }) {
  const token = readWatchToken();
  if (!token) return { ok: false, error: "no_token" };
  try {
    const response = await fetch("/api/alerts/unsubscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ platform, game }),
    });
    const data = await readJson(response);
    if (response.ok && data?.ok) {
      clearWatchlistCache();
      return { ok: true, removed: Number(data.removed) || 0 };
    }
    return { ok: false, error: data?.error || "server" };
  } catch (error) {
    return { ok: false, error: "network" };
  }
}
