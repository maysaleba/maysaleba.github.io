export function sortCatalog(element, property, propertyType, ascending) {
  const sorted = [...element];

  switch (propertyType) {
    case "int":
      sorted.sort((a, b) => {
        const aValue = parseInt(a[property]) || Number.MIN_SAFE_INTEGER;
        const bValue = parseInt(b[property]) || Number.MIN_SAFE_INTEGER;
        return ascending ? aValue - bValue : bValue - aValue;
      });
      break;
    case "date":
      sorted.sort((a, b) => {
        const aDate = new Date(a[property]);
        const bDate = new Date(b[property]);
        return ascending ? aDate - bDate : bDate - aDate;
      });
      break;
    default:
      sorted.sort((a, b) => {
        const aValue = (a[property] || "").toString().toLowerCase();
        const bValue = (b[property] || "").toString().toLowerCase();
        return ascending ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
      });
  }

  return sorted;
}

function steamOrder(a, b) {
  return (a.steam_rank ?? Number.MAX_SAFE_INTEGER) - (b.steam_rank ?? Number.MAX_SAFE_INTEGER);
}

// Steam dates look like "28 Jan, 2027"; console catalogs use ISO strings and
// the "0000-00-00" no-date sentinel.
export function releaseTime(card) {
  const raw = card?.ReleaseDate;
  if (!raw) return NaN;
  return new Date(raw).getTime();
}

export function isComingSoon(card, now = Date.now()) {
  const time = releaseTime(card);
  return Number.isFinite(time) && time > now;
}

function releaseSortValue(card) {
  const time = releaseTime(card);
  return Number.isFinite(time) ? time : null;
}

// Off-sale Switch cards carry the "0000-00-00" no-sale sentinel; sort them
// after every real sale start instead of producing NaN comparisons.
function saleStartTime(card) {
  const started = card?.SaleStarted;
  if (!started || started === "0000-00-00") return -Infinity;
  const time = new Date(started).getTime();
  return Number.isFinite(time) ? time : -Infinity;
}

export const CATALOG_SORTERS = {
  Popular: (a, b) => b.Popularity - a.Popularity,
  "Top Rated": (a, b) => a.platform === "Steam" && b.platform === "Steam"
    ? steamOrder(a, b)
    : b.SCORE - a.SCORE,
  "New Discounts": (a, b) => a.platform === "Steam" && b.platform === "Steam"
    ? b.detectedAt - a.detectedAt || b.newDiscountScore - a.newDiscountScore || steamOrder(a, b)
    : saleStartTime(b) - saleStartTime(a) || b.SCORE - a.SCORE,
  "New Releases": (a, b) =>
    (releaseSortValue(b) ?? Number.MIN_SAFE_INTEGER)
    - (releaseSortValue(a) ?? Number.MIN_SAFE_INTEGER),
  "Coming Soon": (a, b) =>
    (releaseSortValue(a) ?? Number.MAX_SAFE_INTEGER)
    - (releaseSortValue(b) ?? Number.MAX_SAFE_INTEGER),
  "Price ↑": (a, b) => a._lowestPHP - b._lowestPHP,
  "Price ↓": (a, b) => b._lowestPHP - a._lowestPHP,
  "Best Deals": (a, b) => a.platform === "Steam" && b.platform === "Steam"
    ? b.bestDealScore - a.bestDealScore || steamOrder(a, b)
    : (b.Popularity || 0) - (a.Popularity || 0) ||
    (b.SCORE || 0) - (a.SCORE || 0) ||
    new Date(b.ReleaseDate) - new Date(a.ReleaseDate),
};

export { normalizeGenre } from "./catalogGenres";
