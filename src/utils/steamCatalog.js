import { useEffect, useState } from "react";
import { fetchJsonRetry } from "./gzipJson";

const bucketCount = 512;
const empty = [];
const defaultRoot = process.env.NODE_ENV === "production"
  ? "/steam-catalog/steam-data"
  : `${process.env.PUBLIC_URL || ""}/steam-data`;
const dataRoot = (process.env.REACT_APP_STEAM_DATA_URL || defaultRoot).replace(/\/+$/, "");
const firstPath = `${dataRoot}/first.json.gz`;
const catalogPath = `${dataRoot}/catalog.json.gz`;
const homePath = `${dataRoot}/home.json.gz`;
const metaPath = `${dataRoot}/meta.json.gz`;
const lowsPath = `${dataRoot}/lows.json.gz`;

// Steam list pages show 40 cards (App.js) inside 400-card chunk files emitted by
// steam-catalog/exportSteam.py, so the default views never download catalog.json.gz.
export const STEAM_PAGE_SIZE = 40;
export const STEAM_CHUNK_SIZE = 400;
const CHUNK_PAGES = STEAM_CHUNK_SIZE / STEAM_PAGE_SIZE;

const popularChunkPath = (chunk) => `${dataRoot}/popular-${chunk}.json.gz`;
const newDiscountsChunkPath = (chunk) => `${dataRoot}/new-discounts-${chunk}.json.gz`;
const isBucketPath = (path) => /\/\d+\.json\.gz$/.test(String(path));
const isCardListPath = (path) =>
  path === catalogPath || path === firstPath || path === lowsPath
  || /\/popular-\d+\.json\.gz$/.test(String(path))
  || /\/new-discounts-\d+\.json\.gz$/.test(String(path));

// Lower bound of the 95% Wilson interval, using Steam's rounded percentage.
function wilsonScore(percent, count) {
  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(percent)) return -1;
  const p = Math.min(100, Math.max(0, percent)) / 100;
  const z = 1.96;
  const adjustment = z * z / count;
  return (p + adjustment / 2 - z * Math.sqrt((p * (1 - p) + adjustment / 4) / count))
    / (1 + adjustment);
}

// Exported rows are in ascending Steam rank. Normalize before applying filters.
export function toSteamCard(game, index, rows, maxRank) {
  const reviewConfidence = wilsonScore(game.review_percent, game.review_count);
  const lastRank = maxRank ?? rows?.[rows.length - 1]?.steam_rank ?? game.steam_rank;
  const popularity = game.steam_rank > 0 && lastRank >= game.steam_rank
    ? 1 - (game.steam_rank - 1) / Math.max(1, lastRank - 1)
    : 0;
  const lowBonus = game.low_status === "new_low" ? 10 : game.low_status === "matches_low" ? 5 : 0;
  const discount = game.discount || 0;
  const reviewPoints = 30 * Math.max(0, reviewConfidence);
  const bestDealScore = 0.4 * discount + reviewPoints + 20 * popularity + lowBonus;
  const newDiscountScore = 40 * popularity + reviewPoints + 0.2 * discount + lowBonus;
  return {
    appid: game.appid,
    title: game.title,
    image_url: game.image_url,
    landscape_url: game.landscape_url || null,
    final_price_php: game.final_price_php,
    original_price: game.original_price,
    expiration_date: game.expiration_date,
    review_count: game.review_count,
    review_percent: game.review_percent,
    discount: game.discount,
    steam_deck_status: game.steam_deck_status,
    low_status: game.low_status,
    platform: "Steam",
    Title: game.title,
    Image: game.image_url,
    Slug: `steam-${game.appid}`,
    Publisher: game.publisher,
    genre: (game.genres || []).join(","),
    steam_rank: game.steam_rank,
    // Positive GA ranks sort ahead of the native fallback in the descending sorter.
    Popularity: game.popular_rank > 0 ? 1 / game.popular_rank : -(game.steam_rank ?? Number.MAX_SAFE_INTEGER),
    SCORE: game.review_percent || 0,
    reviewConfidence,
    bestDealScore,
    newDiscountScore,
    detectedAt: Date.parse(game.sale_started) || 0,
    ReleaseDate: game.release_date,
    SaleStarted: game.sale_started || 0,
    _lowestPHP: game.final_price_php,
  };
}

