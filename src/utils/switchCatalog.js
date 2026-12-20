import { useEffect, useState } from "react";
import { decodeGzipJson } from "./gzipJson";

export const bucketCount = 512;
const empty = [];
const legacyStatusUrl =
  "https://raw.githubusercontent.com/maysaleba/switch-games/main/output/current_sale_status.json";

const defaultRoot =
  process.env.NODE_ENV === "production"
    ? "/switch-catalog/switch-data"
    : `${process.env.PUBLIC_URL || ""}/switch-data`;
const dataRoot = (process.env.REACT_APP_SWITCH_DATA_URL || defaultRoot).replace(/\/+$/, "");
const firstPath = `${dataRoot}/first.json.gz`;
const catalogPath = `${dataRoot}/catalog.json.gz`;
const homePath = `${dataRoot}/home.json.gz`;
const statusPath = `${dataRoot}/status.json.gz`;

// Must match switch-catalog/exportSwitch.js bucketForSlug (FNV-1a, 32-bit).
export function bucketForSlug(slug, count = bucketCount) {
  let hash = 0x811c9dc5;
  const text = String(slug || "");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
}

export function switchBucketPath(slug) {
  return `${dataRoot}/${bucketForSlug(slug)}.json.gz`;
}

export function isDefaultSwitchPage(search) {
  const params = new URLSearchParams(search);
  return !["s", "publisher", "region", "regionIn", "regionAv", "regionEx", "low", "sort", "genre", "price", "page"]
    .some((key) => params.get(key));
}

export async function readSwitchData(path, signal, { expectArray = true } = {}) {
  const highPriority = path === firstPath || path === homePath;
  const response = await fetch(path, { signal, priority: highPriority ? "high" : "auto" });
  if (!response.ok) throw new Error("Switch data unavailable");
  const data = await decodeGzipJson(response);
  if (expectArray) {
    if (!Array.isArray(data)) throw new Error("Invalid Switch data");
    return data;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid Switch status data");
  }
  return data;
}

// Decoded files stay in memory so revisiting a game (or prefetching on hover)
// does not refetch and reparse the same bucket.
const fileCache = new Map();
const pendingReads = new Map();

function loadSwitchFile(path, options) {
  if (fileCache.has(path)) return Promise.resolve(fileCache.get(path));
  if (pendingReads.has(path)) return pendingReads.get(path);
  const promise = readSwitchData(path, undefined, options)
    .then((data) => {
      fileCache.set(path, data);
      pendingReads.delete(path);
      return data;
    })
    .catch((error) => {
      pendingReads.delete(path);
      throw error;
    });
  pendingReads.set(path, promise);
  return promise;
}

export function prefetchSwitchGame(slug) {
  if (!slug) return Promise.resolve(empty);
  return loadSwitchFile(switchBucketPath(slug)).catch(() => empty);
}

function useSwitchFile(path, options) {
  const expectArray = options?.expectArray !== false;
  const cached = path ? fileCache.get(path) : undefined;
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const current = state.path === path;
  const settled =
    cached !== undefined || (current && (state.rows !== undefined || Boolean(state.error)));
  const rows =
    cached !== undefined
      ? cached
      : current && state.rows !== undefined
      ? state.rows
      : expectArray
      ? empty
      : null;
  useEffect(() => {
    if (!path || settled) return;
    let cancelled = false;
    loadSwitchFile(path, { expectArray })
      .then((data) => {
        if (!cancelled) setState({ path, rows: data });
      })
      .catch(() => {
        if (!cancelled) setState({ path, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [path, attempt, settled, expectArray]);
  return {
    rows,
    loading: Boolean(path && !settled),
    error: Boolean(path && cached === undefined && current && state.error),
    retry: () => {
      setState({});
      setAttempt((n) => n + 1);
    },
  };
}

export function useSwitchCatalog(active, search = "") {
  const catalog = useSwitchFile(active ? catalogPath : null);
  const preview = useSwitchFile(
    catalog.loading && isDefaultSwitchPage(search) ? firstPath : null
  );
  if (catalog.loading && preview.rows.length) {
    return { ...catalog, rows: preview.rows, loading: false, partial: true };
  }
  return catalog;
}

export function useSwitchGame(slug) {
  const valid = Boolean(slug);
  const result = useSwitchFile(valid ? switchBucketPath(slug) : null);
  return { ...result, item: result.rows.find((game) => game.Slug === slug) };
}

// Compact home page summary exported by switch-catalog/exportSwitch.js:
// { count, trending: [cards], new: [cards] }.
export function useSwitchHome(active) {
  const file = useSwitchFile(active ? homePath : null, { expectArray: false });
  const loaded = file.rows;
  const valid = Boolean(
    loaded && typeof loaded === "object" && Array.isArray(loaded.trending) && Array.isArray(loaded.new)
  );
  return {
    data: valid ? loaded : null,
    loading: file.loading,
    error: Boolean(file.error) || Boolean(loaded && !valid),
    retry: file.retry,
  };
}

let statusPromise = null;
export function loadSwitchSaleStatus() {
  if (!statusPromise) {
    statusPromise = readSwitchData(statusPath, undefined, { expectArray: false })
      .catch(() =>
        fetch(legacyStatusUrl)
          .then((r) => (r.ok ? r.json() : {}))
          .catch(() => ({}))
      )
      .catch(() => ({}));
  }
  return statusPromise;
}

export function resetSwitchStatusCacheForTests() {
  statusPromise = null;
}
