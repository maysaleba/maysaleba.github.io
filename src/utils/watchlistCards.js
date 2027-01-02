// Hydrates /watchlist rows with the real home-page cards (GameCard for
// Switch / PlayStation, SteamGameCard for Steam) so each row looks and reads
// exactly like the same game on the home page.
//
// Cost: one small detail bucket per watched game (cached in memory by the
// catalog modules and shared with the game-page prefetch). Steam low-price
// badges live in lows.json.gz, which is fetched only when a watched Steam game
// is on sale.
import { hasActiveSteamDeal } from "./dealStatus";
import { prefetchPlaystationGame } from "./playstationCatalog";
import { loadSteamLows, prefetchSteamGame } from "./steamCatalog";
import { prefetchSwitchGame } from "./switchCatalog";

export function watchKey(platform, game) {
  return `${platform}:${game}`;
}

export function findWatchCard(platform, rows, game) {
  if (!Array.isArray(rows)) return null;
  if (platform === "steam") {
    return rows.find((row) => row && String(row.appid) === String(game)) || null;
  }
  const wanted = String(game || "").toLowerCase();
  return rows.find((row) => row && String(row.Slug || "").toLowerCase() === wanted) || null;
}

// Returns { [watchKey]: catalogCard | null } once every watch has been looked up.
export async function loadWatchCards(watches) {
  const cards = {};
  const list = (Array.isArray(watches) ? watches : []).filter(
    (watch) => watch && watch.platform && watch.game
  );
  await Promise.all(
    list.map(async (watch) => {
      const key = watchKey(watch.platform, watch.game);
      if (Object.prototype.hasOwnProperty.call(cards, key)) return;
      let rows = [];
      if (watch.platform === "switch") rows = await prefetchSwitchGame(watch.game);
      else if (watch.platform === "playstation") rows = await prefetchPlaystationGame(watch.game);
      else if (watch.platform === "steam") rows = await prefetchSteamGame(watch.game);
      cards[key] = findWatchCard(watch.platform, rows, watch.game);
    })
  );
  return cards;
}

function priceAmount(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
  const amount = Number(String(value).replace(/[^0-9.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

// Steam detail buckets carry the price fields but not the discount percentage,
// so derive it from the regular/final prices when it is missing.
export function steamDiscountPercent(card) {
  if (!card || typeof card !== "object") return 0;
  const direct = Math.round(Number(card.discount) || 0);
  if (direct > 0) return direct;
  const final = priceAmount(card.final_price_php);
  const original = priceAmount(card.original_price);
  if (!final || !original || original <= final) return 0;
  return Math.round((1 - final / original) * 100);
}

// Steam bucket row -> the `game` object SteamGameCard renders (same fields the
// home page's Steam rows carry).
export function steamGameForCard(card, lowStatus = null) {
  if (!card || typeof card !== "object") return null;
  return {
    appid: card.appid,
    title: card.title,
    image_url: card.image_url,
    landscape_url: card.landscape_url || null,
    original_price: card.original_price,
    final_price_php: card.final_price_php,
    expiration_date: card.expiration_date,
    steam_deck_status: card.steam_deck_status,
    discount: steamDiscountPercent(card),
    low_status: lowStatus || card.low_status || null,
  };
}

export function hasOnSaleSteamCard(cards) {
  return Object.entries(cards || {}).some(
    ([key, card]) => key.startsWith("steam:") && card && hasActiveSteamDeal(card)
  );
}

// Steam low-price badges (lows.json.gz) as an appid -> low_status Map.
export async function loadSteamLowStatuses() {
  const rows = await loadSteamLows();
  const map = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || row.appid == null) continue;
    if (row.low_status === "new_low" || row.low_status === "matches_low") {
      map.set(String(row.appid), row.low_status);
    }
  }
  return map;
}
