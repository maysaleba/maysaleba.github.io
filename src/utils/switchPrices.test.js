import {
  cheapestSwitchRegion,
  hasRegionalRegularPrices,
  isSwitchFreeGame,
  isSwitchPlatform,
  switchFreeRegions,
  switchRegionPrices,
} from "./switchPrices";

const rates = { PHP: 58, USD: 1, CAD: 1.45, JPY: 150, MXN: 17, ARS: 1000 };

test("isSwitchPlatform matches both Switch platforms", () => {
  expect(isSwitchPlatform("Nintendo Switch")).toBe(true);
  expect(isSwitchPlatform("Nintendo Switch 2")).toBe(true);
  expect(isSwitchPlatform("Playstation")).toBe(false);
  expect(isSwitchPlatform(undefined)).toBe(false);
});

test("hasRegionalRegularPrices requires a RegularPrices object", () => {
  expect(hasRegionalRegularPrices({ RegularPrices: { US: "20" } })).toBe(true);
  expect(hasRegionalRegularPrices({ RegularPrices: {} })).toBe(true);
  expect(hasRegionalRegularPrices({})).toBe(false);
  expect(hasRegionalRegularPrices(null)).toBe(false);
});

test("switchRegionPrices marks on-sale regions and keeps regulars per region", () => {
  const card = {
    SalePrice: "10", // US on sale: 10 of regular 20
    CanadaPrice: "25", // Canada regular price (not on sale)
    JapanPrice: "",
    RegularPrices: { US: "20" },
  };
  const entries = switchRegionPrices(card, rates);
  const us = entries.find((e) => e.code === "US");
  const ca = entries.find((e) => e.code === "CA");

  expect(us).toMatchObject({ onSale: true, percentOff: 50, regularPhp: 1160 });
  expect(us.displayPhp).toBeCloseTo(580);
  expect(ca).toMatchObject({ onSale: false, percentOff: 0, regularPhp: null, regular: null });
  expect(ca.displayPhp).toBeCloseTo((25 * 58) / 1.45);
});

test("switchRegionPrices applies Argentina tax to the regular price too", () => {
  const card = {
    ArgentinaPrice: "500",
    RegularPrices: { AR: "1000" },
  };
  const [ar] = switchRegionPrices(card, rates);
  expect(ar.onSale).toBe(true);
  expect(ar.percentOff).toBe(50);
  expect(ar.regularPhp).toBeGreaterThan(ar.displayPhp);
});

test("cheapestSwitchRegion follows the cheapest region and its sale state", () => {
  const onSaleCheapest = cheapestSwitchRegion(
    {
      SalePrice: "10", // 580 PHP, on sale
      CanadaPrice: "25", // ~1000 PHP, regular
      RegularPrices: { US: "20" },
    },
    rates
  );
  expect(onSaleCheapest.code).toBe("US");
  expect(onSaleCheapest.onSale).toBe(true);
  expect(onSaleCheapest.percentOff).toBe(50);

  // Japan's regular price is cheaper than the US sale price; it is not on
  // sale, so the card must not show a strike-through or percent off.
  const regularCheapest = cheapestSwitchRegion(
    {
      SalePrice: "10", // 580 PHP, on sale
      JapanPrice: "100", // ~38.7 PHP, regular
      RegularPrices: { US: "20" },
    },
    rates
  );
  expect(regularCheapest.code).toBe("JP");
  expect(regularCheapest.onSale).toBe(false);
  expect(regularCheapest.percentOff).toBe(0);
  expect(regularCheapest.regularPhp).toBeNull();
});

test("cheapestSwitchRegion ignores excluded countries", () => {
  const cheapest = cheapestSwitchRegion(
    {
      SalePrice: "10",
      PeruPrice: "1", // excluded region, cheaper than US
      RegularPrices: { US: "20" },
    },
    rates
  );
  expect(cheapest.code).toBe("US");
});

test("isSwitchFreeGame detects cards priced 0 in every region they sell in", () => {
  // Warframe-shaped card: regions without a listing are empty strings.
  const warframe = {
    SalePrice: "0",
    CanadaPrice: "0",
    JapanPrice: "0",
    PhilippinesPrice: "",
    PeruPrice: "",
  };
  expect(isSwitchFreeGame(warframe)).toBe(true);
  expect(switchFreeRegions(warframe).map((r) => r.code)).toEqual(["US", "CA", "JP"]);

  // A mix of 0 and paid regions is not free.
  expect(isSwitchFreeGame({ SalePrice: "0", CanadaPrice: "25" })).toBe(false);
  expect(switchFreeRegions({ SalePrice: "0", CanadaPrice: "25" })).toEqual([]);

  // Cards with no price data at all (off-sale, unlisted) are not free.
  expect(isSwitchFreeGame({ SalePrice: "", CanadaPrice: "" })).toBe(false);
  expect(isSwitchFreeGame({})).toBe(false);
  expect(isSwitchFreeGame(null)).toBe(false);
});
