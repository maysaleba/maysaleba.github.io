// Shared helpers for the per-game Open Graph / meta rewriting Cloudflare Pages
// Functions. The text mirrors what the React app sets through Helmet
// (src/features/gameDetails/GameSeo.js and src/SteamDetailsPage.js) so that the
// server-rendered head and the client-rendered head agree.

export const SITE_ORIGIN = "https://maysaleba.com";
export const BUCKET_COUNT = 512;
export const DEFAULT_DATA_ORIGIN = "https://maysaleba.github.io";

export function dataOrigin(env) {
  return String(env?.DATA_ORIGIN || DEFAULT_DATA_ORIGIN).replace(/\/+$/, "");
}

// Must match switch-catalog/exportSwitch.js and
// playstation-catalog/exportPlaystation.js bucketForSlug (FNV-1a, 32-bit).
export function bucketForSlug(slug, count = BUCKET_COUNT) {
  let hash = 0x811c9dc5;
  const text = String(slug || "");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
}

// Steam detail buckets are addressed by appid modulo the bucket count.
export function steamBucket(appid, count = BUCKET_COUNT) {
  return Number(appid) % count;
}

// Deliberately no `cf: { cacheEverything: true, cacheTtl }` here: those flags
// force Cloudflare to cache the subrequest response regardless of status, so a
// momentary 5xx/429 from GitHub Pages would stick for the whole TTL and every
// card in that colo 404'd until it expired. GitHub Pages already sends
// Cache-Control: max-age=600 on the 200s, which the default cache honours.
async function fetchGzipJson(url, fetcher = fetch) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetcher(url);
      if (!response.ok) throw new Error(`Data unavailable (${response.status})`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
      const body = isGzip
        ? await new Response(
            new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))
          ).text()
        : new TextDecoder().decode(bytes);
      return JSON.parse(body);
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  throw lastError;
}

// /games/:slug covers both the Switch and PlayStation catalogs; the site tries
// the Switch bucket first, so do the same here.
export async function lookupConsoleCard(slug, origin, fetcher = fetch) {
  const key = String(slug || "").trim();
  if (!key) return null;
  const bucket = bucketForSlug(key);
  const sources = [
    `${origin}/switch-catalog/switch-data/${bucket}.json.gz`,
    `${origin}/playstation-catalog/playstation-data/${bucket}.json.gz`,
  ];
  for (const url of sources) {
    try {
      const cards = await fetchGzipJson(url, fetcher);
      if (!Array.isArray(cards)) continue;
      const card = cards.find((item) => item && item.Slug === key);
      if (card) return card;
    } catch (error) {
      // A missing bucket just means this platform does not have the slug.
    }
  }
  return null;
}

export async function lookupSteamCard(appid, origin, fetcher = fetch) {
  const id = String(appid || "").trim();
  if (!/^[0-9]{1,10}$/.test(id)) return null;
  const url = `${origin}/steam-catalog/steam-data/${steamBucket(id)}.json.gz`;
  const cards = await fetchGzipJson(url, fetcher);
  if (!Array.isArray(cards)) return null;
  return cards.find((item) => item && String(item.appid) === id) || null;
}

// Matches src/utils/dealStatus.js.
export function hasActiveDeal(card) {
  const started = String(card?.SaleStarted || "").trim();
  return Boolean(started) && started !== "0000-00-00";
}

export function hasActiveSteamDeal(item) {
  if (item?.onSale === true) return true;
  if (item?.onSale === false) return false;
  return item?.final_price_php != null || Boolean(item?.expiration_date);
}

// The exported card image is a 240px square thumbnail; ask images.weserv.nl for
// a 1200x630 social card instead (that is what Facebook and X expect).
export function socialImage(source) {
  if (!source) return null;
  const url = String(source);
  if (url.startsWith("https://images.weserv.nl/?url=")) {
    return /([?&])w=\d+/.test(url)
      ? url.replace(/([?&])w=\d+/, "$1w=1200&h=630&fit=cover")
      : `${url}&w=1200&h=630&fit=cover`;
  }
  return `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=1200&h=630&fit=cover&output=jpg&q=80`;
}

// Cache-busting token for the rendered card. Facebook keys images by URL, so a
// new sale (percent, price or end date) yields a fresh URL and therefore a
// fresh preview instead of the previous sale's cached image.
// Bumped whenever the card renderer changes in a way crawlers must re-fetch
// for. Facebook caches og:image results per URL (including failed fetches), so
// changing the renderer without changing the URL leaves shares pointing at the
// stale result.
const OG_CARD_VERSION = "2";

