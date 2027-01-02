import { parsePriceRange } from "./catalogFilterValues";

const CONSOLE_PLATFORMS = ["Switch", "Switch 2", "Playstation"];
const SWITCH_PLATFORMS = ["Switch", "Switch 2"];

// Preset-owned filter defaults. Applying a preset resets every preset-owned
// filter to these values first, so presets are mutually exclusive: only one
// combination can be active at a time.
const DEFAULT_PRESET_FILTERS = {
  region: { include: [], available: [], exclude: [] },
  sort: "Popular",
  saleScope: "",
  price: "All Price Range",
  low: "",
};

// Predefined filter combinations for the list page presets bar. A preset with
// `platforms` only shows while one of those platforms is part of the current
// selection, so the bar adapts to the platform the list is showing.
export const CATALOG_PRESETS = [
  {
    id: "best-ph-deals",
    label: "Best PH Deals",
    description: "Switch and/or Switch 2, Philippines region, Popular, Sale only",
    platforms: SWITCH_PLATFORMS,
    filters: {
      region: { include: ["PH"], available: [], exclude: [] },
      sort: "Popular",
      saleScope: "sale",
    },
  },
  {
    id: "below-p1000",
    label: "Below P1000",
    description: "Any platform, price P0 to P1,000",
    filters: { price: "P0-1,000" },
  },
  {
    id: "historical-lows",
    label: "Historical Lows",
    description: "Any platform, new historical low",
    filters: { low: "new_low" },
  },
];

function toPlatformList(platformField) {
  return (Array.isArray(platformField) ? platformField : platformField ? [platformField] : [])
    .map((platform) => String(platform || "").trim())
    .filter(Boolean);
}

// Mirrors the platform pill in FilterDropDown: an empty selection means every
// console platform is listed (the unfiltered "All Platforms" view).
export function catalogPlatformSelection(platformField, platformDropDown = "") {
  const raw = toPlatformList(platformField);
  if (raw.includes("Steam")) return ["Steam"];
  const consoles = CONSOLE_PLATFORMS.filter((platform) => raw.includes(platform));
  if (consoles.length) return consoles;
  if (platformDropDown === "Steam") return ["Steam"];
  const labelled = CONSOLE_PLATFORMS.find((platform) => platform === platformDropDown);
  return labelled ? [labelled] : [];
}

function presetAppliesTo(preset, selection) {
  if (!preset.platforms) return true;
  // Platform-scoped presets (Best PH Deals) only show when one of their
  // platforms is explicitly selected; the unfiltered "All Platforms" view
  // hides them.
  return selection.some((platform) => preset.platforms.includes(platform));
}

export function visibleCatalogPresets(platformField, platformDropDown = "") {
  const selection = catalogPlatformSelection(platformField, platformDropDown);
  return CATALOG_PRESETS.filter((preset) => presetAppliesTo(preset, selection));
}

// Platform selection a preset keeps active. Scoped presets narrow a mixed
// selection to their own platforms (or pick all of them when nothing is
// selected); any-platform presets leave the selection untouched (null).
export function resolvePresetPlatforms(preset, platformField, platformDropDown = "") {
  if (!preset.platforms) return null;
  const selection = catalogPlatformSelection(platformField, platformDropDown)
    .filter((platform) => preset.platforms.includes(platform));
  return selection.length ? selection : [...preset.platforms];
}

export function presetPlatformLabel(platforms = []) {
  if (!platforms.length) return "All Platforms";
  return platforms.length === 1 ? platforms[0] : `${platforms.length} Platforms`;
}

// Full preset-owned filter state to apply: the preset's own values on top of
// the defaults, so filters from a previously selected preset are cleared.
export function resolvePresetFilters(preset) {
  return { ...DEFAULT_PRESET_FILTERS, ...(preset?.filters || {}) };
}

// Preset-owned filters back at their defaults (clicking an active preset again
// clears them). The platform selection is not a preset-owned filter, so it
// stays as it is.
export function defaultPresetFilters() {
  return { ...DEFAULT_PRESET_FILTERS, region: { include: [], available: [], exclude: [] } };
}

// [min, max] price bounds the preset applies through onPriceRangeBoundsChange.
export function presetPriceBounds(preset) {
  const [min, max] = parsePriceRange(resolvePresetFilters(preset).price);
  return [min, max];
}

function sameList(current = [], expected = []) {
  return current.length === expected.length && expected.every((value) => current.includes(value));
}

export function isCatalogPresetActive(preset, state = {}) {
  const filters = resolvePresetFilters(preset);
  const region = state.regionFilter || {};
  const include = Array.isArray(region.include) ? region.include : [];
  const available = Array.isArray(region.available) ? region.available : [];
  const exclude = Array.isArray(region.exclude) ? region.exclude : [];
  if (!sameList(include, filters.region.include) || available.length || exclude.length) {
    return false;
  }
  if ((state.latestDropDown || "Popular") !== filters.sort) return false;
  const expectedSaleScope = filters.saleScope
    || (String(state.searchQuery || "").trim() ? "all" : state.defaultSaleScope || "sale");
  if ((state.effectiveSaleScope || "sale") !== expectedSaleScope) return false;
  if (state.priceRangeDropDown !== filters.price) return false;
  if ((state.lowFilter || "") !== filters.low) return false;
  if (preset.platforms) {
    const selection = catalogPlatformSelection(state.platformField, state.platformDropDown);
    if (!selection.length || selection.some((platform) => !preset.platforms.includes(platform))) {
      return false;
    }
  }
  return true;
}
