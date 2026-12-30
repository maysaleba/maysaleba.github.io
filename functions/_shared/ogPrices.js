// Price rows for the OG card. Mirrors what the site's detail pages show so the
// card and the page never disagree:
//   - Switch: src/utils/switchPrices.js (same module the site uses) with the
//     regions that have no Eneba gift card hidden, exactly like the collapsed
//     price table on the page.
//   - PlayStation: the six storefronts from GameDetailsPage#getPsRows.
//   - Steam: the Philippines price only (Steam catalog export is PH-only).
import {
  isSwitchFreeGame,
  switchFreeRegions,
  switchRegionPrices,
} from "../../src/utils/switchPrices.js";

const RATES_URL =
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";

// Regions without a gift card are collapsed out of the site's top-3 table.
const NO_GIFT_CARD = new Set([
  "Colombia",
  "Malaysia",
  "Peru",
  "New Zealand",
  "Singapore",
  "South Africa",
  "Thailand",
]);

export const MEDAL_YARD = ["gold", "silver", "bronze"];

export async function loadRates(fetcher = fetch) {
  // No cacheEverything/cacheTtl override: that could pin a transient error
  // response in the cache for hours, breaking every card in that colo. The CDN
  // already serves this file with long cache headers on success.
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetcher(RATES_URL);
      if (!response.ok) throw new Error(`rates unavailable (${response.status})`);
      const json = await response.json();
      const usd = json?.usd || {};
      const rates = {};
      for (const [currency, value] of Object.entries(usd)) {
        rates[currency.toUpperCase()] = value;
      }
      if (!rates.PHP) throw new Error("rates missing PHP");
      return rates;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  throw lastError;
}

export function pesoSuffix(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? `\u20b1${Math.ceil(amount)}` : "";
}

// Price may be a number (Switch/PS region fields) or a formatted string
// (Steam's original_price, e.g. "₱1,250.00"). Empty/null is 0, never NaN.
function priceAmount(value) {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : 0;
  const amount = Number(String(value).replace(/[^0-9.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

// Same parsing as src/utils/regionalPrices.js#parseTurkeyPrice.
export function parseTurkeyPrice(value) {
  if (value === undefined || value === null || value === "" || value === "null") return "";
  return Number(String(value).replace(".", "")) / 100;
}

export function switchRows(card, rates) {
  // Free games (every region price 0) show "Free" rows instead of the
  // no-deal box the card would otherwise draw when there are no prices.
  if (isSwitchFreeGame(card)) {
    return switchFreeRegions(card)
      .filter((row) => !row.excluded && !NO_GIFT_CARD.has(row.label))
      .slice(0, 3)
      .map((row, index) => ({
        medal: MEDAL_YARD[index],
        flag: row.code,
        name: row.label,
        price: "Free",
      }));
  }
  return switchRegionPrices(card, rates)
    .filter((row) => !row.excluded && !NO_GIFT_CARD.has(row.label))
    .filter((row) => Number.isFinite(row.displayPhp) && row.displayPhp > 0)
    .sort((a, b) => a.displayPhp - b.displayPhp)
    .slice(0, 3)
    .map((row, index) => ({
      medal: MEDAL_YARD[index],
      flag: row.code,
      name: row.label,
      price: pesoSuffix(row.displayPhp),
    }));
}

const PS_STOREFRONTS = [
  { flag: "ID", name: "Indonesia", currency: "IDR", sale: "idSalePrice", price: "idPrice" },
  { flag: "IN", name: "India", currency: "INR", sale: "inSalePrice", price: "inPrice" },
  { flag: "SG", name: "Singapore", currency: "SGD", sale: "sgSalePrice", price: "sgPrice" },
  { flag: "TR", name: "Turkey", currency: "TRY", sale: "trSalePrice", price: "trPrice", turkey: true },
  { flag: "US", name: "United States", currency: "USD", sale: "usSalePrice", price: "usPrice" },
  { flag: "HK", name: "Hong Kong", currency: "HKD", sale: "hkSalePrice", price: "hkPrice" },
];

export function playstationRows(card, rates) {
  const php = Number(rates?.PHP);
  if (!Number.isFinite(php)) return [];
  return PS_STOREFRONTS.map((store) => {
    const saleRaw = store.turkey ? parseTurkeyPrice(card[store.sale]) : card[store.sale];
    const priceRaw = store.turkey ? parseTurkeyPrice(card[store.price]) : card[store.price];
    const sale = Number(saleRaw || priceRaw);
    const rate = Number(rates?.[store.currency]);
    if (!Number.isFinite(sale) || sale <= 0 || !Number.isFinite(rate) || rate <= 0) return null;
    return { ...store, salePhp: sale * (php / rate) };
  })
    .filter(Boolean)
    .filter((row) => Number.isFinite(row.salePhp) && row.salePhp > 0)
    .sort((a, b) => a.salePhp - b.salePhp)
    .slice(0, 3)
    .map((row, index) => ({
      medal: MEDAL_YARD[index],
      flag: row.flag,
      name: row.name,
      price: pesoSuffix(row.salePhp),
    }));
}

export function steamRows(item) {
  // Off-sale archived cards only have original_price; on-sale cards carry
  // final_price_php (and original_price as the strike-through).
  const final = priceAmount(item?.final_price_php);
  const price = pesoSuffix(final > 0 ? final : priceAmount(item?.original_price));
  if (!price) return [];
  return [{ medal: "gold", flag: "PH", name: "Philippines", price }];
}

// "45%" -> 45, "" -> 0. Steam rows have no PercentOff field, so derive it from
// the formatted original price when present. Both prices must exist for a
// discount: an off-sale Steam card has original_price but no final_price_php.
export function discountPercent(card) {
  const direct = Number(String(card?.PercentOff || "").replace(/[^0-9.]/g, ""));
  if (Number.isFinite(direct) && direct > 0) return Math.round(direct);
  const original = priceAmount(card?.original_price);
  const final = priceAmount(card?.final_price_php);
  if (original > 0 && final > 0 && final < original) {
    return Math.round((1 - final / original) * 100);
  }
  return 0;
}
