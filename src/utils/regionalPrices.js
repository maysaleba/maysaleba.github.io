export function addPhpCandidate(bucket, key, amount, currency, rates) {
  const numericAmount = +amount;
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

  const baseRate = Number(rates?.[currency]);
  const phpRate = Number(rates?.PHP);
  if (!baseRate || !phpRate) return;

  bucket[key] = numericAmount * (phpRate / baseRate);
}

export function parseTurkeyPrice(value) {
  if (value === undefined || value === null || value === "" || value === "null") return "";
  return Number(String(value).replace(".", "")) / 100;
}

export function getArgentinaPhpPrice(amount, rates) {
  const ars = +amount;
  if (!Number.isFinite(ars) || ars <= 0 || !rates?.ARS) return null;

  const phpPerARS = Number(rates.PHP) / Number(rates.ARS);
  const basePhp = ars * phpPerARS;
  const vat = basePhp * 0.21;
  const regionality = basePhp * 1.21 * ((1500 - 12100 * phpPerARS) / (12100 * phpPerARS));
  return basePhp + vat + regionality;
}

export function getPsRegionalPrices(review, rates) {
  const prices = {};

  addPhpCandidate(prices, "ID", review.idSalePrice || review.idPrice, "IDR", rates);
  addPhpCandidate(prices, "IN", review.inSalePrice || review.inPrice, "INR", rates);
  addPhpCandidate(prices, "SG", review.sgSalePrice || review.sgPrice, "SGD", rates);
  addPhpCandidate(prices, "TR", parseTurkeyPrice(review.trSalePrice || review.trPrice), "TRY", rates);
  addPhpCandidate(prices, "US", review.usSalePrice || review.usPrice, "USD", rates);
  addPhpCandidate(prices, "HK", review.hkSalePrice || review.hkPrice, "HKD", rates);

  return prices;
}

function putLowest(bucket, code, value) {
  if (!Number.isFinite(value) || value <= 0) return;
  if (bucket[code] === undefined || value < bucket[code]) bucket[code] = value;
}

function toPhp(amount, currency, rates) {
  return +amount * (Number(rates?.PHP) / Number(rates?.[currency] || 1));
}

export function getLowestPhpPrice(review, rates) {
  if (!rates?.PHP) return Infinity;
  const prices = {};

  if (review.platform === "Playstation") {
    Object.assign(prices, getPsRegionalPrices(review, rates));
  } else {
    addPhpCandidate(prices, "US_Sale", review.SalePrice, "USD", rates);
    addPhpCandidate(prices, "US_Full", review.Price, "USD", rates);
  }

  addPhpCandidate(prices, "Canada", review.CanadaPrice, "CAD", rates);
  addPhpCandidate(prices, "Australia", review.AustraliaPrice, "AUD", rates);
  addPhpCandidate(prices, "Brazil", review.BrazilPrice, "BRL", rates);
  addPhpCandidate(prices, "Norway", review.NorwayPrice, "NOK", rates);
  addPhpCandidate(prices, "Poland", review.PolandPrice, "PLN", rates);
  addPhpCandidate(prices, "Mexico", review.MexicoPrice, "MXN", rates);
  addPhpCandidate(prices, "Hong Kong", review.HongKongPrice, "HKD", rates);
  addPhpCandidate(prices, "Korea", review.KoreaPrice, "KRW", rates);
  addPhpCandidate(prices, "Japan", review.JapanPrice, "JPY", rates);
  addPhpCandidate(prices, "Philippines", review.PhilippinesPrice, "PHP", rates);
  addPhpCandidate(prices, "Turkey", review.TurkeyPrice, "TRY", rates);

  const argentina = getArgentinaPhpPrice(review.ArgentinaPrice, rates);
  if (argentina !== null) prices.Argentina = argentina;

  const values = Object.values(prices).filter((value) => Number.isFinite(value) && value > 0);
  return values.length ? Math.min(...values) : Infinity;
}

