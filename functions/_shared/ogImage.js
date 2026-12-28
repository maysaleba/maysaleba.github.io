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
  const response = await fetcher(url, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!response.ok) throw new Error(`image unavailable (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return `data:image/jpeg;base64,${bytesToBase64(bytes)}`;
}

export function imageHeaders(cacheSeconds = 86400) {
  return {
    "Content-Type": "image/png",
    "Cache-Control": `public, max-age=${cacheSeconds}`,
  };
}

// Renders once per (URL, version) and reuses the PNG from Cloudflare's cache on
// repeat scrapes. Dropping the render cost matters because crawlers hit the
// same cards repeatedly.
export async function ogResponse({ request, waitUntil, render, fallback = null, cacheSeconds = 86400 }) {
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: "GET" });

  try {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  } catch (error) {
    // Cache API unavailable: fall through and render.
  }

  try {
    const png = await render();
    const response = new Response(png, { headers: imageHeaders(cacheSeconds) });
    if (waitUntil) waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
    return response;
  } catch (error) {
    console.error("og: render failed", error?.message || error);
    if (fallback) {
      return new Response(null, {
        status: 302,
        headers: { Location: fallback, "Cache-Control": "public, max-age=300" },
      });
    }
    return new Response("Not found", { status: 404 });
  }
}
