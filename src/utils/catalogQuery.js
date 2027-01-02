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

// Platform choices offered by the search bar picker (the old home page pills).
export const SEARCH_PLATFORM_KEYS = ["all", "switch", "playstation", "steam"];

// Normalizes a home platform key, list platform filter value ("Switch 2",
// ["Switch", "Switch 2"], "Playstation", ...) or platform label to the search
// bar platform key. Unknown or empty values mean every console ("all").
export function searchPlatformKey(value) {
  if (Array.isArray(value)) return searchPlatformKey(value[0] || "");
  const key = String(value || "").trim().toLowerCase();
  if (key === "switch" || key === "switch 2" || key === "nintendo switch" || key === "nintendo switch 2") {
    return "switch";
  }
  if (key === "playstation" || key === "playstation 4" || key === "playstation 5") {
    return "playstation";
  }
  if (key === "steam") return "steam";
  return "all";
}

// Destination for a submitted search. An explicit platformChoice (the search
// bar picker on a list page) wins; on the home page the selected platform key
// decides; list routes without a picker choice keep their own platform (a
// combined Switch 1 + Switch 2 selection stays combined).
export function resolveSearchTarget({
  pathname = "/",
  homePlatform = "",
  platforms = "",
  platformChoice = "",
} = {}) {
  const path = normalizePathname(pathname);
  const routeTarget = (targetPath, platformField) => ({
    pathname: targetPath,
    platforms: [],
    platformField,
    platformLabel: platformField || "All Platforms",
  });
  const switchTarget = (targetPath, selected) => ({
    pathname: targetPath,
    platforms: selected,
    platformField: selected,
    platformLabel: selected.length > 1 ? `${selected.length} Platforms` : selected[0],
  });
  const choiceTarget = (key) => {
    if (key === "switch") return switchTarget("/switch", ["Switch", "Switch 2"]);
    if (key === "playstation") return routeTarget("/playstation", "Playstation");
    if (key === "steam") return routeTarget("/steam", "Steam");
    return routeTarget("/allgames", "");
  };

  if (platformChoice) return choiceTarget(searchPlatformKey(platformChoice));

  if (path === "/") return choiceTarget(searchPlatformKey(homePlatform));
  if (path === "/steam") return routeTarget("/steam", "Steam");
  if (path === "/playstation") return routeTarget("/playstation", "Playstation");
  if (path === "/switch" || path === "/switch-2") {
    const selected = parsePlatformList(Array.isArray(platforms) ? platforms.join(",") : platforms);
    if (selected.includes("Switch") && selected.includes("Switch 2")) {
      return switchTarget(path, ["Switch", "Switch 2"]);
    }
    return routeTarget(path, path === "/switch" ? "Switch" : "Switch 2");
  }
  return routeTarget("/allgames", "");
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

// Page heading shown above the card list: the platform name for the current
// selection. One platform per name ("Switch Games"), Switch 1 + Switch 2
// together as "Switch Games", other console combinations joined with "&"
// ("Switch & PlayStation Games"), and every console (or none selected, the
// "All Platforms" view) as "All Console Games".
const PLATFORM_HEADING_LABELS = {
  "switch": "Switch",
  "switch 2": "Switch 2",
  "playstation": "PlayStation",
  "steam": "Steam",
};

export function catalogListHeading({ platformField } = {}) {
  const selected = [...new Set((Array.isArray(platformField)
    ? platformField
    : platformField ? [platformField] : [])
    .map((platform) => String(platform).trim().toLowerCase())
    .filter(Boolean))];
  if (selected.length === 0) return "All Console Games";
  if (selected.length === 1) {
    const label = PLATFORM_HEADING_LABELS[selected[0]];
    return label ? `${label} Games` : "";
  }
  const bothSwitch = selected.length === 2
    && selected.includes("switch")
    && selected.includes("switch 2");
  if (bothSwitch) return "Switch Games";
  const consoles = ["switch", "switch 2", "playstation"];
  if (consoles.every((platform) => selected.includes(platform))) return "All Console Games";
  const labels = consoles
    .filter((platform) => selected.includes(platform))
    .map((platform) => PLATFORM_HEADING_LABELS[platform]);
  return labels.length === selected.length ? `${labels.join(" & ")} Games` : "";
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
