export const LOW_FILTER_VALUES = ["new_low", "matches_low", "not_low"];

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
