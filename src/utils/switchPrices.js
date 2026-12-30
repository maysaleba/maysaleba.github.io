// Region metadata for Nintendo Switch cards/details rows. `label` matches the
// country keys used by GameDetailsPage's price table entries; `field` matches
// the card price field exported by switch-catalog/rowBuilder.js.
export const SWITCH_PRICE_REGIONS = [
  { code: "US", label: "US", field: "SalePrice", currency: "USD", className: "usregion-logo" },
  { code: "CA", label: "Canada", field: "CanadaPrice", currency: "CAD", className: "caregion-logo" },
  { code: "CH", label: "Switzerland", field: "SwitzerlandPrice", currency: "CHF", className: "chregion-logo" },
  { code: "PE", label: "Peru", field: "PeruPrice", currency: "PEN", className: "peregion-logo", excluded: true },
  { code: "AU", label: "Australia", field: "AustraliaPrice", currency: "AUD", className: "auregion-logo" },
  { code: "CO", label: "Colombia", field: "ColombiaPrice", currency: "COP", className: "coregion-logo", excluded: true },
  { code: "ZA", label: "South Africa", field: "SouthafricaPrice", currency: "ZAR", className: "zaregion-logo", excluded: true },
  { code: "BR", label: "Brazil", field: "BrazilPrice", currency: "BRL", className: "brregion-logo" },
  { code: "NO", label: "Norway", field: "NorwayPrice", currency: "NOK", className: "noregion-logo" },
  { code: "PL", label: "Poland", field: "PolandPrice", currency: "PLN", className: "plregion-logo" },
  { code: "NZ", label: "New Zealand", field: "NewZealandPrice", currency: "NZD", className: "nzregion-logo", excluded: true },
  { code: "MX", label: "Mexico", field: "MexicoPrice", currency: "MXN", className: "mxregion-logo" },
  { code: "HK", label: "Hong Kong", field: "HongKongPrice", currency: "HKD", className: "hkregion-logo" },
  { code: "KR", label: "Korea", field: "KoreaPrice", currency: "KRW", className: "krregion-logo" },
  { code: "JP", label: "Japan", field: "JapanPrice", currency: "JPY", className: "jpregion-logo" },
  { code: "SG", label: "Singapore", field: "SingaporePrice", currency: "SGD", className: "sgregion-logo", excluded: true },
  { code: "MY", label: "Malaysia", field: "MalaysiaPrice", currency: "MYR", className: "myregion-logo", excluded: true },
  { code: "TH", label: "Thailand", field: "ThailandPrice", currency: "THB", className: "thregion-logo", excluded: true },
  { code: "PH", label: "Philippines", field: "PhilippinesPrice", currency: "PHP", className: "phregion-logo" },
  { code: "AR", label: "Argentina", field: "ArgentinaPrice", currency: "ARS", className: "arregion-logo" },
];

export function isSwitchPlatform(platform) {
  return platform === "Nintendo Switch" || platform === "Nintendo Switch 2";
}

// Newer Switch exports include per-region regular prices (`RegularPrices`
// keyed by country code) for countries currently on sale. When missing the
// card keeps its legacy single-regular-price behavior.
export function hasRegionalRegularPrices(card) {
  return Boolean(
    card && card.RegularPrices && typeof card.RegularPrices === "object"
  );
}

// A free game (e.g. Warframe, Fortnite) is exported with a price of "0" in
// every region it is sold in. Region fields for regions that do not sell the
// game are empty, so a card counts as free when it has at least one region
// price and none of them is above zero.
export function isSwitchFreeGame(card) {
  if (!card) return false;
  let sawPrice = false;
  for (const region of SWITCH_PRICE_REGIONS) {
    const raw = card[region.field];
    if (raw == null || String(raw).trim() === "") continue;
    const amount = Number(raw);
    if (!Number.isFinite(amount)) continue;
    if (amount > 0) return false;
    sawPrice = true;
  }
  return sawPrice;
}

// Regions a free card is priced in, in SWITCH_PRICE_REGIONS order.
export function switchFreeRegions(card) {
  if (!isSwitchFreeGame(card)) return [];
  return SWITCH_PRICE_REGIONS.filter((region) => {
    const raw = card[region.field];
    if (raw == null || String(raw).trim() === "") return false;
    const amount = Number(raw);
    return Number.isFinite(amount) && amount === 0;
  });
}

function convertToPhp(amount, region, rates) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const php = Number(rates?.PHP);
  if (!Number.isFinite(php)) return null;
  if (region.code === "AR") {
    // Same Argentina ARS tax math as GameCard/GameDetailsPage.
    const phpPerARS = php / Number(rates?.ARS);
    if (!Number.isFinite(phpPerARS) || phpPerARS <= 0) return null;
    const base = amount * phpPerARS;
    const tax = Math.round(base * 1.21) - base;
    const regionality = base * 1.21 * ((1500 - 12100 * phpPerARS) / (12100 * phpPerARS));
    return tax + regionality + base;
  }
  const rate = Number(rates?.[region.currency]);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  return amount * (php / rate);
}

// One entry per region with a usable price:
//   display     - sale price when on sale in that region, else regular price
//   displayPhp  - display price converted to PHP
//   regular     - region's own regular price when on sale, else null
//   regularPhp  - regular price converted to PHP when on sale, else null
//   onSale      - true when the region has a known regular price above display
//   percentOff  - integer percent discount when on sale, else 0
export function switchRegionPrices(card, rates) {
  if (!card || !rates?.PHP) return [];
  const regulars = card.RegularPrices || {};
  const entries = [];
  for (const region of SWITCH_PRICE_REGIONS) {
    const display = Number(card[region.field]);
    if (!Number.isFinite(display) || display <= 0) continue;

    const rawRegular = regulars[region.code];
    const regular = Number(rawRegular);
    const onSale =
      rawRegular != null &&
      String(rawRegular) !== "" &&
      Number.isFinite(regular) &&
      regular > display;

    const displayPhp = convertToPhp(display, region, rates);
    const regularPhp = onSale ? convertToPhp(regular, region, rates) : null;
    const percentOff = onSale
      ? Math.max(0, Math.round((1 - display / regular) * 100))
      : 0;

    entries.push({
      ...region,
      display,
      displayPhp,
      regular: onSale ? regular : null,
      regularPhp,
      onSale,
      percentOff,
    });
  }
  return entries;
}

// Cheapest included (non-excluded) region by PHP display price.
export function cheapestSwitchRegion(card, rates) {
  let best = null;
  for (const entry of switchRegionPrices(card, rates)) {
    if (entry.excluded) continue;
    if (!Number.isFinite(entry.displayPhp) || entry.displayPhp <= 0) continue;
    if (!best || entry.displayPhp < best.displayPhp) best = entry;
  }
  return best;
}
