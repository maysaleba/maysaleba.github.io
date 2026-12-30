import {
  buildCatalogQuery,
  normalizePathname,
  readDeckFilter,
  readLowFilter,
  readQueryParam,
  readSaleScope,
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

test("sale scope param round-trips as show=all|sale", () => {
  expect(readSaleScope(new URLSearchParams("show=all"))).toBe("all");
  expect(readSaleScope(new URLSearchParams("show=sale"))).toBe("sale");
  expect(readSaleScope(new URLSearchParams("show=bogus"))).toBe("");
  expect(readSaleScope(new URLSearchParams(""))).toBe("");
  expect(buildCatalogQuery({ pathname: "/switch", saleScope: "all" })).toContain("show=all");
  expect(buildCatalogQuery({ pathname: "/switch", saleScope: "" })).not.toContain("show=");
});

test("buildCatalogQuery mirrors the list page URL parameters", () => {
  const defaults = {
    pathname: "/switch",
    genreDropDown: "All Genres",
    latestDropDown: "Popular",
    priceRangeDropDown: "All Price Range",
  };
  expect(buildCatalogQuery(defaults)).toBe(
    "genre=All+Genres&sort=Popular&price=All+Price+Range"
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
    "s=zelda&genre=All+Genres&sort=Popular&price=All+Price+Range&low=new_low&regionIn=US&region=US"
  );
  // Deck filter only applies to the Steam list route.
  expect(buildCatalogQuery({ ...defaults, pathname: "/steam", deckFilter: "Verified" }))
    .toContain("deck=verified");
  expect(buildCatalogQuery({ ...defaults, pathname: "/switch", deckFilter: "Verified" }))
    .not.toContain("deck=");
});
