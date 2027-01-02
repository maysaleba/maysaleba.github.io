import {
  contentTypeOf,
  createCatalogFilterContext,
  isFreePriceGame,
  matchesCatalogFilters,
} from "./catalogFilters";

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

const priceContext = (priceRangeDropDown, priceRangeLow, priceRangeField, exclusive, latestDropDown = "Popular") =>
  createCatalogFilterContext({
    filterField: "",
    searchQuery: "",
    publisherFilter: "",
    routePlatformField: "",
    priceRangeDropDown,
    priceRangeField,
    priceRangeLow,
    priceRangeLowExclusive: exclusive,
    regionFilter: { include: [], available: [], exclude: [] },
    latestDropDown,
    deckFilter: "",
    lowFilter: "",
    typeFilter: undefined,
    rates: { PHP: 1, USD: 1 },
    saleStatus: {},
  });

test("price sorting excludes free games", () => {
  const freeSwitch = {
    platform: "Nintendo Switch", Title: "Free Switch", genre: "Action",
    SalePrice: "0", CanadaPrice: "0", _lowestPHP: Number.POSITIVE_INFINITY,
  };
  const paidSwitch = {
    platform: "Nintendo Switch", Title: "Paid Switch", genre: "Action",
    SalePrice: "10", _lowestPHP: 550,
  };
  const freeSteam = { platform: "Steam", Title: "Free Steam", final_price_php: 0, _lowestPHP: 0 };
  const paidSteam = { platform: "Steam", Title: "Paid Steam", final_price_php: 250, _lowestPHP: 250 };

  for (const sort of ["Price ↑", "Price ↓"]) {
    const context = priceContext("All Price Range", 0, 99999, false, sort);
    expect(matchesCatalogFilters(freeSwitch, context, helpers)).toBe(false);
    expect(matchesCatalogFilters(freeSteam, context, helpers)).toBe(false);
    expect(matchesCatalogFilters(paidSwitch, context, helpers)).toBe(true);
    expect(matchesCatalogFilters(paidSteam, context, helpers)).toBe(true);
  }

  // Other sorts still include free titles.
  const popular = priceContext("All Price Range", 0, 99999, false);
  expect(matchesCatalogFilters(freeSwitch, popular, helpers)).toBe(true);
  expect(matchesCatalogFilters(freeSteam, popular, helpers)).toBe(true);
});

test("Coming soon filter keeps only future release dates across platforms", () => {
  const comingSoon = createCatalogFilterContext({
    filterField: "",
    searchQuery: "",
    publisherFilter: "",
    routePlatformField: "",
    priceRangeDropDown: "All Price Range",
    priceRangeField: 99999,
    priceRangeLow: 0,
    priceRangeLowExclusive: false,
    regionFilter: { include: [], available: [], exclude: [] },
    latestDropDown: "Coming Soon",
    deckFilter: "",
    lowFilter: "",
    typeFilter: undefined,
    rates: {},
    saleStatus: {},
  });
  const futureSwitch = {
    ...game("Nintendo Switch"), ReleaseDate: "2099-01-15T00:00:00.000Z",
  };
  const pastSwitch = {
    ...game("Nintendo Switch"), ReleaseDate: "2000-01-15T00:00:00.000Z",
  };
  const noDate = { ...game("Nintendo Switch"), ReleaseDate: "0000-00-00" };
  const futureSteam = {
    ...game("Steam"), slug: "steam-1", ReleaseDate: "15 Jan, 2099",
  };
  const pastSteam = {
    ...game("Steam"), slug: "steam-2", ReleaseDate: "15 Jan, 2000",
  };

  expect(matchesCatalogFilters(futureSwitch, comingSoon, helpers)).toBe(true);
  expect(matchesCatalogFilters(futureSteam, comingSoon, helpers)).toBe(true);
  expect(matchesCatalogFilters(pastSwitch, comingSoon, helpers)).toBe(false);
  expect(matchesCatalogFilters(noDate, comingSoon, helpers)).toBe(false);
  expect(matchesCatalogFilters(pastSteam, comingSoon, helpers)).toBe(false);
});

test("New Releases excludes titles whose release date is in the future", () => {
  const newReleases = createCatalogFilterContext({
    filterField: "",
    searchQuery: "",
    publisherFilter: "",
    routePlatformField: "",
    priceRangeDropDown: "All Price Range",
    priceRangeField: 99999,
    priceRangeLow: 0,
    priceRangeLowExclusive: false,
    regionFilter: { include: [], available: [], exclude: [] },
    latestDropDown: "New Releases",
    deckFilter: "",
    lowFilter: "",
    typeFilter: undefined,
    rates: {},
    saleStatus: {},
  });
  const futureSwitch = {
    ...game("Nintendo Switch"), ReleaseDate: "2099-01-15T00:00:00.000Z",
  };
  const pastSwitch = {
    ...game("Nintendo Switch"), ReleaseDate: "2000-01-15T00:00:00.000Z",
  };
  const futureSteam = {
    ...game("Steam"), slug: "steam-1", ReleaseDate: "15 Jan, 2099",
  };
  const pastSteam = {
    ...game("Steam"), slug: "steam-2", ReleaseDate: "15 Jan, 2000",
  };

  expect(matchesCatalogFilters(pastSwitch, newReleases, helpers)).toBe(true);
  expect(matchesCatalogFilters(pastSteam, newReleases, helpers)).toBe(true);
  expect(matchesCatalogFilters(futureSwitch, newReleases, helpers)).toBe(false);
  expect(matchesCatalogFilters(futureSteam, newReleases, helpers)).toBe(false);
});