// Some hosts automatically decode .gz files via Content-Encoding, so the shared
// fetchJsonRetry helper checks the gzip magic bytes before decompressing.
async function fetchSteamJson(path, signal) {
  return fetchJsonRetry(path, { signal, priority: isBucketPath(path) ? "auto" : "high" });
}

export async function readSteamData(path, signal, { maxRank } = {}) {
  const rows = await fetchSteamJson(path, signal);
  if (!Array.isArray(rows)) throw new Error("Invalid Steam data");
  return isCardListPath(path)
    ? rows.map((game, index) => toSteamCard(game, index, rows, maxRank))
    : rows;
}

// Decoded files stay in memory so revisiting a game (or prefetching on hover)
// does not refetch and reparse the same bucket.
const fileCache = new Map();
const pendingReads = new Map();

function loadSteamFile(path, maxRank) {
  if (fileCache.has(path)) return Promise.resolve(fileCache.get(path));
  if (pendingReads.has(path)) return pendingReads.get(path);
  const promise = readSteamData(path, undefined, { maxRank })
    .then((rows) => {
      fileCache.set(path, rows);
      pendingReads.delete(path);
      return rows;
    })
    .catch((error) => {
      pendingReads.delete(path);
      throw error;
    });
  pendingReads.set(path, promise);
  return promise;
}

async function readSteamMeta(path = metaPath, signal) {
  const data = await fetchSteamJson(path, signal);
  if (!data || typeof data !== "object" || Array.isArray(data)
    || !Number.isFinite(data.total) || !Number.isFinite(data.lastRank)
    || !Number.isFinite(data.chunkSize)) {
    throw new Error("Invalid Steam metadata");
  }
  return data;
}

// Metadata is tiny and shared by every chunk/low file: total rows (pagination),
// the catalog's max Steam rank (score math) and the hero cover image.
let steamMeta = null;
let steamMetaPromise = null;
export function loadSteamMeta() {
  if (steamMeta) return Promise.resolve(steamMeta);
  if (!steamMetaPromise) {
    steamMetaPromise = readSteamMeta()
      .then((meta) => {
        steamMeta = meta;
        return meta;
      })
      .catch((error) => {
        steamMetaPromise = null;
        throw error;
      });
  }
  return steamMetaPromise;
}

// Chunk and low-subset files are not ordered by Steam rank, so their cards use
// the catalog-wide last rank from meta.json.gz for the same scores as before.
function loadSteamListFile(path) {
  if (fileCache.has(path)) return Promise.resolve(fileCache.get(path));
  if (pendingReads.has(path)) return pendingReads.get(path);
  const promise = Promise.all([fetchSteamJson(path), loadSteamMeta()])
    .then(([rows, meta]) => {
      if (!Array.isArray(rows)) throw new Error("Invalid Steam data");
      const cards = rows.map((game, index) => toSteamCard(game, index, rows, meta.lastRank));
      fileCache.set(path, cards);
      pendingReads.delete(path);
      return cards;
    })
    .catch((error) => {
      pendingReads.delete(path);
      throw error;
    });
  pendingReads.set(path, promise);
  return promise;
}

export function steamBucketPath(appid) {
  return `${dataRoot}/${Number(appid) % bucketCount}.json.gz`;
}

export function prefetchSteamGame(appid) {
  if (!/^[0-9]{1,10}$/.test(String(appid ?? ""))) return Promise.resolve(empty);
  return loadSteamFile(steamBucketPath(appid)).catch(() => empty);
}

// On-sale cards that carry a low_status badge (new_low / matches_low). Detail
// buckets drop low_status, so the watchlist reads Steam badges from here.
export function loadSteamLows() {
  return loadSteamListFile(lowsPath).catch(() => empty);
}

