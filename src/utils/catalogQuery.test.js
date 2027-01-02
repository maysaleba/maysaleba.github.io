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

test("sort param defaults to Popular and maps the old Latest Release label", () => {
  expect(readSortParam(new URLSearchParams(""))).toBe("Popular");
  expect(readSortParam(new URLSearchParams("sort=New+Releases"))).toBe("New Releases");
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

test("list heading uses specific combinations then the platform default", () => {
  const heading = (overrides) => catalogListHeading({
    platformField: ["Switch", "Switch 2"],
    latestDropDown: "Popular",
    searchQuery: "",
    ...overrides,
  });

  // Specific sort combinations.
  expect(heading({})).toBe("Trending Switch Games");
  expect(heading({ latestDropDown: "New Discounts" })).toBe("New Switch Discounts");
  expect(heading({ platformField: "Switch", latestDropDown: "New Releases" })).toBe("New Switch Games");
  expect(heading({ platformField: "Switch 2", latestDropDown: "New Releases" })).toBe("New Switch 2 Games");
  expect(heading({ platformField: "Playstation", latestDropDown: "Popular" })).toBe("Trending PlayStation Games");
  expect(heading({ platformField: "Playstation", latestDropDown: "New Discounts" })).toBe("New PlayStation Discounts");
  expect(heading({ platformField: "Steam", latestDropDown: "Popular" })).toBe("Trending Steam Games");
  expect(heading({ platformField: "Steam", latestDropDown: "New Discounts" })).toBe("New Steam Discounts");

  // Default platform headings for any other sort combination.
  expect(heading({ platformField: "Switch", latestDropDown: "Popular" })).toBe("Switch Games");
  expect(heading({ platformField: "Switch", latestDropDown: "Top Rated" })).toBe("Switch Games");
  expect(heading({ platformField: "Switch 2", latestDropDown: "Popular" })).toBe("Switch 2 Games");
  expect(heading({ platformField: ["Switch", "Switch 2"], latestDropDown: "Top Rated" })).toBe("Switch Games");
  expect(heading({ platformField: ["Switch", "Switch 2"], latestDropDown: "New Releases" })).toBe("Switch Games");
  expect(heading({ platformField: "Playstation", latestDropDown: "New Releases" })).toBe("PlayStation Games");
  expect(heading({ platformField: "Playstation", latestDropDown: "Top Rated" })).toBe("PlayStation Games");
  expect(heading({ platformField: "Steam", latestDropDown: "Best Deals" })).toBe("Steam Games");

  // No platform filter ("All Platforms") shows the full console catalog.
  expect(heading({ platformField: "" })).toBe("All Console Games");
  expect(heading({ platformField: "" , latestDropDown: "Top Rated" })).toBe("All Console Games");
  expect(heading({ platformField: [], latestDropDown: "New Discounts" })).toBe("All Console Games");

  // Mixed console selections have no heading.
  expect(heading({ platformField: ["Switch", "Switch 2", "Playstation"] })).toBe("");
  expect(heading({ platformField: ["Switch", "Playstation"] })).toBe("");

  // Searches keep the platform heading but never the trending/new labels.
  expect(heading({ platformField: "Switch", searchQuery: "mario" })).toBe("Switch Games");
  expect(heading({ platformField: ["Switch", "Switch 2"], searchQuery: "mario" })).toBe("Switch Games");
  expect(heading({ platformField: "Switch 2", searchQuery: "mario" })).toBe("Switch 2 Games");
  expect(heading({ platformField: "Playstation", searchQuery: "zelda" })).toBe("PlayStation Games");
  expect(heading({ platformField: "Steam", searchQuery: "hades" })).toBe("Steam Games");
  expect(heading({ platformField: "", searchQuery: "mario" })).toBe("All Console Games");
});
