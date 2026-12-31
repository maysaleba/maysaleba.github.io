import { CATALOG_SORTERS, isComingSoon, releaseTime } from "./catalogSorting";

const card = (releaseDate, title = releaseDate) => ({ title, ReleaseDate: releaseDate });

test("New Releases sorts newest first with Steam and console date formats", () => {
  const rows = [
    card("2024-03-01T00:00:00.000Z", "console-old"),
    card("28 Jan, 2027", "steam-future"),
    card("2026-12-20T00:00:00.000Z", "console-new"),
  ];
  expect([...rows].sort(CATALOG_SORTERS["New Releases"]).map((row) => row.title))
    .toEqual(["steam-future", "console-new", "console-old"]);
});

test("Coming Soon sorts soonest release date first", () => {
  const rows = [
    card("2027-05-20T00:00:00.000Z", "may"),
    card("28 Jan, 2027", "jan-steam"),
    card("2027-02-25T00:00:00.000Z", "feb"),
  ];
  expect([...rows].sort(CATALOG_SORTERS["Coming Soon"]).map((row) => row.title))
    .toEqual(["jan-steam", "feb", "may"]);
});

test("Price arrows match sort direction", () => {
  const rows = [{ _lowestPHP: 300 }, { _lowestPHP: 100 }, { _lowestPHP: 200 }];
  expect([...rows].sort(CATALOG_SORTERS["Price ↑"]).map((row) => row._lowestPHP))
    .toEqual([100, 200, 300]);
  expect([...rows].sort(CATALOG_SORTERS["Price ↓"]).map((row) => row._lowestPHP))
    .toEqual([300, 200, 100]);
});

test("isComingSoon ignores invalid and sentinel release dates", () => {
  const now = Date.parse("2026-12-31T00:00:00Z");
  expect(releaseTime(card("0000-00-00"))).toBeNaN();
  expect(releaseTime(card(""))).toBeNaN();
  expect(isComingSoon(card("2027-01-21T00:00:00.000Z"), now)).toBe(true);
  expect(isComingSoon(card("21 Jan, 2027"), now)).toBe(true);
  expect(isComingSoon(card("2026-12-30T00:00:00.000Z"), now)).toBe(false);
  expect(isComingSoon(card("0000-00-00"), now)).toBe(false);
});
