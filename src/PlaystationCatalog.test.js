import {
  bucketForSlug,
  bucketCount,
  isDefaultPlaystationPage,
  playstationBucketPath,
  playstationListSource,
} from "./utils/playstationCatalog";

test("PlayStation bucket hashing matches the exporter", () => {
  expect(bucketCount).toBe(512);
  expect(bucketForSlug("celeste-switch")).toBe(271);
  expect(bucketForSlug("alpha-game-switch")).toBe(247);
  expect(bucketForSlug("the-legend-of-zelda-echoes-of-wisdom-switch")).toBe(142);
  expect(bucketForSlug("")).toBe(453);
  expect(bucketForSlug("red-dead-redemption-2-ps4")).toBe(bucketForSlug("red-dead-redemption-2-ps4"));
  expect(playstationBucketPath("red-dead-redemption-2-ps4")).toBe(
    `${process.env.PUBLIC_URL || ""}/playstation-data/${bucketForSlug("red-dead-redemption-2-ps4")}.json.gz`
  );
});

test("PlayStation default page detection ignores unfiltered searches", () => {
  expect(isDefaultPlaystationPage("")).toBe(true);
  expect(isDefaultPlaystationPage("?utm_source=test")).toBe(true);
  expect(isDefaultPlaystationPage("?sort=Popular")).toBe(false);
  expect(isDefaultPlaystationPage("?genre=Action")).toBe(false);
  expect(isDefaultPlaystationPage("?page=2")).toBe(false);
  expect(isDefaultPlaystationPage("?low=new_low")).toBe(false);
});

test("PlayStation list loads small page chunks for the default views", () => {
  const root = `${process.env.PUBLIC_URL || ""}/playstation-data`;
  expect(playstationListSource({ route: "/playstation", sort: "Popular", page: 1 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/popular-0.json.gz`,
  });
  expect(playstationListSource({ route: "/playstation", sort: "Popular", page: 11 })).toEqual({
    kind: "chunk", offset: 400, path: `${root}/popular-1.json.gz`,
  });
  expect(playstationListSource({ route: "/playstation", sort: "New Discounts", page: 1 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/new-discounts-0.json.gz`,
  });
  expect(playstationListSource({ route: "/playstation-5", sort: "Popular", page: 1 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/ps5-popular-0.json.gz`,
  });
  expect(playstationListSource({ route: "/playstation-5", sort: "New Discounts", page: 3 })).toEqual({
    kind: "chunk", offset: 0, path: `${root}/ps5-new-discounts-0.json.gz`,
  });
  for (const options of [
    { sort: "Best Deals" },
    { searchQuery: "god of war" },
    { filterField: "Action" },
    { lowFilter: "new_low" },
    { priceRangeDropDown: "Under 100" },
    { regionFilter: { include: ["US"], available: [], exclude: [] } },
  ]) {
    expect(playstationListSource({ route: "/playstation", sort: "Popular", ...options })).toEqual({
      kind: "catalog", offset: 0, path: `${root}/catalog.json.gz`,
    });
  }
});
