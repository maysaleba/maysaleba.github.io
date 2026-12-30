import { useEffect, useState } from "react";
import { fetchJsonRetry } from "./gzipJson";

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
const allCatalogPath = `${dataRoot}/catalog-all.json.gz`;
const homePath = `${dataRoot}/home.json.gz`;
const statusPath = `${dataRoot}/status.json.gz`;
const metaPath = `${dataRoot}/meta.json.gz`;

// Switch list pages show 40 cards per page inside 400-card chunk files emitted
// by switch-catalog/exportSwitch.js, so the default /switch and /switch-2 views
// never download catalog.json.gz.
export const SWITCH_PAGE_SIZE = 40;
export const SWITCH_CHUNK_SIZE = 400;
const CHUNK_PAGES = SWITCH_CHUNK_SIZE / SWITCH_PAGE_SIZE;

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
  const data = await fetchJsonRetry(path, { signal, priority: highPriority ? "high" : "auto" });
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

export function useSwitchCatalog(active, search = "", showAll = false) {
  // Searches and the "All games" toggle also match off-sale games, which only
  // live in catalog-all.json.gz.
  const searching = showAll || Boolean(new URLSearchParams(search).get("s"));
  const catalog = useSwitchFile(active ? (searching ? allCatalogPath : catalogPath) : null);
  // Older deploys have no catalog-all.json.gz; fall back to the deals catalog.
  const dealsFallback = useSwitchFile(active && searching && catalog.error ? catalogPath : null);
  const resolved = catalog.error && searching
    ? {
        rows: dealsFallback.rows,
        loading: dealsFallback.loading || !dealsFallback.error,
        error: dealsFallback.error,
        retry: dealsFallback.retry,
      }
    : catalog;
  const preview = useSwitchFile(
    active && (resolved.loading || resolved.error) && isDefaultSwitchPage(search) ? firstPath : null
  );
  if (resolved.loading && preview.rows.length) {
    return { ...resolved, rows: preview.rows, loading: false, partial: true };
  }
  // Keep the small preview usable when the full catalog request fails.
  if (resolved.error && preview.rows.length) {
    return { ...resolved, rows: preview.rows, partial: false };
  }
  return resolved;
}

// Which static file feeds the /switch or /switch-2 list for the current filters
// and page. Unfiltered Popular / New Discounts pages come from 400-card chunk
// files; any filter or other sort needs the full catalog.
export function switchListSource({
  route = "/switch",
  sort = "Popular",
  page = 1,
  lowFilter = "",
  searchQuery = "",
  showAll = false,
  allChunkCount = Infinity,
  publisherFilter = "",
  filterField = "",
  deckFilter = "",
  priceRangeDropDown = "All Price Range",
  regionFilter,
} = {}) {
  const hasRegionFilter = Array.isArray(regionFilter)
    ? regionFilter.length > 0
    : Boolean(regionFilter) && (
      (Array.isArray(regionFilter.include) && regionFilter.include.length > 0) ||
      (Array.isArray(regionFilter.available) && regionFilter.available.length > 0) ||
      (Array.isArray(regionFilter.exclude) && regionFilter.exclude.length > 0) ||
      typeof regionFilter === "string"
    );
  const narrowed = Boolean(lowFilter || publisherFilter || filterField || deckFilter)
    || priceRangeDropDown !== "All Price Range"
    || hasRegionFilter;
  const isListRoute = route === "/switch" || route === "/switch-2";
  const pageNumber = Math.max(1, Math.floor(Number(page) || 1));
  const chunk = Math.floor((pageNumber - 1) / CHUNK_PAGES);
  const prefix = route === "/switch-2" ? "switch2-" : "";
  if (!narrowed && !searchQuery && isListRoute && sort === "Popular") {
    if (!showAll) {
      return {
        kind: "chunk",
        path: `${dataRoot}/${prefix}popular-${chunk}.json.gz`,
        offset: chunk * SWITCH_CHUNK_SIZE,
      };
    }
    // All-games popular chunks cover only the first few pages; deeper pages
    // load the full all-games catalog.
    if (chunk < allChunkCount) {
      return {
        kind: "chunk",
        path: `${dataRoot}/${prefix}popular-all-${chunk}.json.gz`,
        offset: chunk * SWITCH_CHUNK_SIZE,
      };
    }
  }
  if (!narrowed && !searchQuery && !showAll && isListRoute && sort === "New Discounts") {
    return {
      kind: "chunk",
      path: `${dataRoot}/${prefix}new-discounts-${chunk}.json.gz`,
      offset: chunk * SWITCH_CHUNK_SIZE,
    };
  }
  // "All games" (and every search, which defaults to showing off-sale titles)
  // falls back to the every-card catalog.
  if (showAll || searchQuery) {
    return { kind: "all", path: allCatalogPath, offset: 0 };
  }
  return { kind: "catalog", path: catalogPath, offset: 0 };
}

