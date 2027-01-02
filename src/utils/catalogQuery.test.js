import {
  buildCatalogQuery,
  catalogListHeading,
  normalizePathname,
  parsePlatformList,
  parseTypeList,
  readDeckFilter,
  readLowFilter,
  readPriceParam,
  readQueryParam,
  readSaleScope,
  readSortParam,
  resolveSearchTarget,
  searchPlatformKey,
} from "./catalogQuery";

test("normalizePathname strips trailing slashes for route matching", () => {
  expect(normalizePathname("/steam")).toBe("/steam");
  expect(normalizePathname("/steam/")).toBe("/steam");
  expect(normalizePathname("/steam///")).toBe("/steam");
  expect(normalizePathname("/")).toBe("/");
  expect(normalizePathname("")).toBe("/");
  expect(normalizePathname(undefined)).toBe("/");
});

test("catalog query param readers", () => {
  const params = new URLSearchParams("low=new_low&deck=verified&s=god+of+war");
  expect(readLowFilter(params)).toBe("new_low");
  expect(readLowFilter(new URLSearchParams("low=bogus"))).toBe("");
  expect(readDeckFilter(params)).toBe("Verified");
  expect(readQueryParam(params, "s")).toBe("god of war");
});

test("sort param defaults to Popular and maps old labels", () => {
  expect(readSortParam(new URLSearchParams(""))).toBe("Popular");
  expect(readSortParam(new URLSearchParams("sort=New+Releases"))).toBe("New Releases");
  expect(readSortParam(new URLSearchParams("sort=New+Discounts"))).toBe("New Discounts");
  expect(readSortParam(new URLSearchParams("sort=Best+Deals"))).toBe("Best Deals");
  expect(readSortParam(new URLSearchParams("sort=Coming+Soon"))).toBe("Coming Soon");
  expect(readSortParam(new URLSearchParams("sort=Latest+Release"))).toBe("New Releases");
});

test("price param keeps open-ended plus labels and the Free option", () => {
  expect(readPriceParam(new URLSearchParams(""))).toBe("All Price Range");
  expect(readPriceParam(new URLSearchParams("price=Free"))).toBe("Free");
  expect(readPriceParam(new URLSearchParams("price=P0-4%2C500"))).toBe("P0-4,500");
  // buildCatalogQuery encodes '+' as %2B; URLSearchParams returns it intact.
  expect(readPriceParam(new URLSearchParams("price=P3001%2B"))).toBe("P3001+");
  // A hand-typed literal '+' decodes as a space; restore the open-ended label.
  expect(readPriceParam(new URLSearchParams("price=P3001+"))).toBe("P3001+");
});

test("sale scope param round-trips as show=all|sale", () => {
  expect(readSaleScope(new URLSearchParams("show=all"))).toBe("all");
  expect(readSaleScope(new URLSearchParams("show=sale"))).toBe("sale");
  expect(readSaleScope(new URLSearchParams("show=bogus"))).toBe("");
  expect(readSaleScope(new URLSearchParams(""))).toBe("");
  // /switch defaults to all games, so only show=sale is written there.
  expect(buildCatalogQuery({ pathname: "/switch", saleScope: "all" })).not.toContain("show=");
  expect(buildCatalogQuery({ pathname: "/switch", saleScope: "sale" })).toContain("show=sale");
  expect(buildCatalogQuery({ pathname: "/switch-2", saleScope: "all" })).not.toContain("show=");
  expect(buildCatalogQuery({ pathname: "/switch-2", saleScope: "sale" })).toContain("show=sale");
  // Other routes keep on-sale as the default, so show=all is written.
  expect(buildCatalogQuery({ pathname: "/allgames", saleScope: "all" })).toContain("show=all");
  expect(buildCatalogQuery({ pathname: "/allgames", saleScope: "sale" })).not.toContain("show=");
  expect(buildCatalogQuery({ pathname: "/switch", saleScope: "" })).not.toContain("show=");
});

test("platform combinations round-trip and Steam stays exclusive", () => {
  expect(parsePlatformList("Switch,Playstation")).toEqual(["Switch", "Playstation"]);
  expect(parsePlatformList("Switch,Steam,Playstation")).toEqual(["Steam"]);
  expect(parsePlatformList("unknown,Switch 2")).toEqual(["Switch 2"]);
  expect(buildCatalogQuery({
    pathname: "/allgames",
    platformField: ["Switch", "Playstation"],
  })).toContain("platforms=Switch%2CPlaystation");
  expect(buildCatalogQuery({
    pathname: "/steam",
    platformField: ["Steam"],
  })).not.toContain("platforms=");
});

