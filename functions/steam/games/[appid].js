// Pages Function for /steam/games/:appid.
// Same idea as functions/games/[slug].js: rewrite the head so link previews and
// crawlers see the game, falling back to the untouched response on any problem.
import { cachedDocument } from "../../_shared/documentCache.js";
import {
  buildSteamMeta,
  dataOrigin,
  lookupSteamCard,
  rewriteHead,
} from "../../_shared/gameMeta.js";

export async function onRequest(context) {
  const { request, next, params, env, waitUntil } = context;
  if (request.method !== "GET" && request.method !== "HEAD") return next();

  return cachedDocument({
    request,
    waitUntil,
    render: async () => {
      const response = await next();
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("text/html")) return { response };

      try {
        const card = await lookupSteamCard(params.appid, dataOrigin(env));
        if (!card) return { response };
        return {
          response: rewriteHead(
            response,
            buildSteamMeta(card, params.appid, {
              origin: new URL(request.url).origin,
            })
          ),
          cacheable: true,
        };
      } catch (error) {
        return { response };
      }
    },
  });
}
