// /og/steam/:appid -> 1200x630 PNG Open Graph card for a Steam game. The Steam
// catalog export is Philippines-only, so the card shows a single price row.
import { dataOrigin, lookupSteamCard } from "../../_shared/gameMeta.js";
import { renderCard } from "../../_shared/ogCard.js";
import { discountPercent, steamRows } from "../../_shared/ogPrices.js";
import { coverSrc, fetchDataUri, ogResponse } from "../../_shared/ogImage.js";

export async function onRequest(context) {
  const { request, params, env, waitUntil } = context;
  const origin = dataOrigin(env);

  return ogResponse({
    request,
    waitUntil,
    async render() {
      const item = await lookupSteamCard(params.appid, origin);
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
