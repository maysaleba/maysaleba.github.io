import { useEffect, useState } from "react";

const bucketCount = 512;
const empty = [];
const defaultRoot = process.env.NODE_ENV === "production"
  ? "/steam-catalog/steam-data"
  : `${process.env.PUBLIC_URL || ""}/steam-data`;
const dataRoot = (process.env.REACT_APP_STEAM_DATA_URL || defaultRoot).replace(/\/+$/, "");
const firstPath = `${dataRoot}/first.json.gz`;
const catalogPath = `${dataRoot}/catalog.json.gz`;
const homePath = `${dataRoot}/home.json.gz`;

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
export function toSteamCard(game, index, rows) {
  const reviewConfidence = wilsonScore(game.review_percent, game.review_count);
  const lastRank = rows?.[rows.length - 1]?.steam_rank ?? game.steam_rank;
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

export async function readSteamData(path, signal) {
  const response = await fetch(path, { signal, priority: path === firstPath ? "high" : "auto" });
  if (!response.ok) throw new Error("Steam data unavailable");
  // Some hosts automatically decode .gz files via Content-Encoding.
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body = bytes[0] === 31 && bytes[1] === 139
    ? new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream("gzip"))
    : bytes;
  const rows = await new Response(body).json();
  if (!Array.isArray(rows)) throw new Error("Invalid Steam data");
  return path === catalogPath || path === firstPath ? rows.map(toSteamCard) : rows;
}

// Decoded files stay in memory so revisiting a game (or prefetching on hover)
// does not refetch and reparse the same bucket.
const fileCache = new Map();
const pendingReads = new Map();

function loadSteamFile(path) {
  if (fileCache.has(path)) return Promise.resolve(fileCache.get(path));
  if (pendingReads.has(path)) return pendingReads.get(path);
  const promise = readSteamData(path, undefined)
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

export function steamBucketPath(appid) {
  return `${dataRoot}/${Number(appid) % bucketCount}.json.gz`;
}

export function prefetchSteamGame(appid) {
  if (!/^[0-9]{1,10}$/.test(String(appid ?? ""))) return Promise.resolve(empty);
  return loadSteamFile(steamBucketPath(appid)).catch(() => empty);
}

function useSteamFile(path) {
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
    loadSteamFile(path)
      .then((data) => {
        if (!cancelled) setState({ path, rows: data });
      })
      .catch(() => {
        if (!cancelled) setState({ path, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [path, attempt, settled]);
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
  const preview = useSteamFile(catalog.loading && isDefaultSteamPage(search) ? firstPath : null);
  if (catalog.loading && preview.rows.length) {
    return { ...catalog, rows: preview.rows, loading: false, partial: true };
  }
  return catalog;
}

export function useSteamGame(appid) {
  const valid = /^[0-9]{1,10}$/.test(appid);
  const result = useSteamFile(valid ? steamBucketPath(appid) : null);
  return { ...result, item: result.rows.find(game => game.appid === appid) };
}

// Compact home page summary exported by steam-catalog/exportSteam.py:
// { count, trending: [rows], new: [rows] }.
export async function readSteamHome(path = homePath, signal) {
  const response = await fetch(path, { signal, priority: "high" });
  if (!response.ok) throw new Error("Steam home data unavailable");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body = bytes[0] === 31 && bytes[1] === 139
    ? new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream("gzip"))
    : bytes;
  const data = await new Response(body).json();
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
  return {
    data: current && state.data ? state.data : null,
    loading: Boolean(active && (!current || (!state.data && !state.error))),
    error: Boolean(current && state.error),
    retry: () => { setState({}); setAttempt(n => n + 1); },
  };
}

