import {
  bucketForSlug,
  bucketCount,
  isDefaultSwitchPage,
  switchBucketPath,
  switchListSource,
} from "./utils/switchCatalog";

test("Switch bucket hashing matches the exporter", () => {
  expect(bucketCount).toBe(512);
  expect(bucketForSlug("celeste-switch")).toBe(271);
  expect(bucketForSlug("alpha-game-switch")).toBe(247);
  expect(bucketForSlug("the-legend-of-zelda-echoes-of-wisdom-switch")).toBe(142);
  expect(bucketForSlug("")).toBe(453);
  expect(bucketForSlug("any-slug")).toBe(bucketForSlug("any-slug"));
  expect(switchBucketPath("celeste-switch")).toBe(
    `${process.env.PUBLIC_URL || ""}/switch-data/271.json.gz`
  );
});

test("Switch default page detection ignores unfiltered searches", () => {
  expect(isDefaultSwitchPage("")).toBe(true);
  expect(isDefaultSwitchPage("?utm_source=test")).toBe(true);
  expect(isDefaultSwitchPage("?sort=Popular")).toBe(false);
  expect(isDefaultSwitchPage("?genre=Action")).toBe(false);
  expect(isDefaultSwitchPage("?page=2")).toBe(false);
  expect(isDefaultSwitchPage("?low=new_low")).toBe(false);
});

test("Switch on-sale-only view loads small page chunks", () => {
  const root = `${process.env.PUBLIC_URL || ""}/switch-data`;
  expect(switchListSource({ route: "/switch", sort: "Popular", page: 1 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/popular-0.json.gz`,
  });
  expect(switchListSource({ route: "/switch", sort: "Popular", page: 11 })).toEqual({
    kind: "chunk", offset: 400, path: `${root}/popular-1.json.gz`,
  });
  expect(switchListSource({ route: "/switch", sort: "New Discounts", page: 1 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/new-discounts-0.json.gz`,
  });
  expect(switchListSource({ route: "/switch-2", sort: "Popular", page: 1 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/switch2-popular-0.json.gz`,
  });
  expect(switchListSource({ route: "/switch-2", sort: "New Discounts", page: 3 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/switch2-new-discounts-0.json.gz`,
  });
  for (const options of [
    { sort: "Best Deals" },
    { filterField: "Action" },
    { lowFilter: "new_low" },
    { priceRangeDropDown: "Under 100" },
    { regionFilter: { include: ["US"], available: [], exclude: [] } },
  ]) {
    expect(switchListSource({ route: "/switch", sort: "Popular", ...options })).toEqual({
      kind: "catalog", offset: 0, path: `${root}/catalog.json.gz`,
    });
  }
});

test("Switch search loads the every-card catalog so off-sale games match", () => {
  const root = `${process.env.PUBLIC_URL || ""}/switch-data`;
  const expected = { kind: "all", offset: 0, path: `${root}/catalog-all.json.gz` };
  expect(switchListSource({ route: "/switch", sort: "Popular", searchQuery: "zelda" })).toEqual(expected);
  expect(switchListSource({ route: "/switch-2", sort: "New Discounts", searchQuery: "zelda" })).toEqual(expected);
  // Search wins over the default chunk views and other filters.
  expect(switchListSource({ route: "/switch", sort: "Popular", page: 3, searchQuery: "mario" })).toEqual(expected);
  expect(switchListSource({ route: "/switch", sort: "Popular", filterField: "Action", searchQuery: "mario" })).toEqual(expected);
});

test("Switch home sections use dedicated chunk files", () => {
  const root = `${process.env.PUBLIC_URL || ""}/switch-data`;
  // Combined Switch 1 + Switch 2 homepage sections.
  expect(switchListSource({
    route: "/switch", platforms: ["Switch", "Switch 2"], sort: "Popular",
    showAll: true, homeTrendingChunkCount: 5,
  })).toEqual({ kind: "chunk", offset: 0, path: `${root}/home-trending-0.json.gz` });
  expect(switchListSource({
    route: "/switch", platforms: ["Switch", "Switch 2"], sort: "New Discounts",
    homeNewDiscountsChunkCount: 5, page: 11,
  })).toEqual({ kind: "chunk", offset: 400, path: `${root}/home-new-discounts-1.json.gz` });
  // Per-platform latest release sections.
  expect(switchListSource({
    route: "/switch", sort: "Latest Release", showAll: true, homeLatestSwitchChunkCount: 5,
  })).toEqual({ kind: "chunk", offset: 0, path: `${root}/home-latest-switch-0.json.gz` });
  expect(switchListSource({
    route: "/switch-2", sort: "Latest Release", showAll: true,
    homeLatestSwitch2ChunkCount: 4, page: 11,
  })).toEqual({ kind: "chunk", offset: 400, path: `${root}/home-latest-switch2-1.json.gz` });
  // Past the exported chunks the full catalog is the fallback.
  expect(switchListSource({
    route: "/switch", sort: "Latest Release", showAll: true, homeLatestSwitchChunkCount: 5,
    page: 51,
  })).toEqual({ kind: "all", offset: 0, path: `${root}/catalog-all.json.gz` });
  // Filters and searches keep using the full catalog.
  expect(switchListSource({
    route: "/switch", platforms: ["Switch", "Switch 2"], sort: "Popular", showAll: true,
    homeTrendingChunkCount: 5, filterField: "Action",
  })).toEqual({ kind: "all", offset: 0, path: `${root}/catalog-all.json.gz` });
  // Combined selection must not fall into the single-platform chunks.
  expect(switchListSource({
    route: "/switch", platforms: ["Switch", "Switch 2"], sort: "Popular", showAll: false,
    homeTrendingChunkCount: 5,
  })).toEqual({ kind: "catalog", offset: 0, path: `${root}/catalog.json.gz` });
});

test("Switch all-games popular view uses the fast popular-all chunks", () => {
  const root = `${process.env.PUBLIC_URL || ""}/switch-data`;
  expect(switchListSource({
    route: "/switch", sort: "Popular", showAll: true, allChunkCount: 5,
  })).toEqual({ kind: "chunk", offset: 0, path: `${root}/popular-all-0.json.gz` });
  expect(switchListSource({
    route: "/switch", sort: "Popular", page: 11, showAll: true, allChunkCount: 5,
  })).toEqual({ kind: "chunk", offset: 400, path: `${root}/popular-all-1.json.gz` });
  expect(switchListSource({
    route: "/switch-2", sort: "Popular", showAll: true, allChunkCount: 5,
  })).toEqual({ kind: "chunk", offset: 0, path: `${root}/switch2-popular-all-0.json.gz` });
  // Pages past the exported chunks, other sorts, and filters load the full
  // all-games catalog.
  const all = { kind: "all", offset: 0, path: `${root}/catalog-all.json.gz` };
  expect(switchListSource({
    route: "/switch", sort: "Popular", page: 51, showAll: true, allChunkCount: 5,
  })).toEqual(all);
  expect(switchListSource({
    route: "/switch", sort: "Best Deals", showAll: true, allChunkCount: 5,
  })).toEqual(all);
  expect(switchListSource({
    route: "/switch", sort: "Popular", showAll: true, filterField: "Action", allChunkCount: 5,
  })).toEqual(all);
  // Default (on sale only) still uses the deal chunks.
  expect(switchListSource({
    route: "/switch", sort: "Popular", showAll: false,
  })).toEqual({ kind: "chunk", offset: 0, path: `${root}/popular-0.json.gz` });
});
