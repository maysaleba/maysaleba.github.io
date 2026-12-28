// /og/steam/:appid -> 1200x630 JPEG Open Graph card for a Steam game. The Steam
// catalog export is Philippines-only, so the card shows a single price row.
import { dataOrigin, lookupSteamCard } from "../../_shared/gameMeta.js";
import { renderCard } from "../../_shared/ogCard.js";
import { discountPercent, steamRows } from "../../_shared/ogPrices.js";
import { coverSrc, fetchDataUri, ogResponse } from "../../_shared/ogImage.js";

export async function onRequest(context) {
  const { request, params, env, waitUntil } = context;
  const origin = dataOrigin(env);
  // The card URL ends in `.jpg` (so crawlers see a real image extension); the
  // lookup itself works on the bare app id.
  const appid = String(params.appid || "").replace(/\.(png|jpe?g)$/i, "");
  // Kept from render() so the fallback image does not need a second lookup.
  let lookedUp = null;

  return ogResponse({
    request,
    waitUntil,
    // If the card cannot be rendered (catalog or cover image unavailable), serve
    // the plain 1200x630 cover art instead of a non-image response: crawlers
    // report those as "Invalid Image Content Type".
    async fallback() {
      const item = lookedUp || (await lookupSteamCard(appid, origin));
      return item?.image_url ? coverSrc(item.image_url, { width: 1200, height: 630 }) : null;
    },
    async render() {
      const item = await lookupSteamCard(appid, origin);
      lookedUp = item;
      if (!item) throw new Error("unknown game");

      const rows = steamRows(item);

      const art = coverSrc(item.image_url, { width: 630, height: 630 });
      const backdrop = coverSrc(item.image_url, { width: 1200, height: 630, blur: 18 });
      const [artData, backdropData] = await Promise.all([
        fetchDataUri(art),
        fetchDataUri(backdrop),
      ]);

      return renderCard({
        platform: "Steam",
        title: item.title,
        percent: discountPercent(item),
        rows,
        art: artData,
        backdrop: backdropData,
      });
    },
  });
}
