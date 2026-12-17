import { normalizeGenre } from "./catalogSorting";

export function normalizeSearchText(value = "") {
  return String(value)
    .replace(/[^a-zA-Z0-9é ]/g, "")
    .replace("é", "e")
    .replace(/\s/g, "")
    .toLowerCase();
}

export function createCatalogFilterContext({
  filterField,
  searchQuery,
  publisherFilter,
  routePlatformField,
  priceRangeDropDown,
  priceRangeField,
  priceRangeLow,
  priceRangeLowExclusive,
  regionFilter,
  latestDropDown,
  lowFilter,
  rates,
  saleStatus,
}) {
  const cleanFilterField = filterField
    .replace(/[^a-zA-Z0-9é, -]/g, "")
    .replace("é", "e")
    .replace(/\s/g, "")
    .toLowerCase();

  return {
    searchText: normalizeSearchText(searchQuery),
    filterGenres: cleanFilterField
      ? cleanFilterField.split(",").map((genre) => genre.trim()).filter(Boolean)
      : [],
    publisherTerms: publisherFilter
      .split(",")
      .map((publisher) => publisher.trim().toLowerCase())
      .filter(Boolean),
    routePlatform: String(routePlatformField).toLowerCase(),
    priceRangeDropDown,
    priceRangeField,
    priceRangeLow,
    priceRangeLowExclusive,
    regionFilter,
    latestDropDown,
    lowFilter,
    rates,
    saleStatus,
    ratesReady: Boolean(rates?.PHP),
  };
}

export function matchesCatalogFilters(review, context, helpers) {
  const {
    searchText,
    filterGenres,
    publisherTerms,
    routePlatform,
    priceRangeDropDown,
    priceRangeField,
    priceRangeLow,
    priceRangeLowExclusive,
    regionFilter,
    latestDropDown,
    lowFilter,
    rates,
    saleStatus,
    ratesReady,
  } = context;

  if (!normalizeSearchText(`${review.Title || ""} ${review.Slug || review.slug || ""}`).includes(searchText)) {
    return false;
  }

  if (
    filterGenres.length &&
    !filterGenres.some((genre) => normalizeGenre(review.genre || "").includes(genre))
  ) {
    return false;
  }

  if (!String(review.platform || "").toLowerCase().includes(routePlatform)) return false;

  if (publisherTerms.length) {
    const publisher = String(review.Publisher || "").trim().toLowerCase();
    if (!publisherTerms.includes(publisher)) return false;
  }

  if (priceRangeDropDown !== "All Price Range" && ratesReady) {
    const lowPhp = review._lowestPHP ?? helpers.getLowestPhpPrice(review, rates);
    const inRange =
      lowPhp <= priceRangeField &&
      (priceRangeLowExclusive ? lowPhp > priceRangeLow : lowPhp >= priceRangeLow);
    if (!inRange) return false;
  }

  const hasRegionFilter =
    regionFilter.include.length || regionFilter.available.length || regionFilter.exclude.length;
  if (hasRegionFilter && ratesReady) {
    const rankedRegions =
      review._rankedRegions ?? helpers.getRankedRegionCodes(review, rates);
    const cheapestRegion = review._cheapestRegion ?? rankedRegions[0] ?? null;

    if (regionFilter.include.length && !regionFilter.include.includes(cheapestRegion)) return false;
    if (
      regionFilter.available.length &&
      !regionFilter.available.some((code) => rankedRegions.includes(code))
    ) return false;
    if (regionFilter.exclude.length && regionFilter.exclude.includes(cheapestRegion)) return false;
  }

  if (latestDropDown === "Best Deals" && ratesReady && !helpers.isDeepSale(review)) {
    return false;
  }

  if (lowFilter) {
    const cheapestRegion =
      review._cheapestRegion ?? helpers.getCheapestRegionCode(review, rates);
    if (helpers.resolveLowStatus(saleStatus?.[review.Slug], cheapestRegion) !== lowFilter) {
      return false;
    }
  }

  return true;
}
