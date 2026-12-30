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
  "Latest Release": (a, b) =>
    new Date(b.ReleaseDate) - new Date(a.ReleaseDate),
  "Price ↓": (a, b) => a._lowestPHP - b._lowestPHP,
  "Price ↑": (a, b) => b._lowestPHP - a._lowestPHP,
  "Best Deals": (a, b) => a.platform === "Steam" && b.platform === "Steam"
    ? b.bestDealScore - a.bestDealScore || steamOrder(a, b)
    : (b.Popularity || 0) - (a.Popularity || 0) ||
    (b.SCORE || 0) - (a.SCORE || 0) ||
    new Date(b.ReleaseDate) - new Date(a.ReleaseDate),
};

export function normalizeGenre(genre = "") {
  return genre
    .toLowerCase()
    .replaceAll("role playing games", "role-playing, rpg")
    .replaceAll("driving/racing", "racing")
    .replaceAll("sport", "sports")
    .replaceAll("music/rhythm", "music")
    .replaceAll("simulator", "simulation")
    .replaceAll("brain training", "puzzle")
    .replaceAll("board game", "strategy")
    .replaceAll("party", "multiplayer")
    .replaceAll("family", "unique")
    .replaceAll("casual", "unique");
}
