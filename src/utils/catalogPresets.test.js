import {
  CATALOG_PRESETS,
  catalogPlatformSelection,
  isCatalogPresetActive,
  presetPlatformLabel,
  presetPriceBounds,
  resolvePresetFilters,
  resolvePresetPlatforms,
  visibleCatalogPresets,
} from "./catalogPresets";

const labelsFor = (...args) => visibleCatalogPresets(...args).map((preset) => preset.label);
const presetById = (id) => CATALOG_PRESETS.find((preset) => preset.id === id);
const SWITCH_PRESETS = ["Best PH Deals", "Below P1000", "Historical Lows"];
const STEAM_PLAYSTATION_PRESETS = ["Best Deals", "Below P1000", "Historical Lows"];

test("preset row adapts to the selected platform", () => {
  expect(labelsFor("Switch", "Switch")).toEqual(SWITCH_PRESETS);
  expect(labelsFor("Switch 2", "Switch 2")).toEqual(SWITCH_PRESETS);
  expect(labelsFor(["Switch", "Switch 2"], "2 Platforms")).toEqual(SWITCH_PRESETS);
  // An empty selection lists every console platform, so Switch presets apply.
  expect(labelsFor("", "All Platforms")).toEqual(SWITCH_PRESETS);
  expect(labelsFor("Playstation", "Playstation")).toEqual(STEAM_PLAYSTATION_PRESETS);
  expect(labelsFor("Steam", "Steam")).toEqual(STEAM_PLAYSTATION_PRESETS);
  // Mixed console selections show both platform-scoped presets.
  expect(labelsFor(["Switch", "Playstation"], "2 Platforms")).toEqual([
    "Best PH Deals", "Best Deals", "Below P1000", "Historical Lows",
  ]);
  expect(catalogPlatformSelection("", "Steam")).toEqual(["Steam"]);
  expect(catalogPlatformSelection(["Switch", "Steam"])).toEqual(["Steam"]);
});

test("Best PH Deals keeps Switch platforms and narrows mixed selections", () => {
  const bestPhDeals = presetById("best-ph-deals");
  expect(resolvePresetPlatforms(bestPhDeals, "Switch", "Switch")).toEqual(["Switch"]);
  expect(resolvePresetPlatforms(bestPhDeals, "Switch 2", "Switch 2")).toEqual(["Switch 2"]);
  expect(resolvePresetPlatforms(bestPhDeals, ["Switch", "Switch 2"], "2 Platforms"))
    .toEqual(["Switch", "Switch 2"]);
  expect(resolvePresetPlatforms(bestPhDeals, "", "All Platforms")).toEqual(["Switch", "Switch 2"]);
  expect(resolvePresetPlatforms(bestPhDeals, ["Switch", "Playstation"], "2 Platforms"))
    .toEqual(["Switch"]);
  expect(presetPlatformLabel(["Switch", "Switch 2"])).toBe("2 Platforms");
  expect(presetPlatformLabel(["Switch"])).toBe("Switch");
});

test("Best Deals resolves to the Steam or PlayStation selection", () => {
  const bestDeals = presetById("best-deals");
  expect(resolvePresetPlatforms(bestDeals, "Steam", "Steam")).toEqual(["Steam"]);
  expect(resolvePresetPlatforms(bestDeals, "Playstation", "Playstation")).toEqual(["Playstation"]);
  expect(resolvePresetPlatforms(bestDeals, ["Switch", "Playstation"], "2 Platforms"))
    .toEqual(["Playstation"]);
  // Any-platform presets leave whatever platform the page shows untouched.
  expect(resolvePresetPlatforms(presetById("below-p1000"), "Steam", "Steam")).toBeNull();
  expect(resolvePresetPlatforms(presetById("historical-lows"), "", "All Platforms")).toBeNull();
});

