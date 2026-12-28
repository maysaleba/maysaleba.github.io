// Pages Function for /games/:slug (Switch and PlayStation).
//
// Facebook, X and Googlebot's first pass do not run JavaScript, so without this
// every game link previewed as the generic home page. The function looks the
// game up in the catalog bucket the browser would load and rewrites the head of
// the same index.html the static host serves. Anything unexpected (unknown
// slug, data origin down) falls back to the untouched response.
import { cachedDocument } from "../_shared/documentCache.js";
import {
  buildConsoleMeta,
  dataOrigin,
  lookupConsoleCard,
  rewriteHead,
} from "../_shared/gameMeta.js";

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
        const card = await lookupConsoleCard(params.slug, dataOrigin(env));
        if (!card) return { response };
        return {
          response: rewriteHead(
            response,
            buildConsoleMeta(card, { origin: new URL(request.url).origin })
          ),
          cacheable: true,
        };
      } catch (error) {
        return { response };
      }
    },
  });
}
