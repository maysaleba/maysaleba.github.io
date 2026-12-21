export const LOW_FILTER_VALUES = ["new_low", "matches_low", "not_low"];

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

export const DECK_RATINGS = ["Verified", "Playable", "Unsupported", "Unknown"];

export function readDeckFilter(params) {
  const requested = params.get("deck")?.toLowerCase();
  return DECK_RATINGS.find(rating => rating.toLowerCase() === requested) || "";
}
