export const LOW_FILTER_VALUES = ["new_low", "matches_low", "not_low"];
export const PLATFORM_FILTER_VALUES = ["Switch", "Switch 2", "Playstation", "Steam"];
export const CONTENT_TYPE_VALUES = ["Base", "DLC", "Bundle"];
export const DEFAULT_TYPE_FILTER = CONTENT_TYPE_VALUES;
// Switch lists can include off-sale titles ("all"). An absent value means
// "auto": /switch and /switch-2 default to all games; searching also defaults
// to all games, on-sale only otherwise.
export const SALE_SCOPE_VALUES = ["sale", "all"];

export function defaultSaleScopeForPath(pathname) {
  const path = normalizePathname(pathname);
  return path === "/switch" || path === "/switch-2" ? "all" : "sale";
}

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

// The sort option was renamed from "Latest Release" to "New Releases"; keep
// old bookmarks and shared links working.
const SORT_ALIASES = { "Latest Release": "New Releases" };

export function normalizeSortLabel(value) {
  const label = String(value || "").trim();
  if (!label) return "Popular";
  return SORT_ALIASES[label] || label;
}

export function readSortParam(params) {
  return normalizeSortLabel(readQueryParam(params, "sort", "Popular"));
}

// Price labels such as "P3001+" carry a plus sign; buildCatalogQuery writes it
// as %2B, and a literal '+' in a typed URL is decoded by URLSearchParams as a
// space. Keep the open-ended label intact instead of falling back to Any price.
export function readPriceParam(params) {
  const raw = params.get("price");
  if (raw == null) return "All Price Range";
  const value = raw.trim();
  if (!value) return "All Price Range";
  if (/^P\d+$/.test(value) && /\s$/.test(raw)) return `${value}+`;
  return value;
}

export function parseRegionList(value) {
  return String(value || "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
}

export function parsePlatformList(value) {
  const requested = String(value || "")
    .split(",")
    .map((platform) => platform.trim().toLowerCase());
  const selected = PLATFORM_FILTER_VALUES.filter((platform) => requested.includes(platform.toLowerCase()));
  // Steam is a separate catalog and cannot be combined with console platforms.
  return selected.includes("Steam") ? ["Steam"] : selected;
}

export function parseTypeList(value) {
  const requested = String(value || "")
    .split(",")
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean);
  if (!requested.length) return [...CONTENT_TYPE_VALUES];
  const selected = CONTENT_TYPE_VALUES.filter((type) => requested.includes(type.toLowerCase()));
  return selected.length ? selected : [...CONTENT_TYPE_VALUES];
}

export function isDefaultTypeFilter(typeFilter) {
  const list = Array.isArray(typeFilter) ? typeFilter : parseTypeList(typeFilter);
  return CONTENT_TYPE_VALUES.every((type) =>
    list.some((value) => String(value).toLowerCase() === type.toLowerCase())
  );
}

// Page heading shown above the card list, derived from the active filters.
// Specific sort combinations mirror the home sections (e.g. Trending Switch
// Games, New PlayStation Discounts); any other sort falls back to the default
// heading for the selected platform(s). With no platform filter ("All
// Platforms") the heading is "All Console Games"; mixed console selections
// have no heading. While a search is active the heading stays in place but
// uses the plain platform heading, since results are search matches rather
// than trending/new lists.
export function catalogListHeading({
  platformField,
  latestDropDown = "Popular",
  searchQuery = "",
} = {}) {
  const searching = Boolean(String(searchQuery || "").trim());
  const selected = (Array.isArray(platformField)
    ? platformField
    : platformField ? [platformField] : [])
    .map((platform) => String(platform).trim().toLowerCase());
  const sortHeading = (popular, newDiscounts, newReleases = "") => {
    if (searching) return "";
    if (latestDropDown === "Popular") return popular;
    if (latestDropDown === "New Discounts") return newDiscounts;
    if (latestDropDown === "New Releases") return newReleases;
    return "";
  };
  const bothSwitch = selected.length === 2
    && selected.includes("switch")
    && selected.includes("switch 2");
  if (bothSwitch) {
    return sortHeading("Trending Switch Games", "New Switch Discounts") || "Switch Games";
  }
  if (selected.length === 1) {
    const platform = selected[0];
    if (platform === "playstation") {
      return sortHeading("Trending PlayStation Games", "New PlayStation Discounts")
        || "PlayStation Games";
    }
    if (platform === "steam") {
      return sortHeading("Trending Steam Games", "New Steam Discounts") || "Steam Games";
    }
    if (platform === "switch") {
      return sortHeading("", "", "New Switch Games") || "Switch Games";
    }
    if (platform === "switch 2") {
      return sortHeading("", "", "New Switch 2 Games") || "Switch 2 Games";
    }
  }
  // No platform filter selected = the full console catalog ("All Platforms").
  if (selected.length === 0) return "All Console Games";
  return "";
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
  platformField = "",
  typeFilter = [],
  regionFilter = {},
  page = 1,
  hasPageParam = false,
} = {}) {
  const params = new URLSearchParams();
  const { include = [], available = [], exclude = [] } = regionFilter || {};
  if (searchQuery) params.set("s", searchQuery);
  if (publisherFilter) params.set("publisher", publisherFilter);
  if (genreDropDown && genreDropDown !== "All Genres") params.set("genre", genreDropDown);
  if (latestDropDown) params.set("sort", latestDropDown);
  if (priceRangeDropDown && priceRangeDropDown !== "All Price Range") {
    params.set("price", priceRangeDropDown);
  }
  if (normalizePathname(pathname) === "/steam" && deckFilter) params.set("deck", deckFilter.toLowerCase());
  const selectedPlatforms = parsePlatformList(
    Array.isArray(platformField) ? platformField.join(",") : platformField
  );
  const normalizedPath = normalizePathname(pathname);
  // /allgames writes any explicit platform selection; the single-platform
  // list routes only write it for combined console selections (home sections).
  if (
    (normalizedPath === "/allgames" && selectedPlatforms.length)
    || selectedPlatforms.length > 1
  ) {
    params.set("platforms", selectedPlatforms.join(","));
  }
  if (!isDefaultTypeFilter(typeFilter)) {
    params.set(
      "type",
      (Array.isArray(typeFilter) ? typeFilter : parseTypeList(typeFilter))
        .map((type) => String(type).toLowerCase())
        .join(",")
    );
  }
  if (lowFilter) params.set("low", lowFilter);
  // Omit show when it matches that route's default scope.
  if (
    SALE_SCOPE_VALUES.includes(saleScope)
    && saleScope !== defaultSaleScopeForPath(pathname)
  ) {
    params.set("show", saleScope);
  }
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
