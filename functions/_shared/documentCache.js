// Edge cache for the head-rewritten HTML documents served by /games/:slug and
// /steam/games/:appid.
//
// A miss costs a catalog bucket subrequest (two for a PlayStation slug, since
// the Switch bucket is tried first), a gzip decompress and a JSON.parse of the
// whole bucket just to find one game. Crawlers (Facebook, X, WhatsApp,
// Googlebot) scrape the same link repeatedly, so without a cache that identical
// lookup runs on every single scrape.
//
// Only successful rewrites are stored: an unknown slug is left uncached so a
// game added by the next catalog export is not pinned as "not found" until the
// TTL expires.

export const DOCUMENT_CACHE_SECONDS = 600;

// The query string is dropped from the key. The rewritten document depends only
// on the slug and the request origin, and crawlers append their own tracking
// params (?fbclid=, ?utm_*), which would otherwise turn every hit into a miss
// and every scrape into a bucket fetch.
function cacheKeyFor(request) {
  const url = new URL(request.url);
  url.search = "";
  return new Request(url.toString(), { method: "GET" });
}

// `render` returns `{ response, cacheable }`. Only GETs are cached: a HEAD must
// still reach `render` so the head is built from the current catalog.
export async function cachedDocument({
  request,
  waitUntil,
  render,
  cacheSeconds = DOCUMENT_CACHE_SECONDS,
}) {
  if (request.method !== "GET") {
    const { response } = await render();
    return response;
  }

  let cache = null;
  let key = null;
  try {
    cache = caches.default;
    key = cacheKeyFor(request);
    const hit = await cache.match(key);
    if (hit) {
      const headers = new Headers(hit.headers);
      // The stored copy carries the long TTL that keeps it fresh in the cache.
      // Restore the shell's own `max-age=0` on the way out: a browser holding a
      // pre-deploy shell would ask for the old hashed bundle names afterwards.
      headers.set(
        "Cache-Control",
        `public, max-age=0, must-revalidate, s-maxage=${cacheSeconds}`
      );
      headers.set("X-Page-Cache", "hit");
      return new Response(hit.body, { status: hit.status, headers });
    }
  } catch (error) {
    // Cache API unavailable: fall through and serve uncached.
    cache = null;
  }

  const { response, cacheable = false } = await render();
  if (!cache || !key || !cacheable || response.status !== 200) return response;

  // Buffered rather than cloned: index.html is a few KB, and HTMLRewriter's
  // transformed body is a stream, which a clone would tee for the lifetime of
  // the response. Buffering keeps the stored and returned copies identical.
  const body = await response.arrayBuffer();

  const storeHeaders = new Headers(response.headers);
  // The shell is served by Pages with `max-age=0, must-revalidate`, which the
  // Cache API reads as already stale, so the stored copy needs its own
  // freshness. The returned copy keeps the original headers, so a browser never
  // pins a stale shell across a deploy.
  storeHeaders.set(
    "Cache-Control",
    `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`
  );
  storeHeaders.delete("content-length");
  const store = new Response(body, { status: 200, headers: storeHeaders });

  const put = cache.put(key, store).catch(() => {});
  if (waitUntil) waitUntil(put);
  else await put;

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("X-Page-Cache", "miss");
  return new Response(body, { status: 200, headers });
}
