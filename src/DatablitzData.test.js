import {
  datablitzBucketForSlug,
  datablitzBucketPath,
  normalizeDatablitzSlug,
} from "./features/gameDetails/datablitz";

test("Datablitz slug normalization matches the generated buckets", () => {
  expect(normalizeDatablitzSlug("Red-Dead-Redemption-2-PS4-PS5")).toBe("red-dead-redemption-2-ps4");
  expect(normalizeDatablitzSlug("game-nintendo-switch-2-edition")).toBe("game");
  expect(normalizeDatablitzSlug("game-standard-edition")).toBe("game");
  expect(normalizeDatablitzSlug("game-plus")).toBe("game");
  expect(normalizeDatablitzSlug("")).toBe("");
});

test("Datablitz bucket hashing matches scripts/buildDatablitzData.js", () => {
  expect(datablitzBucketForSlug("red-dead-redemption-2-ps4")).toBe(484);
  expect(datablitzBucketForSlug("celeste-switch")).toBe(271);
  expect(
    datablitzBucketForSlug("final-fantasy-vii-and-final-fantasy-viii-remastered-twin-pack-switch")
  ).toBe(194);
  expect(datablitzBucketPath("Red-Dead-Redemption-2-PS4-PS5")).toBe(
    `${process.env.PUBLIC_URL || ""}/datablitz-data/484.json.gz`
  );
});