export function getRankedRegionCodes(review, rates) {
  if (!rates?.PHP) return [];

  if (review.platform === "Playstation") {
    return Object.entries(getPsRegionalPrices(review, rates))
      .filter(([, phpPrice]) => Number.isFinite(phpPrice) && phpPrice > 0)
      .sort((a, b) => a[1] - b[1])
      .map(([region]) => region);
  }

  const prices = {};
  putLowest(prices, "US", toPhp(review.SalePrice, "USD", rates));
  putLowest(prices, "US", toPhp(review.Price, "USD", rates));
  putLowest(prices, "CA", toPhp(review.CanadaPrice, "CAD", rates));
  putLowest(prices, "CH", toPhp(review.SwitzerlandPrice, "CHF", rates));
  putLowest(prices, "AU", toPhp(review.AustraliaPrice, "AUD", rates));
  putLowest(prices, "BR", toPhp(review.BrazilPrice, "BRL", rates));
  putLowest(prices, "NO", toPhp(review.NorwayPrice, "NOK", rates));
  putLowest(prices, "PL", toPhp(review.PolandPrice, "PLN", rates));
  putLowest(prices, "MX", toPhp(review.MexicoPrice, "MXN", rates));
  putLowest(prices, "HK", toPhp(review.HongKongPrice, "HKD", rates));
  putLowest(prices, "KR", toPhp(review.KoreaPrice, "KRW", rates));
  putLowest(prices, "JP", toPhp(review.JapanPrice, "JPY", rates));
  putLowest(prices, "PH", toPhp(review.PhilippinesPrice, "PHP", rates));
  putLowest(prices, "TR", toPhp(review.TurkeyPrice, "TRY", rates));

  const argentina = getArgentinaPhpPrice(review.ArgentinaPrice, rates);
  if (argentina !== null) putLowest(prices, "AR", argentina);

  return Object.entries(prices)
    .sort((a, b) => a[1] - b[1])
    .map(([region]) => region);
}

export function getCheapestRegionCode(review, rates) {
  return getRankedRegionCodes(review, rates)[0] || null;
}

export function getDeepSaleRegionalPrices(review, rates) {
  const prices = {};
  if (!rates?.PHP) return [];

  if (review.platform === "Playstation") {
    Object.assign(prices, getPsRegionalPrices(review, rates));
  } else {
    addPhpCandidate(prices, "US", review.SalePrice || review.Price, "USD", rates);
    addPhpCandidate(prices, "CA", review.CanadaPrice, "CAD", rates);
    addPhpCandidate(prices, "PE", review.PeruPrice, "PEN", rates);
    addPhpCandidate(prices, "AU", review.AustraliaPrice, "AUD", rates);
    addPhpCandidate(prices, "CO", review.ColombiaPrice, "COP", rates);
    addPhpCandidate(prices, "ZA", review.SouthafricaPrice, "ZAR", rates);
    addPhpCandidate(prices, "BR", review.BrazilPrice, "BRL", rates);
    addPhpCandidate(prices, "NO", review.NorwayPrice, "NOK", rates);
    addPhpCandidate(prices, "PL", review.PolandPrice, "PLN", rates);
    addPhpCandidate(prices, "NZ", review.NewZealandPrice, "NZD", rates);
    addPhpCandidate(prices, "MX", review.MexicoPrice, "MXN", rates);
    addPhpCandidate(prices, "HK", review.HongKongPrice, "HKD", rates);
    addPhpCandidate(prices, "KR", review.KoreaPrice, "KRW", rates);
    addPhpCandidate(prices, "JP", review.JapanPrice, "JPY", rates);
    addPhpCandidate(prices, "SG", review.SingaporePrice, "SGD", rates);
    addPhpCandidate(prices, "MY", review.MalaysiaPrice, "MYR", rates);
    addPhpCandidate(prices, "TH", review.ThailandPrice, "THB", rates);
    addPhpCandidate(prices, "PH", review.PhilippinesPrice, "PHP", rates);

    const argentina = getArgentinaPhpPrice(review.ArgentinaPrice, rates);
    if (argentina !== null) prices.AR = argentina;
  }

  return Object.entries(prices)
    .map(([region, php]) => ({ region, php }))
    .filter(({ php }) => Number.isFinite(php) && php > 0)
    .sort((a, b) => a.php - b.php);
}
