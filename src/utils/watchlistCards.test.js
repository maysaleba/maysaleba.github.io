/* global globalThis */
import {
  findWatchCard,
  hasOnSaleSteamCard,
  loadSteamLowStatuses,
  steamDiscountPercent,
  steamGameForCard,
  watchKey,
} from "./watchlistCards";
import { resetSteamCatalogCacheForTests } from "./steamCatalog";

test("watch rows are keyed by platform and game", () => {
  expect(watchKey("switch", "hades-switch")).toBe("switch:hades-switch");
  expect(watchKey("steam", "1245620")).toBe("steam:1245620");
});

test("findWatchCard matches console slugs case-insensitively and Steam by appid", () => {
  const switchRows = [
    { Slug: "hades-switch", Title: "Hades" },
    { Slug: "hades-ii-switch", Title: "Hades II" },
  ];
  expect(findWatchCard("switch", switchRows, "hades-switch").Title).toBe("Hades");
  expect(findWatchCard("switch", switchRows, "HADES-II-SWITCH").Title).toBe("Hades II");
  expect(findWatchCard("switch", switchRows, "missing-switch")).toBeNull();

  const steamRows = [
    { appid: "1145360", title: "Hades" },
    { appid: "1245620", title: "ELDEN RING" },
  ];
  expect(findWatchCard("steam", steamRows, "1245620").title).toBe("ELDEN RING");
  expect(findWatchCard("steam", steamRows, "999")).toBeNull();
  expect(findWatchCard("switch", null, "hades-switch")).toBeNull();
});

test("Steam discount is derived from the regular price when the bucket omits it", () => {
  expect(
    steamDiscountPercent({
      original_price: "₱3,499.00",
      final_price_php: 1399.6,
    })
  ).toBe(60); // 1 - 1399.6 / 3499 = 60%
  // An explicit discount wins.
  expect(
    steamDiscountPercent({ discount: 35, original_price: "₱2,399.00", final_price_php: 1559.35 })
  ).toBe(35);
  // Archived (off-sale) rows have no price fields.
  expect(steamDiscountPercent({ original_price: null, final_price_php: null })).toBe(0);
  expect(steamDiscountPercent({ original_price: "₱100.00", final_price_php: 100 })).toBe(0);
  expect(steamDiscountPercent(null)).toBe(0);
});

test("Steam bucket rows become the game object SteamGameCard renders on the home page", () => {
  const game = steamGameForCard(
    {
      appid: "4080220",
      title: "EA SPORTS FC 27",
      image_url: "https://example.com/fc.jpg",
      original_price: "₱3,499.00",
      final_price_php: 1399.6,
      expiration_date: "2027-01-04T18:00:00+00:00",
      steam_deck_status: "Unsupported",
      onSale: true,
      screenshots: ["screen.jpg"],
    },
    "new_low"
  );
  expect(game).toEqual({
    appid: "4080220",
    title: "EA SPORTS FC 27",
    image_url: "https://example.com/fc.jpg",
    landscape_url: null,
    original_price: "₱3,499.00",
    final_price_php: 1399.6,
    expiration_date: "2027-01-04T18:00:00+00:00",
    steam_deck_status: "Unsupported",
    discount: 60,
    low_status: "new_low",
  });
  // No low map entry -> no badge.
  expect(steamGameForCard({ appid: "1", original_price: null, final_price_php: null }).low_status).toBeNull();
  expect(steamGameForCard(null)).toBeNull();
});

test("hasOnSaleSteamCard only looks at Steam rows that are actually on sale", () => {
  expect(
    hasOnSaleSteamCard({
      "switch:hades-switch": { Slug: "hades-switch", SaleStarted: "2026-12-24" },
    })
  ).toBe(false);
  expect(
    hasOnSaleSteamCard({
      "steam:10240": { appid: "10240", final_price_php: null, expiration_date: null, onSale: false },
    })
  ).toBe(false);
  expect(
    hasOnSaleSteamCard({
      "steam:10": { appid: "10", final_price_php: 100, expiration_date: "2027-01-04T00:00:00Z", onSale: true },
    })
  ).toBe(true);
});

test("Steam low statuses map only contains new_low / matches_low rows", async () => {
  resetSteamCatalogCacheForTests();
  const originalFetch = globalThis.fetch;
  const rows = [
    { appid: "1", title: "One", low_status: "new_low" },
    { appid: "2", title: "Two", low_status: "matches_low" },
    { appid: "3", title: "Three", low_status: null },
  ];
  const meta = { total: 3, chunkSize: 400, lastRank: 3, cover: null };
  globalThis.fetch = async (url) => {
    const body = String(url).includes("meta.json.gz") ? meta : rows;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    const map = await loadSteamLowStatuses();
    expect([...map.entries()]).toEqual([
      ["1", "new_low"],
      ["2", "matches_low"],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    resetSteamCatalogCacheForTests();
  }
});
