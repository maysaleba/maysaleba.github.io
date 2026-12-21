import { useEffect, useState } from "react";
import { decodeGzipJson } from "./gzipJson";

export const bucketCount = 512;
const empty = [];
const legacyStatusUrl =
  "https://raw.githubusercontent.com/maysaleba/playstation-games/main/playstation_current_sale_status.json";

const defaultRoot =
  process.env.NODE_ENV === "production"
    ? "/playstation-catalog/playstation-data"
    : `${process.env.PUBLIC_URL || ""}/playstation-data`;
const dataRoot = (process.env.REACT_APP_PLAYSTATION_DATA_URL || defaultRoot).replace(/\/+$/, "");
const firstPath = `${dataRoot}/first.json.gz`;
const catalogPath = `${dataRoot}/catalog.json.gz`;
const homePath = `${dataRoot}/home.json.gz`;
const statusPath = `${dataRoot}/status.json.gz`;
const metaPath = `${dataRoot}/meta.json.gz`;

// PlayStation list pages show 40 cards per page inside 400-card chunk files
// emitted by playstation-catalog/exportPlaystation.js, so the default
// /playstation view never downloads catalog.json.gz.
export const PLAYSTATION_PAGE_SIZE = 40;
export const PLAYSTATION_CHUNK_SIZE = 400;
const CHUNK_PAGES = PLAYSTATION_CHUNK_SIZE / PLAYSTATION_PAGE_SIZE;

// Must match playstation-catalog/exportPlaystation.js bucketForSlug (FNV-1a, 32-bit).
export function bucketForSlug(slug, count = bucketCount) {
  let hash = 0x811c9dc5;
  const text = String(slug || "");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
}

export function playstationBucketPath(slug) {
  return `${dataRoot}/${bucketForSlug(slug)}.json.gz`;
}

export function isDefaultPlaystationPage(search) {
  const params = new URLSearchParams(search);
  return !["s", "publisher", "region", "regionIn", "regionAv", "regionEx", "low", "sort", "genre", "price", "page"]
    .some((key) => params.get(key));
}

export async function readPlaystationData(path, signal, { expectArray = true } = {}) {
  const highPriority = path === firstPath || path === homePath;
  const response = await fetch(path, { signal, priority: highPriority ? "high" : "auto" });
  if (!response.ok) throw new Error("PlayStation data unavailable");
  const data = await decodeGzipJson(response);
  if (expectArray) {
    if (!Array.isArray(data)) throw new Error("Invalid PlayStation data");
    return data;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid PlayStation status data");
  }
  return data;
}

let statusPromise = null;
export function loadPlaystationSaleStatus() {
  if (!statusPromise) {
    statusPromise = readPlaystationData(statusPath, undefined, { expectArray: false })
      .catch(() =>
        fetch(legacyStatusUrl)
          .then((r) => (r.ok ? r.json() : {}))
          .catch(() => ({}))
      )
      .catch(() => ({}));
  }
  return statusPromise;
}

let catalogPromise = null;
let catalogCache = null;

export function loadPlaystationCatalog() {
  if (catalogCache) return Promise.resolve(catalogCache);
  if (!catalogPromise) {
    catalogPromise = Promise.all([readPlaystationData(catalogPath), loadPlaystationSaleStatus()])
      .then(([rows, status]) => {
        // Chunk files embed LowStatuses per card; attach the same map here so
        // the full catalog behaves identically for cards and low filters.
        const withStatus = rows.map((card) => ({
          ...card,
          LowStatuses: status?.[card.Slug] || {},
        }));
        catalogCache = withStatus;
        return withStatus;
      })
      .catch((error) => {
        catalogPromise = null;
        throw error;
      });
  }
  return catalogPromise;
}

export function usePlaystationCatalog(active, search = "") {
  const catalog = usePlaystationFile(active ? catalogPath : null);
  const preview = usePlaystationFile(
    catalog.loading && isDefaultPlaystationPage(search) ? firstPath : null
  );
  if (catalog.loading && preview.rows.length) {
    return { ...catalog, rows: preview.rows, loading: false, partial: true };
  }
  return catalog;
}

