import { useEffect, useState } from "react";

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

async function decodeGzipJson(response) {
  // Some hosts automatically decode .gz files via Content-Encoding.
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body =
    bytes[0] === 31 && bytes[1] === 139
      ? new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream("gzip"))
      : bytes;
  return new Response(body).json();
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

function useSwitchFile(path, options) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const ready = state.path === path && state.rows !== undefined;
  const expectArray = options?.expectArray !== false;
  useEffect(() => {
    if (!path || ready) return;
    const controller = new AbortController();
    readSwitchData(path, controller.signal, { expectArray })
      .then((rows) => {
        if (!controller.signal.aborted) setState({ path, rows });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ path, error: true });
      });
    return () => controller.abort();
  }, [path, attempt, ready, expectArray]);
  const current = state.path === path;
  const rows = current && state.rows !== undefined ? state.rows : expectArray ? empty : null;
  return {
    rows,
    loading: Boolean(path && (!current || (state.rows === undefined && !state.error))),
    error: current && state.error,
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
