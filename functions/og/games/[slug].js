// /og/games/:slug -> 1200x630 JPEG Open Graph card for a Switch or PlayStation
// game. Rendered on demand (Workers Paid) and cached at the edge for an hour.
import { dataOrigin, lookupConsoleCard } from "../../_shared/gameMeta.js";
import { renderCard } from "../../_shared/ogCard.js";
import {
  discountPercent,
  loadRates,
  playstationRows,
  switchRows,
} from "../../_shared/ogPrices.js";
import { coverSrc, fetchDataUri, ogResponse } from "../../_shared/ogImage.js";

export async function onRequest(context) {
  const { request, params, env, waitUntil } = context;
  const origin = dataOrigin(env);
  // The card URL ends in `.jpg` (so crawlers see a real image extension); the
  // lookup itself works on the bare slug.
  const slug = String(params.slug || "").replace(/\.(png|jpe?g)$/i, "");
  // Kept from render() so the fallback image does not need a second lookup.
  let lookedUp = null;

  return ogResponse({
    request,
    waitUntil,
    // If the card cannot be rendered (catalog or cover image unavailable), serve
    // the plain 1200x630 cover art instead of a non-image response: crawlers
    // report those as "Invalid Image Content Type".
    async fallback() {
      const card = lookedUp || (await lookupConsoleCard(slug, origin));
      return card?.Image ? coverSrc(card.Image, { width: 1200, height: 630 }) : null;
    },
    async render() {
      const card = await lookupConsoleCard(slug, origin);
      lookedUp = card;
      if (!card) throw new Error("unknown game");

      const isSwitch = /switch/i.test(String(card.platform || ""));
      const rates = await loadRates();
      // Off-sale cards carry regular prices now, so the price rows render the
      // same way as a sale card (percent = 0); the "isn't discounted" box only
      // shows when there are no price rows at all.
      const rows = isSwitch ? switchRows(card, rates) : playstationRows(card, rates);

      const art = coverSrc(card.Image, { width: 630, height: 630 });
      const backdrop = coverSrc(card.Image, { width: 1200, height: 630, blur: 18 });
      const [artData, backdropData] = await Promise.all([
        fetchDataUri(art),
        fetchDataUri(backdrop),
      ]);

      return renderCard({
        platform: card.platform,
        slug: card.Slug,
        title: card.Title,
        percent: discountPercent(card),
        rows,
        art: artData,
        backdrop: backdropData,
      });
    },
  });
}
