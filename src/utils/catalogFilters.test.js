import { contentTypeOf, createCatalogFilterContext, matchesCatalogFilters } from "./catalogFilters";

const context = (routePlatformField) => createCatalogFilterContext({
  filterField: "",
  searchQuery: "",
  publisherFilter: "",
  routePlatformField,
  priceRangeDropDown: "All Price Range",
  priceRangeField: 99999,
  priceRangeLow: 0,
  priceRangeLowExclusive: false,
  regionFilter: { include: [], available: [], exclude: [] },
  latestDropDown: "Popular",
  deckFilter: "",
  lowFilter: "",
  typeFilter: undefined,
  rates: {},
  saleStatus: {},
});

const helpers = {};
const game = (platform) => ({ platform, Title: `${platform} game`, genre: "Action" });

test("platform filter allows selected console combinations only", () => {
  const selected = context(["Switch", "Playstation"]);
  expect(matchesCatalogFilters(game("Nintendo Switch"), selected, helpers)).toBe(true);
  expect(matchesCatalogFilters(game("Playstation"), selected, helpers)).toBe(true);
  expect(matchesCatalogFilters(game("Nintendo Switch 2"), selected, helpers)).toBe(false);
  expect(matchesCatalogFilters(game("Steam"), selected, helpers)).toBe(false);
});

test("platform filter preserves single-platform and all-platform behavior", () => {
  expect(matchesCatalogFilters(game("Nintendo Switch 2"), context("Switch 2"), helpers)).toBe(true);
  expect(matchesCatalogFilters(game("Nintendo Switch"), context("Switch 2"), helpers)).toBe(false);
  expect(matchesCatalogFilters(game("Steam"), context(""), helpers)).toBe(true);
});

test("content type filter includes Base, DLC, and Bundle by default", () => {
  const base = { ...game("Nintendo Switch"), ESRBRating: "GAME" };
  const dlc = { ...game("Nintendo Switch"), ESRBRating: "Individual" };
  const bundle = { ...game("Nintendo Switch"), ESRBRating: "ROM Bundle" };
  const steam = game("Steam");
  expect(contentTypeOf(base)).toBe("Base");
  expect(contentTypeOf(dlc)).toBe("DLC");
  expect(contentTypeOf(bundle)).toBe("Bundle");
  expect(contentTypeOf(steam)).toBe("Base");

  const all = context("");
  for (const review of [base, dlc, bundle, steam]) {
    expect(matchesCatalogFilters(review, all, helpers)).toBe(true);
  }

  const baseOnly = createCatalogFilterContext({
    filterField: "",
    searchQuery: "",
    publisherFilter: "",
    routePlatformField: "",
    priceRangeDropDown: "All Price Range",
    priceRangeField: 99999,
    priceRangeLow: 0,
    priceRangeLowExclusive: false,
    regionFilter: { include: [], available: [], exclude: [] },
    latestDropDown: "Popular",
    deckFilter: "",
    lowFilter: "",
    typeFilter: ["Base"],
    rates: {},
    saleStatus: {},
  });
  expect(matchesCatalogFilters(base, baseOnly, helpers)).toBe(true);
  expect(matchesCatalogFilters(dlc, baseOnly, helpers)).toBe(false);
  expect(matchesCatalogFilters(bundle, baseOnly, helpers)).toBe(false);
  expect(matchesCatalogFilters(steam, baseOnly, helpers)).toBe(true);
});
