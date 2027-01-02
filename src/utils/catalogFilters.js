import { genreFilterTokens, genreMatchesFilter } from "./catalogGenres";
import { CONTENT_TYPE_VALUES } from "./catalogQuery";
import { isComingSoon } from "./catalogSorting";
import { isSwitchFreeGame } from "./switchPrices";

const DLC_MARKERS = new Set(["INDIVIDUAL", "DLC", "BUNDLE"]);
const BUNDLE_MARKERS = new Set(["ROM BUNDLE"]);

// Matches the badge shown on GameCard: DLC badge for Individual/DLC/Bundle,
// BUNDLE badge for ROM Bundle, no badge (Base) for everything else.
export function contentTypeOf(review) {
  const raw = String(review?.ESRBRating ?? review?.dlcType ?? "").trim().toUpperCase();
  if (BUNDLE_MARKERS.has(raw)) return "Bundle";
  if (DLC_MARKERS.has(raw)) return "DLC";
  return "Base";
}

function isZeroAmount(value) {
  if (value === null || value === undefined || value === "") return false;
  const amount = Number(value);
  return Number.isFinite(amount) && amount === 0;
}

// Free titles (Switch eShop free-to-play, free Steam games) are exported as 0
// in every region they sell in; the lowest-PHP helper returns 0 for Steam and
// Infinity for Switch cards because it ignores zero amounts.
export function isFreePriceGame(review) {
  if (!review) return false;
  if (isSwitchFreeGame(review)) return true;
  return isZeroAmount(review.final_price_php) || isZeroAmount(review._lowestPHP);
}

function selectedContentTypes(typeFilter) {
  if (!Array.isArray(typeFilter)) return CONTENT_TYPE_VALUES.map((type) => type.toLowerCase());
  const valid = new Set(CONTENT_TYPE_VALUES.map((type) => type.toLowerCase()));
  return typeFilter
    .map((type) => String(type).trim().toLowerCase())
    .filter((type) => valid.has(type));
}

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
  typeFilter,
  rates,
  saleStatus,
}) {
  return {
    searchText: normalizeSearchText(searchQuery),
    filterGenres: genreFilterTokens(filterField),
    publisherTerms: publisherFilter
      .split(",")
      .map((publisher) => publisher.trim().toLowerCase())
      .filter(Boolean),
    routePlatform: (Array.isArray(routePlatformField)
      ? routePlatformField
      : routePlatformField ? [routePlatformField] : [])
      .map((platform) => String(platform).trim().toLowerCase())
      .filter(Boolean),
    priceRangeDropDown,
    priceRangeField,
    priceRangeLow,
    priceRangeLowExclusive,
    regionFilter,
    latestDropDown,
    deckFilter,
    lowFilter,
    contentTypes: selectedContentTypes(typeFilter),
    rates,
    saleStatus,
    ratesReady: Boolean(rates?.PHP),
  };
}

const reviewSearchCache = new WeakMap();
// normalizeSearchText strips every non-alphanumeric character, so joined
// fields need a separator that survives normalization to keep matches from
// spanning the boundary (title "KATAMARI" + slug "once-upon-a-katamari" used
// to read as "...katamari once..." and match "mario"). The pipe is dropped
// from the query by normalizeSearchText, so it can never be searched for.
const FIELD_SEPARATOR = "|";

function reviewSearchText(review) {
  if (!review || typeof review !== "object") {
    return [
      normalizeSearchText(review?.Title || ""),
      normalizeSearchText(review?.Slug || review?.slug || ""),
    ].join(FIELD_SEPARATOR);
  }
  let cached = reviewSearchCache.get(review);
  if (cached === undefined) {
    cached = [
      normalizeSearchText(review.Title || ""),
      normalizeSearchText(review.Slug || review.slug || ""),
    ].join(FIELD_SEPARATOR);
    reviewSearchCache.set(review, cached);
  }
  return cached;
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
    contentTypes,
    rates,
    saleStatus,
    ratesReady,
  } = context;

  if (searchText && !reviewSearchText(review).includes(searchText)) {
    return false;
  }

  const gamePlatform = String(review.platform || "").trim().toLowerCase();
  const matchesPlatform = (selected) => {
    if (selected === "switch") return gamePlatform === "nintendo switch";
    if (selected === "switch 2") return gamePlatform === "nintendo switch 2";
    return gamePlatform === selected;
  };
  if (routePlatform.length && !routePlatform.some(matchesPlatform)) return false;

  if (!genreMatchesFilter(review.genre || review.Genre || "", filterGenres)) {
    return false;
  }

  if (Array.isArray(contentTypes) && contentTypes.length < CONTENT_TYPE_VALUES.length) {
    if (!contentTypes.includes(contentTypeOf(review).toLowerCase())) return false;
  }

  if (publisherTerms.length) {
    const publisher = String(review.Publisher || "").trim().toLowerCase();
    if (!publisherTerms.includes(publisher)) return false;
  }

  const isSteam = review.platform === "Steam";
  if (priceRangeDropDown !== "All Price Range" && (ratesReady || isSteam)) {
    const freeGame = isFreePriceGame(review);
    if (priceRangeDropDown === "Free") {
      if (!freeGame) return false;
    } else {
      // Free titles have their own filter button; valued price ranges only
      // match paid games so ₱0 cards do not show up under a price value.
      if (freeGame) return false;
      const lowPhp = review._lowestPHP ?? helpers.getLowestPhpPrice(review, rates);
      const inRange =
        lowPhp <= priceRangeField &&
        (priceRangeLowExclusive ? lowPhp > priceRangeLow : lowPhp >= priceRangeLow);
      if (!inRange) return false;
    }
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

  if (latestDropDown === "Coming Soon" && !isComingSoon(review)) return false;
  // New Releases lists already-released titles; upcoming dates belong to the
  // Coming Soon sort only.
  if (latestDropDown === "New Releases" && isComingSoon(review)) return false;

  // Free titles have no meaningful price, so price sorting lists paid games only.
  if ((latestDropDown === "Price ↑" || latestDropDown === "Price ↓") && isFreePriceGame(review)) {
    return false;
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