async function readSwitchMeta(path = metaPath, signal) {
  const data = await readSwitchData(path, signal, { expectArray: false });
  if (!Number.isFinite(data.total) || !Number.isFinite(data.switch2Total)
    || !Number.isFinite(data.chunkSize)) {
    throw new Error("Invalid Switch metadata");
  }
  return {
    total: data.total,
    switch2Total: data.switch2Total,
    allTotal: Number.isFinite(data.allTotal) ? data.allTotal : null,
    switch2AllTotal: Number.isFinite(data.switch2AllTotal) ? data.switch2AllTotal : null,
    allChunkCount: Number.isFinite(data.allChunkCount) ? data.allChunkCount : null,
    switch2AllChunkCount: Number.isFinite(data.switch2AllChunkCount)
      ? data.switch2AllChunkCount
      : null,
    chunkSize: data.chunkSize,
    cover: typeof data.cover === "string" ? data.cover : null,
  };
}

let switchMeta = null;
let switchMetaPromise = null;
export function loadSwitchMeta() {
  if (switchMeta) return Promise.resolve(switchMeta);
  if (!switchMetaPromise) {
    switchMetaPromise = readSwitchMeta()
      .then((meta) => {
        switchMeta = meta;
        return meta;
      })
      .catch((error) => {
        switchMetaPromise = null;
        throw error;
      });
  }
  return switchMetaPromise;
}

