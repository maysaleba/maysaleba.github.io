// Device-local watchlist: a personal collection of up to WATCH_LIMIT games
// that anyone can add to or remove from without an account or email. It is
// stored in localStorage (`msb_watchlist`); price-drop alerts are an optional
// email subscription layered on top (see registerWatchlistAlerts).
import { useEffect, useState } from "react";
import {
  clearAllPendingAlerts,
  clearWatchlistCache,
  fetchWatchlist,
  isValidEmail,
  readPendingEmail,
  readSubscriberEmail,
  readWatchToken,
  removeWatch,
  savePendingAlert,
  saveSubscriberEmail,
  subscribePriceAlert,
  WATCH_LIMIT,
} from "./priceAlerts";

export const WATCHLIST_STORAGE_KEY = "msb_watchlist";
export const WATCHLIST_INIT_STORAGE_KEY = "msb_watchlist_init";
export const WATCHLIST_CHANGE_EVENT = "msb-watchlist-change";
export const WATCHLIST_LIMIT = WATCH_LIMIT;

const PLATFORMS = new Set(["switch", "playstation", "steam"]);
const STEAM_APPID = /^[0-9]{1,10}$/;

export function localWatchKey(platform, game) {
  return `${String(platform || "").trim().toLowerCase()}:${String(game ?? "").trim().toLowerCase()}`;
}

function storage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

function normalizeWatch(value) {
  if (!value || typeof value !== "object") return null;
  const platform = String(value.platform || "").trim().toLowerCase();
  if (!PLATFORMS.has(platform)) return null;
  const rawGame = String(value.game ?? "").trim();
  if (!rawGame) return null;
  let game = rawGame;
  if (platform === "steam") {
    if (!STEAM_APPID.test(rawGame)) return null;
  } else {
    if (rawGame.length > 120 || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(rawGame)) return null;
    game = rawGame.toLowerCase();
  }
  const title = String(value.title ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  const image =
    typeof value.image === "string" && value.image.trim() ? value.image.trim().slice(0, 500) : null;
  const addedAtNumber = Number(value.addedAt);
  const addedAt =
    Number.isFinite(addedAtNumber) && addedAtNumber > 0 ? addedAtNumber : Date.now();
  return { platform, game, title, image, addedAt };
}

function dedupe(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = localWatchKey(item.platform, item.game);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function readLocalWatchlist() {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return dedupe(parsed.map(normalizeWatch).filter(Boolean)).slice(0, WATCHLIST_LIMIT);
  } catch (error) {
    return [];
  }
}

function notifyWatchlistChange() {
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new Event(WATCHLIST_CHANGE_EVENT));
    }
  } catch (error) {
    // ignore
  }
}

function writeLocalWatchlist(list) {
  const next = dedupe((Array.isArray(list) ? list : []).map(normalizeWatch).filter(Boolean)).slice(
    0,
    WATCHLIST_LIMIT
  );
  const store = storage();
  if (store) {
    try {
      store.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      // Storage full or blocked: keep the in-memory result for this call.
    }
  }
  notifyWatchlistChange();
  return next;
}

export function isInLocalWatchlist(platform, game) {
  const key = localWatchKey(platform, game);
  return readLocalWatchlist().some((item) => localWatchKey(item.platform, item.game) === key);
}

// Adds a game without any account or email. Returns
// `{ ok, added, item?, count? }` or `{ ok: false, error: "watch_limit_reached" }`.
export function addToLocalWatchlist({ platform, game, title, image, addedAt }) {
  const item = normalizeWatch({ platform, game, title, image, addedAt });
  if (!item) return { ok: false, error: "invalid_game" };
  const list = readLocalWatchlist();
  const key = localWatchKey(item.platform, item.game);
  const existing = list.find((entry) => localWatchKey(entry.platform, entry.game) === key);
  if (existing) return { ok: true, added: false, item: existing, count: list.length };
  if (list.length >= WATCHLIST_LIMIT) {
    return { ok: false, error: "watch_limit_reached", limit: WATCHLIST_LIMIT };
  }
  const next = writeLocalWatchlist([...list, item]);
  return { ok: true, added: true, item, count: next.length };
}

export function removeFromLocalWatchlist(platform, game) {
  const key = localWatchKey(platform, game);
  const list = readLocalWatchlist();
  const next = list.filter((entry) => localWatchKey(entry.platform, entry.game) !== key);
  if (next.length === list.length) return { ok: true, removed: false, count: next.length };
  writeLocalWatchlist(next);
  return { ok: true, removed: true, count: next.length };
}

// Removes every game from the local list. When this device is subscribed, its
// server-side alert watches are removed in one call too (the device stays
// signed in with the same email, it just has no watched games left).
export async function clearLocalWatchlist() {
  const count = readLocalWatchlist().length;
  writeLocalWatchlist([]);
  if (readWatchToken()) {
    try {
      await fetch("/api/alerts/unsubscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${readWatchToken()}`,
        },
        body: JSON.stringify({ all: true }),
        keepalive: true,
      });
    } catch (error) {
      // Offline or blocked: the local list is already cleared.
    }
  }
  return { ok: true, removed: count };
}

// One-tap add/remove: returns `{ ok, watched, ... }`.
export function toggleLocalWatch(entry) {
  if (isInLocalWatchlist(entry?.platform, entry?.game)) {
    return { ...removeFromLocalWatchlist(entry.platform, entry.game), watched: false };
  }
  const result = addToLocalWatchlist(entry || {});
  return { ...result, watched: result.ok };
}

