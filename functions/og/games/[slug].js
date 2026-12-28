// /og/games/:slug -> 1200x630 PNG Open Graph card for a Switch or PlayStation
// game. Rendered on demand (Workers Paid) and cached at the edge per version.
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

  return ogResponse({
    request,
    waitUntil,
    async render() {
      const card = await lookupConsoleCard(params.slug, origin);
      if (!card) throw new Error("unknown game");

      const isSwitch = /switch/i.test(String(card.platform || ""));
      const rates = await loadRates();
      // Off-sale games have no price fields; the card falls back to the
      // "isn't discounted right now" box the site shows in that case.
      const rows = isSwitch ? switchRows(card, rates) : playstationRows(card, rates);

      const art = coverSrc(card.Image, { width: 630, height: 630 });
      const backdrop = coverSrc(card.Image, { width: 1200, height: 630, blur: 18 });
      const [artData, backdropData] = await Promise.all([
        fetchDataUri(art),
        fetchDataUri(backdrop),
      ]);

      return renderCard({
        platform: card.platform,
        title: card.Title,
        percent: discountPercent(card),
        rows,
        art: artData,
        backdrop: backdropData,
      });
    },
  });
}