// Which static file feeds the /playstation list for the current filters and
// page. Unfiltered Popular / New Discounts pages come from 400-card chunk
// files; any filter or other sort needs the full catalog.
export function playstationListSource({
  route = "/playstation",
  sort = "Popular",
  page = 1,
  lowFilter = "",
  searchQuery = "",
  publisherFilter = "",
  filterField = "",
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
  const narrowed = Boolean(lowFilter || searchQuery || publisherFilter || filterField)
    || priceRangeDropDown !== "All Price Range"
    || hasRegionFilter;
  if (
    !narrowed &&
    (route === "/playstation" || route === "/playstation-5") &&
    (sort === "Popular" || sort === "New Discounts")
  ) {
    const pageNumber = Math.max(1, Math.floor(Number(page) || 1));
    const chunk = Math.floor((pageNumber - 1) / CHUNK_PAGES);
    const prefix = `${route === "/playstation-5" ? "ps5-" : ""}${sort === "New Discounts" ? "new-discounts" : "popular"}`;
    return {
      kind: "chunk",
      path: `${dataRoot}/${prefix}-${chunk}.json.gz`,
      offset: chunk * PLAYSTATION_CHUNK_SIZE,
    };
  }
  return { kind: "catalog", path: catalogPath, offset: 0 };
}

async function readPlaystationMeta(path = metaPath, signal) {
  const data = await readPlaystationData(path, signal, { expectArray: false });
  if (!Number.isFinite(data.total) || !Number.isFinite(data.ps5Total)
    || !Number.isFinite(data.chunkSize)) {
    throw new Error("Invalid PlayStation metadata");
  }
  return {
    total: data.total,
    ps5Total: data.ps5Total,
    chunkSize: data.chunkSize,
    cover: typeof data.cover === "string" ? data.cover : null,
  };
}

let playstationMeta = null;
let playstationMetaPromise = null;
export function loadPlaystationMeta() {
  if (playstationMeta) return Promise.resolve(playstationMeta);
  if (!playstationMetaPromise) {
    playstationMetaPromise = readPlaystationMeta()
      .then((meta) => {
        playstationMeta = meta;
        return meta;
      })
      .catch((error) => {
        playstationMetaPromise = null;
        throw error;
      });
  }
  return playstationMetaPromise;
}

export function usePlaystationMeta(active) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const current = state.active === active;
  const meta = playstationMeta || (current && state.meta) || null;
  const error = Boolean(active && !meta && current && state.error);
  const settled = Boolean(meta || error);
  useEffect(() => {
    if (!active || settled) return;
    let cancelled = false;
    loadPlaystationMeta()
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

// Loads the PlayStation list data for the current sort/filters/page, falling
// back to the full catalog when chunk or metadata files are unavailable.
export function usePlaystationList(active, options = {}) {
  const metaState = usePlaystationMeta(Boolean(active));
  const meta = metaState.meta;
  const route = options.route === "/playstation-5" ? "/playstation-5" : "/playstation";
  const routeTotal = meta ? (route === "/playstation-5" ? meta.ps5Total : meta.total) : null;
  const pageNumber = Math.max(1, Math.floor(Number(options.page) || 1));
  const maxPage = routeTotal !== null
    ? Math.max(1, Math.ceil(routeTotal / PLAYSTATION_PAGE_SIZE))
    : null;
  const requestPage = maxPage ? Math.min(pageNumber, maxPage) : pageNumber;
  const wanted = active ? playstationListSource({ ...options, route, page: requestPage }) : null;
  const wantedKey = wanted ? `${wanted.kind}:${wanted.path}` : "";
  const wantedKind = wanted ? wanted.kind : "";
  const [failures, setFailures] = useState({});
  const failed = Boolean(wantedKey && failures[wantedKey]);
  const staleMeta = Boolean(meta && meta.chunkSize !== PLAYSTATION_CHUNK_SIZE);
  const fallback = Boolean(wanted && wantedKind !== "catalog"
    && (failed || metaState.error || staleMeta));
  const source = !wanted ? null : fallback
    ? { kind: "catalog", path: catalogPath, offset: 0 }
    : wanted;
  // Chunk offsets depend on meta.total clamping, so wait for meta before requesting a chunk.
  const ready = Boolean(source && (source.kind !== "chunk" || meta));
  const file = usePlaystationFile(ready ? source.path : null);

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

// Compact home page summary exported by playstation-catalog/exportPlaystation.js:
// { count, trending: [cards], new: [cards] }. The home count must match the
// /playstation route total, which is the raw row count from meta.json.gz
// (home.count is deduplicated by title, so PS4/PS5-style editions would be
// under-counted).
export function usePlaystationHome(active) {
  const file = usePlaystationFile(active ? homePath : null, { expectArray: false });
  const metaState = usePlaystationMeta(active);
  const loaded = file.rows;
  const valid = Boolean(
    loaded && typeof loaded === "object" && Array.isArray(loaded.trending) && Array.isArray(loaded.new)
  );
  const metaTotal = metaState.meta ? metaState.meta.total : null;
  const metaLoading = Boolean(active && !metaTotal && !metaState.error);
  return {
    data: valid ? { ...loaded, total: metaTotal ?? loaded.count } : null,
    loading: file.loading || metaLoading,
    error: Boolean(file.error) || Boolean(loaded && !valid),
    retry: () => { file.retry(); metaState.retry(); },
  };
}

const fileCache = new Map();
const pendingReads = new Map();

function loadPlaystationFile(path, options) {
  if (fileCache.has(path)) return Promise.resolve(fileCache.get(path));
  if (pendingReads.has(path)) return pendingReads.get(path);
  const promise = readPlaystationData(path, undefined, options)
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

export function prefetchPlaystationGame(slug) {
  if (!slug) return Promise.resolve(empty);
  return loadPlaystationFile(playstationBucketPath(slug)).catch(() => empty);
}

function usePlaystationFile(path, options) {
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
    loadPlaystationFile(path, { expectArray })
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

export function usePlaystationGame(slug) {
  const valid = Boolean(slug);
  const result = usePlaystationFile(valid ? playstationBucketPath(slug) : null);
  return { ...result, item: result.rows.find((game) => game.Slug === slug) };
}

export function resetPlaystationCatalogCacheForTests() {
  statusPromise = null;
  catalogPromise = null;
  catalogCache = null;
  playstationMeta = null;
  playstationMetaPromise = null;
  fileCache.clear();
  pendingReads.clear();
}
