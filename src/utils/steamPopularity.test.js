import { toSteamCard } from "./steamCatalog";
import { CATALOG_SORTERS } from "./catalogSorting";

test("only Popular prioritizes the GA ranking ahead of native Steam order", () => {
  const cards = [
    { steam_rank: 1 },
    { steam_rank: 4, popular_rank: 2 },
    { steam_rank: 7 },
    { steam_rank: 12, popular_rank: 1 },
  ].map(toSteamCard);
  const ranks = label => [...cards].reverse().sort(CATALOG_SORTERS[label]).map(g => g.steam_rank);
  expect(ranks("Popular")).toEqual([12, 4, 1, 7]);
  for (const label of ["Top Rated", "Best Deals", "New Discounts"]) {
    expect(ranks(label)).toEqual([1, 4, 7, 12]);
  }
});
