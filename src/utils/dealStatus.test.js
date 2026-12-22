import { hasActiveDeal, hasActiveSteamDeal, isNoDealPreview } from "./dealStatus";

test("hasActiveDeal treats cards with a SaleStarted date as deals", () => {
  expect(hasActiveDeal({ SaleStarted: "2026-12-17", SaleEnds: "2027-01-02" })).toBe(true);
  expect(hasActiveDeal({ SaleStarted: "2026-12-17" })).toBe(true);
  expect(hasActiveDeal({ SaleStarted: "", SaleEnds: "2027-01-02" })).toBe(false);
  expect(hasActiveDeal({ SaleStarted: "0000-00-00", SaleEnds: "0000-00-00" })).toBe(false);
  expect(hasActiveDeal({})).toBe(false);
  expect(hasActiveDeal(null)).toBe(false);
});

test("hasActiveSteamDeal uses the onSale flag and falls back to price data", () => {
  expect(hasActiveSteamDeal({ onSale: true, final_price_php: 123 })).toBe(true);
  expect(hasActiveSteamDeal({ onSale: false, final_price_php: null })).toBe(false);
  expect(hasActiveSteamDeal({ final_price_php: 123 })).toBe(true);
  expect(hasActiveSteamDeal({ expiration_date: "2027-01-05T00:00:00Z" })).toBe(true);
  expect(hasActiveSteamDeal({ final_price_php: null, expiration_date: null })).toBe(false);
  expect(hasActiveSteamDeal(null)).toBe(false);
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
