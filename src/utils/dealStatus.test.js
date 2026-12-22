import { hasActiveDeal, isNoDealPreview } from "./dealStatus";

test("hasActiveDeal treats cards with a SaleStarted date as deals", () => {
  expect(hasActiveDeal({ SaleStarted: "2026-12-17", SaleEnds: "2027-01-02" })).toBe(true);
  expect(hasActiveDeal({ SaleStarted: "2026-12-17" })).toBe(true);
  expect(hasActiveDeal({ SaleStarted: "", SaleEnds: "2027-01-02" })).toBe(false);
  expect(hasActiveDeal({ SaleStarted: "0000-00-00", SaleEnds: "0000-00-00" })).toBe(false);
  expect(hasActiveDeal({})).toBe(false);
  expect(hasActiveDeal(null)).toBe(false);
});

test("no-deal preview flag is only available outside production", () => {
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  expect(isNoDealPreview("?preview=nodeal")).toBe(true);
  expect(isNoDealPreview("?preview=other")).toBe(false);
  expect(isNoDealPreview("")).toBe(false);
  process.env.NODE_ENV = "production";
  expect(isNoDealPreview("?preview=nodeal")).toBe(false);
  process.env.NODE_ENV = env;
});
