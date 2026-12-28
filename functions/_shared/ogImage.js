// Shared plumbing for the /og/* image endpoints: build the image URLs, inline
// the fetched bitmaps as data URIs (satori needs data URIs for <img>), and
// cache the rendered PNG at the edge.
const WESERV = "https://images.weserv.nl/?url=";

function weservSource(url) {
  if (url.startsWith(WESERV)) {
    try {
      return new URL(url).searchParams.get("url") || url;
    } catch (error) {
      return url;
    }
  }
  return url;
}

// The catalog exports a 240px square thumbnail; ask weserv for the size the
// card needs instead. `blur` produces the blurred backdrop in one request
// rather than processing the bitmap in the Worker.
export function coverSrc(source, { width, height, blur = 0 } = {}) {
  if (!source) return null;
  const upstream = weservSource(String(source));
  const params =
    `w=${width}&h=${height}&fit=cover&output=jpg&q=80` + (blur ? `&blur=${blur}` : "");
  return `${WESERV}${encodeURIComponent(upstream)}&${params}`;
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function fetchDataUri(url, fetcher = fetch) {
  // One retry: weserv occasionally hiccups, and a failed render used to surface
  // to Facebook as a non-image response ("Invalid Image Content Type").
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetcher(url, { cf: { cacheTtl: 86400, cacheEverything: true } });
      if (!response.ok) throw new Error(`image unavailable (${response.status})`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      return `data:image/jpeg;base64,${bytesToBase64(bytes)}`;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

export function imageHeaders(cacheSeconds = 86400) {
  return {
    "Content-Type": "image/png",
    "Cache-Control": `public, max-age=${cacheSeconds}`,
  };
}

// Last resort when the card cannot be rendered: serve the plain cover art so
// crawlers (which treat any non-image response as "invalid content type") still
// get a usable 1200x630 image.
async function fallbackImage(fallbackUrl, cacheSeconds) {
  try {
    const response = await fetch(fallbackUrl, {
      cf: { cacheTtl: 86400, cacheEverything: true },
    });
    const type = response.headers.get("content-type") || "";
    if (response.ok && type.startsWith("image/")) {
      return new Response(await response.arrayBuffer(), {
        headers: {
          "Content-Type": type,
          "Cache-Control": `public, max-age=${Math.min(cacheSeconds, 3600)}`,
        },
      });
    }
  } catch (error) {
    // Fall through to the redirect below.
  }
  return new Response(null, {
    status: 302,
    headers: { Location: fallbackUrl, "Cache-Control": "public, max-age=300" },
  });
}

// Renders once per (URL, version) and reuses the PNG from Cloudflare's cache on
// repeat scrapes. Dropping the render cost matters because crawlers hit the
// same cards repeatedly.
export async function ogResponse({ request, waitUntil, render, fallback = null, cacheSeconds = 86400 }) {
  let cache = null;
  let cacheKey = null;
  try {
    cache = caches.default;
    cacheKey = new Request(request.url, { method: "GET" });
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  } catch (error) {
    // Cache API unavailable: fall through and render.
    cache = null;
  }

  try {
    const png = await render();
    const response = new Response(png, { headers: imageHeaders(cacheSeconds) });
    if (waitUntil && cache) waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
    return response;
  } catch (error) {
    console.error("og: render failed", error?.message || error);
    if (fallback) {
      // `fallback` may be a URL string or a lazy resolver (so the cache-hit
      // path above never pays for the lookup).
      let url = fallback;
      if (typeof fallback === "function") {
        try {
          url = await fallback();
        } catch (fallbackError) {
          url = null;
        }
      }
      if (url) return fallbackImage(url, cacheSeconds);
    }
    return new Response("Not found", { status: 404 });
  }
}