export function useSwitchMeta(active) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const current = state.active === active;
  const meta = switchMeta || (current && state.meta) || null;
  const error = Boolean(active && !meta && current && state.error);
  const settled = Boolean(meta || error);
  useEffect(() => {
    if (!active || settled) return;
    let cancelled = false;
    loadSwitchMeta()
      .then((value) => {
        if (!cancelled) setState({ active, meta: value });
      })
      .catch(() => {
        if (!cancelled) setState({ active, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [active, attempt, settled]);
  return {
    meta,
    error,
    retry: () => { setState({}); setAttempt((n) => n + 1); },
  };
}

// Loads the Switch list data for the current sort/filters/page, falling back to
// the full catalog when chunk or metadata files are unavailable.
export function useSwitchList(active, options = {}) {
  const metaState = useSwitchMeta(Boolean(active));
  const meta = metaState.meta;
  const route = options.route === "/switch-2" ? "/switch-2" : "/switch";
  const isSwitch2 = route === "/switch-2";
  const showAll = Boolean(options.showAll);
  const allChunkCount = meta
    ? (isSwitch2 ? meta.switch2AllChunkCount : meta.allChunkCount) ?? 0
    : Infinity;
  const allTotal = meta ? (isSwitch2 ? meta.switch2AllTotal : meta.allTotal) : null;
  const routeTotal = meta
    ? (showAll && allTotal != null
      ? allTotal
      : (isSwitch2 ? meta.switch2Total : meta.total))
    : null;
  const pageNumber = Math.max(1, Math.floor(Number(options.page) || 1));
  const maxPage = routeTotal !== null ? Math.max(1, Math.ceil(routeTotal / SWITCH_PAGE_SIZE)) : null;
  const requestPage = maxPage ? Math.min(pageNumber, maxPage) : pageNumber;
  const wanted = active
    ? switchListSource({ ...options, route, page: requestPage, allChunkCount })
    : null;
  const wantedKey = wanted ? `${wanted.kind}:${wanted.path}` : "";
  const wantedKind = wanted ? wanted.kind : "";
  const [failures, setFailures] = useState({});
  const failed = Boolean(wantedKey && failures[wantedKey]);
  // Chunks need current metadata (and the all-games totals for showAll); a
  // failed chunk falls back to the full catalog for the active scope.
  const staleMeta = Boolean(meta && (
    meta.chunkSize !== SWITCH_CHUNK_SIZE || (showAll && meta.allTotal == null)
  ));
  const fallback = Boolean(wanted && wantedKind !== "catalog"
    && (failed || (wantedKind === "chunk" && (metaState.error || staleMeta))));
  const fallbackPath = wantedKind === "all"
    ? catalogPath
    : showAll ? allCatalogPath : catalogPath;
  const source = !wanted ? null : fallback
    ? { kind: "catalog", path: fallbackPath, offset: 0 }
    : wanted;
  // Chunk offsets depend on meta.total clamping, so wait for meta before requesting a chunk.
  const ready = Boolean(source && (source.kind !== "chunk" || meta));
  const file = useSwitchFile(ready ? source.path : null);

  useEffect(() => {
    if (!active || !wantedKind || wantedKind === "catalog" || !file.error) return;
    setFailures((prev) => (prev[wantedKey] ? prev : { ...prev, [wantedKey]: true }));
  }, [active, wantedKind, wantedKey, file.error]);

  const chunked = Boolean(source && source.kind === "chunk");
  const loading = Boolean(active && (
    file.loading ||
    (source && !ready) ||
    (file.error && wantedKind && wantedKind !== "catalog")
  ));
  return {
    rows: active && source ? file.rows : empty,
    chunked,
    total: chunked && routeTotal !== null ? routeTotal : null,
    offset: chunked ? source.offset : 0,
    cover: active && meta ? meta.cover : null,
    loading,
    error: Boolean(active && source && source.kind === "catalog" && file.error),
    retry: () => {
      setFailures({});
      file.retry();
      metaState.retry();
    },
  };
}

export function useSwitchGame(slug) {
  const valid = Boolean(slug);
  const result = useSwitchFile(valid ? switchBucketPath(slug) : null);
  return { ...result, item: result.rows.find((game) => game.Slug === slug) };
}

// Compact home page summary exported by switch-catalog/exportSwitch.js:
// { count, totalAll, trending: [cards], new: [cards] }. The home page shows the
// raw all-games total (on sale + off sale) from meta.json.gz so it matches the
// /switch "All games" total; older deploys fall back to home.totalAll and then
// to the on-sale total.
export function useSwitchHome(active) {
  const file = useSwitchFile(active ? homePath : null, { expectArray: false });
  const metaState = useSwitchMeta(active);
  const loaded = file.rows;
  const valid = Boolean(
    loaded && typeof loaded === "object" && Array.isArray(loaded.trending) && Array.isArray(loaded.new)
  );
  const metaTotal = metaState.meta
    ? (metaState.meta.allTotal ?? metaState.meta.total)
    : null;
  const metaLoading = Boolean(active && !metaTotal && !metaState.error);
  const fallbackTotal = Number.isFinite(Number(loaded?.totalAll)) && Number(loaded?.totalAll) > 0
    ? Number(loaded.totalAll)
    : loaded?.count;
  return {
    data: valid ? { ...loaded, total: metaTotal ?? fallbackTotal } : null,
    loading: file.loading || metaLoading,
    error: Boolean(file.error) || Boolean(loaded && !valid),
    retry: () => { file.retry(); metaState.retry(); },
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