test("applying a preset resets every preset-owned filter it does not set", () => {
  expect(resolvePresetFilters(presetById("below-p1000"))).toEqual({
    region: { include: [], available: [], exclude: [] },
    sort: "Popular",
    saleScope: "",
    price: "P0-1,000",
    low: "",
  });
  expect(resolvePresetFilters(presetById("historical-lows"))).toEqual({
    region: { include: [], available: [], exclude: [] },
    sort: "Popular",
    saleScope: "",
    price: "All Price Range",
    low: "new_low",
  });
  expect(resolvePresetFilters(presetById("best-deals"))).toEqual({
    region: { include: [], available: [], exclude: [] },
    sort: "Best Deals",
    saleScope: "",
    price: "All Price Range",
    low: "",
  });
  expect(presetPriceBounds(presetById("below-p1000"))).toEqual([0, 1000]);
  expect(presetPriceBounds(presetById("historical-lows"))).toEqual([0, Number.POSITIVE_INFINITY]);
});

const switchBase = {
  platformField: "Switch",
  platformDropDown: "Switch",
  regionFilter: { include: [], available: [], exclude: [] },
  latestDropDown: "Popular",
  effectiveSaleScope: "all",
  defaultSaleScope: "all",
  searchQuery: "",
  priceRangeDropDown: "All Price Range",
  lowFilter: "",
};

test("only the preset whose full combination is applied reports active", () => {
  const bestPhDeals = presetById("best-ph-deals");
  const applied = { ...switchBase, regionFilter: { include: ["PH"], available: [], exclude: [] }, effectiveSaleScope: "sale" };
  expect(isCatalogPresetActive(bestPhDeals, applied)).toBe(true);
  expect(isCatalogPresetActive(bestPhDeals, { ...applied, effectiveSaleScope: "all" })).toBe(false);
  expect(isCatalogPresetActive(bestPhDeals, { ...applied, latestDropDown: "Best Deals" })).toBe(false);
  expect(isCatalogPresetActive(bestPhDeals, { ...applied, lowFilter: "new_low" })).toBe(false);
  expect(isCatalogPresetActive(bestPhDeals, { ...applied, priceRangeDropDown: "P0-1,000" })).toBe(false);
  expect(isCatalogPresetActive(bestPhDeals, {
    ...applied,
    regionFilter: { include: ["PH", "US"], available: [], exclude: [] },
  })).toBe(false);
  expect(isCatalogPresetActive(bestPhDeals, { ...applied, platformField: ["Switch", "Playstation"] }))
    .toBe(false);

  // Below P1000 and Historical Lows are active even on a route whose default
  // scope is "all" (the preset resets the sale-only toggle).
  expect(isCatalogPresetActive(presetById("below-p1000"), { ...switchBase, priceRangeDropDown: "P0-1,000" }))
    .toBe(true);
  expect(isCatalogPresetActive(presetById("below-p1000"), switchBase)).toBe(false);
  expect(isCatalogPresetActive(presetById("below-p1000"), {
    ...switchBase,
    priceRangeDropDown: "P0-1,000",
    effectiveSaleScope: "sale",
  })).toBe(false);
  expect(isCatalogPresetActive(presetById("historical-lows"), { ...switchBase, lowFilter: "new_low" }))
    .toBe(true);
  expect(isCatalogPresetActive(presetById("historical-lows"), {
    ...switchBase,
    lowFilter: "new_low",
    priceRangeDropDown: "P0-1,000",
  })).toBe(false);

  const steamBase = {
    ...switchBase,
    platformField: "Steam",
    platformDropDown: "Steam",
    effectiveSaleScope: "sale",
    defaultSaleScope: "sale",
  };
  const bestDeals = presetById("best-deals");
  expect(isCatalogPresetActive(bestDeals, { ...steamBase, latestDropDown: "Best Deals" })).toBe(true);
  expect(isCatalogPresetActive(bestDeals, steamBase)).toBe(false);
  expect(isCatalogPresetActive(bestDeals, {
    ...steamBase,
    latestDropDown: "Best Deals",
    priceRangeDropDown: "P0-1,000",
  })).toBe(false);
  // A Steam search defaults the scope to "all" instead of the route default.
  expect(isCatalogPresetActive(bestDeals, {
    ...steamBase,
    latestDropDown: "Best Deals",
    searchQuery: "hades",
    effectiveSaleScope: "all",
  })).toBe(true);
});
