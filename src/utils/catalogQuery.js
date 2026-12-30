export const LOW_FILTER_VALUES = ["new_low", "matches_low", "not_low"];
// Switch lists can include off-sale titles ("all"). An absent value means
// "auto": show all games when searching, on-sale only otherwise.
export const SALE_SCOPE_VALUES = ["sale", "all"];

// Route paths are compared without a trailing slash. GitHub Pages redirects
// directory routes (/steam -> /steam/), so normalize before matching.
export function normalizePathname(pathname) {
  const trimmed = String(pathname || "").replace(/\/+$/, "");
  return trimmed || "/";
}

export function readQueryParam(params, key, defaultValue = "") {
  const raw = params.get(key);
  if (raw == null) return defaultValue;
  return decodeURIComponent(raw.replace(/\+/g, " "));
}

export function parseRegionList(value) {
  return String(value || "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
}

export function readLowFilter(params) {
  const value = params.get("low");
  return LOW_FILTER_VALUES.includes(value) ? value : "";
}

export function readSaleScope(params) {
  const value = params.get("show");
  return SALE_SCOPE_VALUES.includes(value) ? value : "";
}

export const DECK_RATINGS = ["Verified", "Playable", "Unsupported", "Unknown"];

export function readDeckFilter(params) {
  const requested = params.get("deck")?.toLowerCase();
  return DECK_RATINGS.find(rating => rating.toLowerCase() === requested) || "";
}

// Builds the list-page query string from filter state. Shared by the URL sync
// effect and the pagination links so both emit the same parameters.
export function buildCatalogQuery({
  pathname = "/",
  searchQuery = "",
  publisherFilter = "",
  genreDropDown = "",
  latestDropDown = "",
  priceRangeDropDown = "",
  deckFilter = "",
  lowFilter = "",
  saleScope = "",
  regionFilter = {},
  page = 1,
  hasPageParam = false,
} = {}) {
  const params = new URLSearchParams();
  const { include = [], available = [], exclude = [] } = regionFilter || {};
  if (searchQuery) params.set("s", searchQuery);
  if (publisherFilter) params.set("publisher", publisherFilter);
  if (genreDropDown) params.set("genre", genreDropDown);
  if (latestDropDown) params.set("sort", latestDropDown);
  if (priceRangeDropDown) params.set("price", priceRangeDropDown);
  if (normalizePathname(pathname) === "/steam" && deckFilter) params.set("deck", deckFilter.toLowerCase());
  if (lowFilter) params.set("low", lowFilter);
  if (SALE_SCOPE_VALUES.includes(saleScope)) params.set("show", saleScope);
  if (include.length) params.set("regionIn", include.join(","));
  if (available.length) params.set("regionAv", available.join(","));
  if (exclude.length) params.set("regionEx", exclude.join(","));
  if (include.length === 1 && !available.length && !exclude.length) {
    params.set("region", include[0]);
  }

  const safePage = Math.max(1, Number.isFinite(page) ? page : 1);
  if (safePage > 1 || hasPageParam) params.set("page", String(safePage));

  return params.toString();
}