export function resetSteamCatalogCacheForTests() {
  fileCache.clear();
  pendingReads.clear();
  steamMeta = null;
  steamMetaPromise = null;
}

// Filtered/sorted Steam lists fall back to catalog.json.gz; load it during
// idle time after the chunked default view so the first filter click is ready.
export function prefetchSteamFilterData() {
  loadSteamFile(catalogPath).catch(() => empty);
}

function useSteamFile(path, loader = loadSteamFile) {
  const cached = path ? fileCache.get(path) : undefined;
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const current = state.path === path;
  const settled =
    cached !== undefined || (current && (state.rows !== undefined || Boolean(state.error)));
  const rows =
    cached !== undefined ? cached : current && state.rows !== undefined ? state.rows : empty;
  useEffect(() => {
    if (!path || settled) return;
    let cancelled = false;
    loader(path)
      .then((data) => {
        if (!cancelled) setState({ path, rows: data });
      })
      .catch(() => {
        if (!cancelled) setState({ path, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [path, attempt, settled, loader]);
  return {
    rows,
    loading: Boolean(path && !settled),
    error: Boolean(path && cached === undefined && current && state.error),
    retry: () => { setState({}); setAttempt(n => n + 1); },
  };
}

export function isDefaultSteamPage(search) {
  const params = new URLSearchParams(search);
  return !["s", "publisher", "deck", "low"].some(key => params.get(key))
    && (params.get("genre") || "All Genres") === "All Genres"
    && (params.get("price") || "All Price Range") === "All Price Range"
    && (params.get("sort") || "Popular") === "Popular"
    && (params.get("page") || "1") === "1";
}

export function useSteamCatalog(active, search) {
  const catalog = useSteamFile(active ? catalogPath : null);
  const preview = useSteamFile(
    active && (catalog.loading || catalog.error) && isDefaultSteamPage(search) ? firstPath : null
  );
  if (catalog.loading && preview.rows.length) {
    return { ...catalog, rows: preview.rows, loading: false, partial: true };
  }
  // Keep the small preview usable when the full catalog request fails.
  if (catalog.error && preview.rows.length) {
    return { ...catalog, rows: preview.rows, partial: false };
  }
  return catalog;
}

// Which static file feeds the /steam list for the current filters and page.
// Unfiltered Popular / New Discounts pages come from 400-card chunk files; the
// all-time-low filters use the compact lows subset; everything else needs the
// full catalog.
export function steamListSource({
  sort = "Popular",
  page = 1,
  lowFilter = "",
  searchQuery = "",
  publisherFilter = "",
  filterField = "",
  deckFilter = "",
  priceRangeDropDown = "All Price Range",
  typeNarrowed = false,
} = {}) {
  if (lowFilter === "new_low" || lowFilter === "matches_low") {
    return { kind: "lows", path: lowsPath, offset: 0 };
  }
  const narrowed = Boolean(lowFilter || searchQuery || publisherFilter || filterField || deckFilter || typeNarrowed)
    || priceRangeDropDown !== "All Price Range";
  if (!narrowed) {
    const pageNumber = Math.max(1, Math.floor(Number(page) || 1));
    const chunk = Math.floor((pageNumber - 1) / CHUNK_PAGES);
    const offset = chunk * STEAM_CHUNK_SIZE;
    if (sort === "Popular") {
      return { kind: "chunk", path: popularChunkPath(chunk), offset };
    }
    if (sort === "New Discounts") {
      return { kind: "chunk", path: newDiscountsChunkPath(chunk), offset };
    }
  }
  return { kind: "catalog", path: catalogPath, offset: 0 };
}

export function useSteamMeta(active) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const current = state.active === active;
  const meta = steamMeta || (current && state.meta) || null;
  const error = Boolean(active && !meta && current && state.error);
  const settled = Boolean(meta || error);
  useEffect(() => {
    if (!active || settled) return;
    let cancelled = false;
    loadSteamMeta()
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

// Loads the Steam list data for the current sort/filters/page, falling back to
// the full catalog when chunk or low-subset files are unavailable.
export function useSteamList(active, options = {}) {
  const metaState = useSteamMeta(Boolean(active));
  const meta = metaState.meta;
  const pageNumber = Math.max(1, Math.floor(Number(options.page) || 1));
  const maxPage = meta ? Math.max(1, Math.ceil(meta.total / STEAM_PAGE_SIZE)) : null;
  const requestPage = maxPage ? Math.min(pageNumber, maxPage) : pageNumber;
  const wanted = active ? steamListSource({ ...options, page: requestPage }) : null;
  const wantedKey = wanted ? `${wanted.kind}:${wanted.path}` : "";
  const wantedKind = wanted ? wanted.kind : "";
  const [failures, setFailures] = useState({});
  const failed = Boolean(wantedKey && failures[wantedKey]);
  const staleMeta = Boolean(meta && meta.chunkSize !== STEAM_CHUNK_SIZE);
  const fallback = Boolean(wanted && wantedKind !== "catalog"
    && (failed || metaState.error || staleMeta));
  const source = !wanted ? null : fallback
    ? { kind: "catalog", path: catalogPath, offset: 0 }
    : wanted;
  // Chunk offsets depend on meta.total clamping, so wait for meta before requesting a chunk.
  const ready = Boolean(source && (source.kind !== "chunk" || meta));
  const file = useSteamFile(
    ready ? source.path : null,
    source && source.kind !== "catalog" ? loadSteamListFile : loadSteamFile
  );

  useEffect(() => {
    if (!active || !wantedKind || wantedKind === "catalog" || !file.error) return;
    setFailures((prev) => (prev[wantedKey] ? prev : { ...prev, [wantedKey]: true }));
  }, [active, wantedKind, wantedKey, file.error]);

  const chunked = Boolean(source && source.kind === "chunk");
  const loading = Boolean(active && (
    file.loading
    || (source && !ready)
    || (file.error && wantedKind && wantedKind !== "catalog")
  ));
  return {
    rows: active && source ? file.rows : empty,
    total: chunked && meta ? meta.total : null,
    offset: chunked ? source.offset : 0,
    cover: active && meta ? meta.cover || null : null,
    loading,
    error: Boolean(active && source && source.kind === "catalog" && file.error),
    retry: () => {
      setFailures({});
      file.retry();
      metaState.retry();
    },
  };
}

export function useSteamGame(appid) {
  const valid = /^[0-9]{1,10}$/.test(appid);
  const result = useSteamFile(valid ? steamBucketPath(appid) : null);
  return { ...result, item: result.rows.find(game => game.appid === appid) };
}

// Compact home page summary exported by steam-catalog/exportSteam.py:
// { count, trending: [rows], new: [rows] }.
export async function readSteamHome(path = homePath, signal) {
  const data = await fetchJsonRetry(path, { signal, priority: "high" });
  if (!data || typeof data !== "object" || Array.isArray(data)
    || !Array.isArray(data.trending) || !Array.isArray(data.new)) {
    throw new Error("Invalid Steam home data");
  }
  return {
    count: Number(data.count) || 0,
    trending: data.trending.map(toSteamCard),
    new: data.new.map(toSteamCard),
  };
}

export function useSteamHome(active) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const metaState = useSteamMeta(active);
  const ready = state.active === active && Boolean(state.data || state.error);
  useEffect(() => {
    if (!active || ready) return;
    const controller = new AbortController();
    readSteamHome(homePath, controller.signal)
      .then(data => { if (!controller.signal.aborted) setState({ active, data }); })
      .catch(() => { if (!controller.signal.aborted) setState({ active, error: true }); });
    return () => controller.abort();
  }, [active, attempt, ready]);
  const current = state.active === active;
  const metaTotal = metaState.meta ? metaState.meta.total : null;
  const data = current && state.data ? { ...state.data, total: metaTotal ?? state.data.count } : null;
  return {
    data,
    loading: Boolean(active && (
      !current || (!state.data && !state.error) || (!metaTotal && !metaState.error)
    )),
    error: Boolean(current && state.error),
    retry: () => { setState({}); setAttempt(n => n + 1); metaState.retry(); },
  };
}