test("free price filter shows only zero-priced games", () => {
  const freeSwitch = {
    platform: "Nintendo Switch", Title: "Free Switch", genre: "Action",
    SalePrice: "0", CanadaPrice: "0", _lowestPHP: Number.POSITIVE_INFINITY,
  };
  const paidSwitch = {
    platform: "Nintendo Switch", Title: "Paid Switch", genre: "Action",
    SalePrice: "10", _lowestPHP: 550,
  };
  const freeSteam = { platform: "Steam", Title: "Free Steam", final_price_php: 0, _lowestPHP: 0 };
  const paidSteam = { platform: "Steam", Title: "Paid Steam", final_price_php: 250, _lowestPHP: 250 };
  const offSaleNullSteam = { platform: "Steam", Title: "No Price Steam", final_price_php: null };

  expect(isFreePriceGame(freeSwitch)).toBe(true);
  expect(isFreePriceGame(paidSwitch)).toBe(false);
  expect(isFreePriceGame(freeSteam)).toBe(true);
  expect(isFreePriceGame(paidSteam)).toBe(false);
  expect(isFreePriceGame(offSaleNullSteam)).toBe(false);

  const freeOnly = priceContext("Free", 0, 0, false);
  expect(matchesCatalogFilters(freeSwitch, freeOnly, helpers)).toBe(true);
  expect(matchesCatalogFilters(freeSteam, freeOnly, helpers)).toBe(true);
  expect(matchesCatalogFilters(paidSwitch, freeOnly, helpers)).toBe(false);
  expect(matchesCatalogFilters(paidSteam, freeOnly, helpers)).toBe(false);
});

test("valued price ranges exclude free games", () => {
  const freeSwitch = {
    platform: "Nintendo Switch", Title: "Free Switch", genre: "Action",
    SalePrice: "0", CanadaPrice: "0", _lowestPHP: Number.POSITIVE_INFINITY,
  };
  const cheapSwitch = {
    platform: "Nintendo Switch", Title: "Cheap Switch", genre: "Action",
    SalePrice: "1", _lowestPHP: 60,
  };
  const expensiveSwitch = {
    platform: "Nintendo Switch", Title: "Expensive Switch", genre: "Action",
    SalePrice: "70", _lowestPHP: 3800,
  };
  const freeSteam = { platform: "Steam", Title: "Free Steam", final_price_php: 0, _lowestPHP: 0 };

  // P0-100 is a valued range: free titles belong to the Free button instead.
  const cheapRange = priceContext("P0-100", 0, 100, false);
  expect(matchesCatalogFilters(cheapSwitch, cheapRange, helpers)).toBe(true);
  expect(matchesCatalogFilters(freeSwitch, cheapRange, helpers)).toBe(false);
  expect(matchesCatalogFilters(freeSteam, cheapRange, helpers)).toBe(false);

  // "P3001+" has no upper bound, so the free card's Infinity price would
  // otherwise match; free titles must still be excluded.
  const upperRange = priceContext("P3001+", 3000, Number.POSITIVE_INFINITY, true);
  expect(matchesCatalogFilters(expensiveSwitch, upperRange, helpers)).toBe(true);
  expect(matchesCatalogFilters(freeSwitch, upperRange, helpers)).toBe(false);
  expect(matchesCatalogFilters(cheapSwitch, upperRange, helpers)).toBe(false);

  // Any price keeps showing everything, free included.
  const anyPrice = priceContext("All Price Range", 0, 99999, false);
  expect(matchesCatalogFilters(freeSwitch, anyPrice, helpers)).toBe(true);
  expect(matchesCatalogFilters(cheapSwitch, anyPrice, helpers)).toBe(true);
});

test("search matches within title or slug but never across their boundary", () => {
  const search = (searchQuery) => createCatalogFilterContext({
    filterField: "",
    searchQuery,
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
    typeFilter: undefined,
    rates: {},
    saleStatus: {},
  });
  const katamari = {
    platform: "Playstation",
    Title: "Once Upon A KATAMARI",
    Slug: "once-upon-a-katamari-ps5",
    genre: "Action",
  };
  const mario = {
    platform: "Nintendo Switch",
    Title: "Super Mario Odyssey",
    Slug: "super-mario-odyssey-switch",
    genre: "Action",
  };

  // "katamari" + "once-upon-a-katamari" used to concatenate into "...mario...".
  expect(matchesCatalogFilters(katamari, search("mario"), helpers)).toBe(false);
  expect(matchesCatalogFilters(katamari, search("katamari"), helpers)).toBe(true);
  expect(matchesCatalogFilters(mario, search("mario"), helpers)).toBe(true);
  expect(matchesCatalogFilters(mario, search("super mario"), helpers)).toBe(true);
  expect(matchesCatalogFilters(mario, search("supermario"), helpers)).toBe(true);
});