test("search destination follows the selected home platform tab", () => {
  expect(resolveSearchTarget({ pathname: "/", homePlatform: "switch" })).toEqual({
    pathname: "/switch",
    platforms: ["Switch", "Switch 2"],
    platformField: ["Switch", "Switch 2"],
    platformLabel: "2 Platforms",
  });
  expect(resolveSearchTarget({ pathname: "/", homePlatform: "playstation" })).toEqual({
    pathname: "/playstation",
    platforms: [],
    platformField: "Playstation",
    platformLabel: "Playstation",
  });
  expect(resolveSearchTarget({ pathname: "/", homePlatform: "steam" })).toEqual({
    pathname: "/steam",
    platforms: [],
    platformField: "Steam",
    platformLabel: "Steam",
  });
  expect(resolveSearchTarget({ pathname: "/", homePlatform: "all" })).toEqual({
    pathname: "/allgames",
    platforms: [],
    platformField: "",
    platformLabel: "All Platforms",
  });
});

test("search destination keeps list route platforms and combined Switch selection", () => {
  expect(resolveSearchTarget({ pathname: "/switch", platforms: "Switch,Switch 2" })).toEqual({
    pathname: "/switch",
    platforms: ["Switch", "Switch 2"],
    platformField: ["Switch", "Switch 2"],
    platformLabel: "2 Platforms",
  });
  expect(resolveSearchTarget({ pathname: "/switch", platforms: "Switch" })).toEqual({
    pathname: "/switch",
    platforms: [],
    platformField: "Switch",
    platformLabel: "Switch",
  });
  expect(resolveSearchTarget({ pathname: "/switch-2" }).pathname).toBe("/switch-2");
  expect(resolveSearchTarget({ pathname: "/switch-2" }).platformField).toBe("Switch 2");
  expect(resolveSearchTarget({ pathname: "/steam/" }).platformField).toBe("Steam");
  expect(resolveSearchTarget({ pathname: "/playstation" }).platformField).toBe("Playstation");
  // Other routes ignore the home tab and open the console catalog.
  expect(resolveSearchTarget({ pathname: "/faq", homePlatform: "steam" })).toEqual({
    pathname: "/allgames",
    platforms: [],
    platformField: "",
    platformLabel: "All Platforms",
  });
});

test("search platform key normalizes home keys and list platform filters", () => {
  expect(searchPlatformKey("all")).toBe("all");
  expect(searchPlatformKey("")).toBe("all");
  expect(searchPlatformKey("Switch")).toBe("switch");
  expect(searchPlatformKey("Switch 2")).toBe("switch");
  expect(searchPlatformKey(["Switch", "Switch 2"])).toBe("switch");
  expect(searchPlatformKey("Playstation")).toBe("playstation");
  expect(searchPlatformKey("Steam")).toBe("steam");
  expect(searchPlatformKey("All Platforms")).toBe("all");
  expect(searchPlatformKey(undefined)).toBe("all");
});

test("an explicit search bar platform choice overrides list route platforms", () => {
  expect(resolveSearchTarget({ pathname: "/allgames", platformChoice: "switch" })).toEqual({
    pathname: "/switch",
    platforms: ["Switch", "Switch 2"],
    platformField: ["Switch", "Switch 2"],
    platformLabel: "2 Platforms",
  });
  expect(resolveSearchTarget({ pathname: "/allgames", platformChoice: "playstation" })).toEqual({
    pathname: "/playstation",
    platforms: [],
    platformField: "Playstation",
    platformLabel: "Playstation",
  });
  expect(resolveSearchTarget({ pathname: "/allgames", platformChoice: "steam" })).toEqual({
    pathname: "/steam",
    platforms: [],
    platformField: "Steam",
    platformLabel: "Steam",
  });
  expect(resolveSearchTarget({ pathname: "/switch-2", platformChoice: "all" })).toEqual({
    pathname: "/allgames",
    platforms: [],
    platformField: "",
    platformLabel: "All Platforms",
  });
  // Without a choice the list route keeps its own platform.
  expect(resolveSearchTarget({ pathname: "/switch-2", platformChoice: "" }).pathname).toBe("/switch-2");
});

