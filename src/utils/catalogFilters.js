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
  deckFilter,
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
    deckFilter,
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
    deckFilter,
    lowFilter,
    rates,
    saleStatus,
    ratesReady,
  } = context;

  if (searchText && !normalizeSearchText(`${review.Title || ""} ${review.Slug || review.slug || ""}`).includes(searchText)) {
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

  const isSteam = review.platform === "Steam";
  if (priceRangeDropDown !== "All Price Range" && (ratesReady || isSteam)) {
    const lowPhp = review._lowestPHP ?? helpers.getLowestPhpPrice(review, rates);
    const inRange =
      lowPhp <= priceRangeField &&
      (priceRangeLowExclusive ? lowPhp > priceRangeLow : lowPhp >= priceRangeLow);
    if (!inRange) return false;
  }

  const hasRegionFilter =
    regionFilter.include.length || regionFilter.available.length || regionFilter.exclude.length;
  if (hasRegionFilter && ratesReady && !isSteam) {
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

  if (isSteam) {
    if (deckFilter && (review.steam_deck_status || "Unknown") !== deckFilter) return false;
    if (!lowFilter) return true;
    // Non-low Steam rows export low_status as null; "not_low" is the complement.
    if (lowFilter === "not_low") return !review.low_status;
    return review.low_status === lowFilter;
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