export function versionToken(...values) {
  const token = values
    .filter((value) => value != null && String(value) !== "")
    .join("-")
    .replace(/[^A-Za-z0-9._-]+/g, "")
    .slice(0, 48);
  return token ? `${OG_CARD_VERSION}-${token}` : OG_CARD_VERSION;
}

export function consoleCardImage(origin, card) {
  const version = versionToken(
    card.PercentOff,
    card.PhilippinesPrice,
    card.usSalePrice || card.SalePrice,
    card.SaleEnds
  );
  return `${origin}/og/games/${encodeURIComponent(card.Slug)}?v=${version}`;
}

export function steamCardImage(origin, item, appid) {
  const version = versionToken(item.final_price_php, item.expiration_date);
  return `${origin}/og/steam/${encodeURIComponent(appid)}?v=${version}`;
}

export function buildConsoleMeta(card, { origin = SITE_ORIGIN } = {}) {
  const platform = card.platform || "Nintendo Switch";
  const onSale = hasActiveDeal(card);
  return {
    title: `${card.Title} on ${platform} - May Sale Ba?`,
    description: onSale
      ? `Compare and find the cheapest price to buy ${card.Title} for the ${platform} in Philippine Peso`
      : `${card.Title} for the ${platform} is not on sale right now. See game details, screenshots, and current ${platform} deals in the Philippines.`,
    url: `${SITE_ORIGIN}/games/${card.Slug}`,
    image: consoleCardImage(origin, card),
    imageAlt: onSale
      ? `${card.Title} on ${platform} - cheapest prices in Philippine Peso`
      : `${card.Title} on ${platform} is not on sale right now`,
    robots: onSale ? "index,follow" : "noindex,follow",
  };
}

export function buildSteamMeta(item, appid, { origin = SITE_ORIGIN } = {}) {
  const onSale = hasActiveSteamDeal(item);
  return {
    title: `${item.title} on Steam - May Sale Ba?`,
    description:
      item.short_description ||
      (onSale
        ? `${item.title} on Steam - May Sale Ba?`
        : `${item.title} on Steam is not on sale right now. See game details, screenshots, and current Steam deals in the Philippines.`),
    url: `${SITE_ORIGIN}/steam/games/${appid}`,
    image: steamCardImage(origin, item, appid),
    imageAlt: onSale
      ? `${item.title} on Steam - Philippine Peso price`
      : `${item.title} on Steam is not on sale right now`,
    robots: onSale ? "index,follow" : "noindex,follow",
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Rewrites the static index.html head so crawlers that do not run JavaScript
// (Facebook, X, Googlebot's first pass) see the game instead of the site.
export function rewriteHead(response, meta) {
  // og:image:* properties are emitted immediately after og:image (see the
  // element.after() below) because Facebook's parser attaches them to the image
  // it just read. Declaring the dimensions lets it lay out the preview without
  // downloading the bitmap first, which is what its "images are processed
  // asynchronously" warning asks for.
  const imageProperties = meta.image
    ? [
        '<meta property="og:image:width" content="1200"/>',
        '<meta property="og:image:height" content="630"/>',
        '<meta property="og:image:type" content="image/png"/>',
        meta.imageAlt
          ? `<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}"/>`
          : "",
      ]
        .filter(Boolean)
        .join("")
    : "";

  const addedTags = [
    `<link rel="canonical" href="${escapeHtml(meta.url)}"/>`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}"/>`,
    '<meta name="twitter:card" content="summary_large_image"/>',
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}"/>`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}"/>`,
    meta.image ? `<meta name="twitter:image" content="${escapeHtml(meta.image)}"/>` : "",
    meta.imageAlt ? `<meta name="twitter:image:alt" content="${escapeHtml(meta.imageAlt)}"/>` : "",
  ]
    .filter(Boolean)
    .join("");

  let rewriter = new HTMLRewriter()
    .on("title", {
      element: (element) => element.setInnerContent(meta.title),
    })
    .on('meta[name="description"]', {
      element: (element) => element.setAttribute("content", meta.description),
    })
    .on('meta[property="og:title"]', {
      element: (element) => element.setAttribute("content", meta.title),
    })
    .on('meta[property="og:description"]', {
      element: (element) => element.setAttribute("content", meta.description),
    })
    .on('meta[property="og:url"]', {
      element: (element) => element.setAttribute("content", meta.url),
    })
    .on("head", {
      element: (element) => element.append(addedTags, { html: true }),
    });

  if (meta.image) {
    rewriter = rewriter.on('meta[property="og:image"]', {
      element: (element) => {
        element.setAttribute("content", meta.image);
        if (imageProperties) element.after(imageProperties, { html: true });
      },
    });
  }

  return rewriter.transform(response);
}
