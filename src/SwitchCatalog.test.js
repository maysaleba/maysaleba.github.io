import {
  bucketForSlug,
  bucketCount,
  isDefaultSwitchPage,
  switchBucketPath,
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