test("content type param is omitted when all types are selected", () => {
  expect(parseTypeList("")).toEqual(["Base", "DLC", "Bundle"]);
  expect(parseTypeList("dlc,bundle")).toEqual(["DLC", "Bundle"]);
  expect(buildCatalogQuery({ pathname: "/switch", typeFilter: ["Base", "DLC", "Bundle"] }))
    .not.toContain("type=");
  expect(buildCatalogQuery({ pathname: "/switch", typeFilter: ["Base"] }))
    .toContain("type=base");
  expect(buildCatalogQuery({ pathname: "/switch", typeFilter: ["Bundle", "Base"] }))
    .toContain("type=bundle%2Cbase");
});

test("buildCatalogQuery mirrors the list page URL parameters", () => {
  const defaults = {
    pathname: "/switch",
    genreDropDown: "All Genres",
    latestDropDown: "Popular",
    priceRangeDropDown: "All Price Range",
  };
  expect(buildCatalogQuery(defaults)).toBe(
    "sort=Popular"
  );
  expect(buildCatalogQuery({ ...defaults, page: 3 })).toContain("page=3");
  expect(buildCatalogQuery({ ...defaults, hasPageParam: true })).toContain("page=1");
  expect(
    buildCatalogQuery({
      ...defaults,
      searchQuery: "zelda",
      regionFilter: { include: ["US"], available: [], exclude: [] },
      lowFilter: "new_low",
    })
  ).toBe(
    "s=zelda&sort=Popular&low=new_low&regionIn=US&region=US"
  );
  expect(buildCatalogQuery({
    ...defaults,
    genreDropDown: "Action",
    priceRangeDropDown: "Under 100",
  })).toBe("genre=Action&sort=Popular&price=Under+100");
  // Deck filter only applies to the Steam list route.
  expect(buildCatalogQuery({ ...defaults, pathname: "/steam", deckFilter: "Verified" }))
    .toContain("deck=verified");
  expect(buildCatalogQuery({ ...defaults, pathname: "/switch", deckFilter: "Verified" }))
    .not.toContain("deck=");
});

test("list heading is the platform name regardless of the selected view", () => {
  const heading = (overrides) => catalogListHeading({
    platformField: ["Switch", "Switch 2"],
    latestDropDown: "Popular",
    searchQuery: "",
    ...overrides,
  });

  expect(heading({})).toBe("Switch Games");
  expect(heading({ platformField: "Switch", latestDropDown: "New Releases" })).toBe("Switch Games");
  expect(heading({ platformField: "Switch 2", latestDropDown: "New Releases" })).toBe("Switch 2 Games");
  expect(heading({ platformField: "Playstation", latestDropDown: "New Discounts" })).toBe("PlayStation Games");
  expect(heading({ platformField: "Steam", latestDropDown: "Best Deals" })).toBe("Steam Games");

  // No platform filter ("All Platforms") shows the full console catalog.
  expect(heading({ platformField: "" })).toBe("All Console Games");
  expect(heading({ platformField: [] })).toBe("All Console Games");

  // Mixed console selections name the combination; all three is the full catalog.
  expect(heading({ platformField: ["Switch", "Playstation"] })).toBe("Switch & PlayStation Games");
  expect(heading({ platformField: ["Switch 2", "Playstation"] })).toBe("Switch 2 & PlayStation Games");
  expect(heading({ platformField: ["Playstation", "Switch"] })).toBe("Switch & PlayStation Games");
  expect(heading({ platformField: ["Switch", "Switch 2", "Playstation"] })).toBe("All Console Games");

  // Searches keep the plain platform heading.
  expect(heading({ platformField: "Switch", searchQuery: "mario" })).toBe("Switch Games");
  expect(heading({ platformField: ["Switch", "Switch 2"], searchQuery: "mario" })).toBe("Switch Games");
  expect(heading({ platformField: "Switch 2", searchQuery: "mario" })).toBe("Switch 2 Games");
  expect(heading({ platformField: "Playstation", searchQuery: "zelda" })).toBe("PlayStation Games");
  expect(heading({ platformField: "Steam", searchQuery: "hades" })).toBe("Steam Games");
  expect(heading({ platformField: "", searchQuery: "mario" })).toBe("All Console Games");
});