// One-tap add/remove that also keeps the alert subscription in step: removing
// stops that game's alert when this device is subscribed, adding enrolls it
// (auto-active on a subscribed device, queued under a pending confirmation).
export async function toggleWatchWithAlerts(entry) {
  if (!entry || !entry.platform || !entry.game) {
    return { ok: false, error: "invalid_game", watched: false };
  }
  if (isInLocalWatchlist(entry.platform, entry.game)) {
    removeFromLocalWatchlist(entry.platform, entry.game);
    await unenrollWatchFromAlerts(entry.platform, entry.game);
    return { ok: true, watched: false };
  }
  const result = addToLocalWatchlist(entry);
  if (!result.ok) {
    return { ok: false, error: result.error, limit: result.limit, watched: false };
  }
  await enrollLocalWatchInAlerts(result.item);
  return { ok: true, added: result.added !== false, watched: true, count: result.count };
}

export function useLocalWatchlist() {
  const [list, setList] = useState(readLocalWatchlist);
  useEffect(() => {
    const sync = () => setList(readLocalWatchlist());
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
      return undefined;
    }
    window.addEventListener(WATCHLIST_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    sync();
    return () => {
      window.removeEventListener(WATCHLIST_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return list;
}

let importPromise = null;

function mergeIntoLocal(list, watches) {
  const seen = new Set(list.map((item) => localWatchKey(item.platform, item.game)));
  const merged = [...list];
  for (const watch of Array.isArray(watches) ? watches : []) {
    if (merged.length >= WATCHLIST_LIMIT) break;
    const item = normalizeWatch(watch);
    if (!item) continue;
    const key = localWatchKey(item.platform, item.game);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

// Pulls the server watchlist (the games this device's alert subscription
// watches) into the local list, keeping anything already added locally.
// Used when a device signs in (magic link / confirm link sets the token), so
// a user on a new device gets their watchlist back after entering their email
// and clicking the link.
export async function importServerWatchlist() {
  if (!readWatchToken()) return readLocalWatchlist();
  const result = await fetchWatchlist({ force: true }).catch(() => ({ ok: false }));
  if (!result?.ok || !Array.isArray(result.watches)) return readLocalWatchlist();
  return writeLocalWatchlist(mergeIntoLocal(readLocalWatchlist(), result.watches));
}

// One-time migration: a device that already had server-side watches (valid
// watchlist token) imports them into the local list on first visit. The flag
// is only set once an import actually ran with a token, so devices that
// visited before signing in still import when the token arrives.
export function initLocalWatchlist() {
  const store = storage();
  if (!store) return Promise.resolve(readLocalWatchlist());
  try {
    if (store.getItem(WATCHLIST_INIT_STORAGE_KEY)) return Promise.resolve(readLocalWatchlist());
  } catch (error) {
    return Promise.resolve(readLocalWatchlist());
  }
  if (!readWatchToken()) return Promise.resolve(readLocalWatchlist());
  if (importPromise) return importPromise;
  importPromise = importServerWatchlist()
    .then((list) => {
      try {
        store.setItem(WATCHLIST_INIT_STORAGE_KEY, "1");
      } catch (error) {
        // ignore
      }
      return list;
    })
    .catch(() => readLocalWatchlist());
  importPromise.finally(() => {
    importPromise = null;
  });
  return importPromise;
}

// Keeps the alert subscription in step with the local list: when this device
// is subscribed (valid watchlist token + cached confirmed email), adding a
// game also enrolls it as an active alert watch; while a confirmation is
// pending in this browser session, it is queued under the same email so the
// link already sent activates it too. Otherwise it is a local-only add.
export async function enrollLocalWatchInAlerts(entry) {
  const email = readSubscriberEmail();
  if (readWatchToken() && email) {
    const result = await subscribePriceAlert({
      email,
      platform: entry.platform,
      game: entry.game,
      title: entry.title,
      image: entry.image,
    });
    return { ...result, enrolled: result.ok };
  }
  const pendingEmail = readPendingEmail();
  if (pendingEmail && isValidEmail(pendingEmail)) {
    const result = await subscribePriceAlert({
      email: pendingEmail,
      platform: entry.platform,
      game: entry.game,
      title: entry.title,
      image: entry.image,
    });
    return { ...result, enrolled: result.ok };
  }
  return { ok: true, enrolled: false };
}

// Removing a game from the local list also stops its alert when this device is
// subscribed. Without a token there is nothing to call.
export async function unenrollWatchFromAlerts(platform, game) {
  if (!readWatchToken()) return { ok: true, removed: false };
  const result = await removeWatch({ platform, game });
  return { ok: result.ok || result.error === "no_token" || result.error === "invalid_token", removed: result.ok };
}

// Registers an email for price-drop alerts on every game currently in the
// list. On a trusted device (token for the same confirmed subscriber) every
// watch activates immediately; otherwise all games queue as pending and the
// single confirmation email activates them together.
export async function registerWatchlistAlerts(email, watches) {
  const value = String(email ?? "").trim().toLowerCase();
  if (!isValidEmail(value)) return { ok: false, error: "invalid_email" };
  const list = (Array.isArray(watches) ? watches : [])
    .map(normalizeWatch)
    .filter(Boolean)
    .slice(0, WATCHLIST_LIMIT);
  if (!list.length) return { ok: false, error: "empty_watchlist" };
  let active = false;
  for (const entry of list) {
    const result = await subscribePriceAlert({
      email: value,
      platform: entry.platform,
      game: entry.game,
      title: entry.title,
      image: entry.image,
    });
    if (!result.ok) return { ok: false, error: result.error };
    active = active || result.active === true;
  }
  clearWatchlistCache();
  if (readWatchToken() && active) {
    saveSubscriberEmail(value);
    clearAllPendingAlerts();
    return { ok: true, active: true };
  }
  savePendingAlert(list[0].platform, list[0].game, value);
  return { ok: true, active: false };
}
