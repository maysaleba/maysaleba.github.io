#!/usr/bin/env node
/**
 * Builds a data-driven sitemap index for https://maysaleba.com.
 *
 * The three catalog repos publish their on-sale cards in catalog.json.gz
 * (no-deal pages are bucket-only and stay out of the sitemap). Fetch those
 * files at build time and emit:
 *   sitemap.xml          -> <sitemapindex>
 *   sitemap-static.xml   -> static routes
 *   sitemap-switch.xml   -> on-sale Switch /games/:slug
 *   sitemap-playstation.xml -> on-sale PlayStation /games/:slug
 *   sitemap-steam-1.xml, -2.xml -> on-sale /steam/games/:appid
 *
 * A failed fetch only drops that platform's entries; the build still writes a
 * valid sitemap so a transient network error never breaks the deploy.
 */
const fs = require("fs");
const https = require("https");
const path = require("path");
const zlib = require("zlib");

const ORIGIN = "https://maysaleba.com";
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const SITEMAP_INDEX_FILE = path.join(PUBLIC_DIR, "sitemap.xml");
const MAX_URLS_PER_SITEMAP = 45000;

// Where the per-platform catalog repos publish their *.json.gz files. Today
// that is maysaleba.com (GitHub Pages serves /<repo>/<data>/ for the other
// repos under the custom domain). Once the site moves to Cloudflare Pages
// those paths belong to Cloudflare, so set CATALOG_ORIGIN to the github.io
// host while ORIGIN stays maysaleba.com for the URLs written into the sitemaps.
const CATALOG_ORIGIN = (process.env.CATALOG_ORIGIN || ORIGIN).replace(/\/+$/, "");

const STATIC_ROUTES = [
  "/",
  "/allgames",
  "/switch",
  "/switch-2",
  "/playstation",
  "/steam",
  "/giftcards",
  "/pasabuy",
  "/faq",
  "/flip",
];

const CATALOGS = [
  {
    key: "switch",
    dataUrl: `${CATALOG_ORIGIN}/switch-catalog/switch-data/catalog.json.gz`,
    routeFor: (card) => (card.Slug ? `/games/${card.Slug}` : null),
  },
  {
    key: "playstation",
    dataUrl: `${CATALOG_ORIGIN}/playstation-catalog/playstation-data/catalog.json.gz`,
    routeFor: (card) => (card.Slug ? `/games/${card.Slug}` : null),
  },
  {
    key: "steam",
    dataUrl: `${CATALOG_ORIGIN}/steam-catalog/steam-data/catalog.json.gz`,
    routeFor: (card) => (card.appid ? `/steam/games/${card.appid}` : null),
  },
];

const CHILD_SITEMAP_PATTERN = /^sitemap-(static|switch|playstation|steam(?:-\d+)?)\.xml$/;

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function fetchBuffer(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const request = https.get(
      url,
      {
        headers: { "Accept-Encoding": "gzip", "User-Agent": "maysaleba-sitemap/1.0" },
        timeout: 60000,
      },
      (response) => {
        const { statusCode, headers } = response;
        if ([301, 302, 303, 307, 308].includes(statusCode) && headers.location && redirects < 5) {
          response.resume();
          const next = new URL(headers.location, url).toString();
          fetchBuffer(next, redirects + 1).then(resolve, reject);
          return;
        }
        if (statusCode !== 200) {
          response.resume();
          reject(new Error(`HTTP ${statusCode} for ${url}`));
          return;
        }
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => resolve(Buffer.concat(chunks)));
      }
    );
    request.on("timeout", () => request.destroy(new Error(`Timeout fetching ${url}`)));
    request.on("error", reject);
  });
}

async function fetchGzipJson(url) {
  const buffer = await fetchBuffer(url);
  const isGzip = buffer.length > 1 && buffer[0] === 0x1f && buffer[1] === 0x8b;
  const text = isGzip ? zlib.gunzipSync(buffer).toString("utf8") : buffer.toString("utf8");
  return JSON.parse(text);
}

function chunk(list, size) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size));
  }
  return chunks;
}

function writeUrlSitemap(file, routes) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...routes.map((route) => `  <url> <loc>${escapeXml(`${ORIGIN}${route}`)}</loc> </url>`),
    "</urlset>",
  ];
  fs.writeFileSync(file, `${lines.join("\n")}\n`, "utf8");
}

function writeSitemapIndex(file, children) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...children.map(
      (name) => `  <sitemap> <loc>${escapeXml(`${ORIGIN}/${name}`)}</loc> </sitemap>`
    ),
    "</sitemapindex>",
  ];
  fs.writeFileSync(file, `${lines.join("\n")}\n`, "utf8");
}

function removeStaleSitemaps(keep) {
  for (const name of fs.readdirSync(PUBLIC_DIR)) {
    if (!CHILD_SITEMAP_PATTERN.test(name)) continue;
    if (keep.has(name)) continue;
    fs.rmSync(path.join(PUBLIC_DIR, name), { force: true });
  }
}

async function build() {
  const children = [];
  const seen = new Set();

  const staticName = "sitemap-static.xml";
  writeUrlSitemap(path.join(PUBLIC_DIR, staticName), STATIC_ROUTES);
  STATIC_ROUTES.forEach((route) => seen.add(route));
  children.push(staticName);

  for (const catalog of CATALOGS) {
    let cards;
    try {
      cards = await fetchGzipJson(catalog.dataUrl);
    } catch (error) {
      console.warn(`sitemap: skipped ${catalog.key} (${error.message})`);
      continue;
    }
    if (!Array.isArray(cards)) {
      console.warn(`sitemap: skipped ${catalog.key} (unexpected payload)`);
      continue;
    }

    const routes = [];
    for (const card of cards) {
      const route = catalog.routeFor(card);
      if (!route || seen.has(route)) continue;
      seen.add(route);
      routes.push(route);
    }

    const parts = chunk(routes, MAX_URLS_PER_SITEMAP);
    parts.forEach((part, index) => {
      const name = parts.length > 1
        ? `sitemap-${catalog.key}-${index + 1}.xml`
        : `sitemap-${catalog.key}.xml`;
      writeUrlSitemap(path.join(PUBLIC_DIR, name), part);
      children.push(name);
    });
    console.log(`sitemap: ${catalog.key} -> ${routes.length} URLs in ${parts.length} file(s)`);
  }

  writeSitemapIndex(SITEMAP_INDEX_FILE, children);
  removeStaleSitemaps(new Set(children));

  console.log(`sitemap: index with ${children.length} sitemap(s), ${seen.size} URLs total`);
  return { children, urlCount: seen.size };
}

if (require.main === module) {
  build().catch((error) => {
    console.error(`sitemap: failed (${error.message})`);
    process.exitCode = 1;
  });
}

module.exports = {
  ORIGIN,
  CATALOG_ORIGIN,
  STATIC_ROUTES,
  MAX_URLS_PER_SITEMAP,
  CATALOGS,
  fetchGzipJson,
  chunk,
  build,
};
