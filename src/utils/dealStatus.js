// Matches the catalogue's deal filter: a card is on sale when it has a sale
// start date. Archived/retained pages omit SaleStarted and SaleEnds.
export function hasActiveDeal(game) {
  if (!game) return false;
  const started = String(game.SaleStarted || "").trim();
  return Boolean(started) && started !== "0000-00-00";
}

// Steam bucket rows carry an explicit onSale flag; older exports always had a
// price/expiration, so fall back to that when the flag is missing.
export function hasActiveSteamDeal(game) {
  if (!game) return false;
  if (game.onSale === true) return true;
  if (game.onSale === false) return false;
  return game.final_price_php != null || Boolean(game.expiration_date);
}

// Dev-only preview of a retained "no deal" page: /games/<slug>?preview=nodeal
export function isNoDealPreview(search = "") {
  if (process.env.NODE_ENV === "production") return false;
  return new URLSearchParams(search).get("preview") === "nodeal";
}
