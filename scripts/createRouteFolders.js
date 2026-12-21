#!/usr/bin/env node
/**
 * GitHub Pages has no SPA rewrite rules. The 404.html redirect works in a
 * browser, but non-JS crawlers (AdSense review, Googlebot, link previews) see
 * the HTTP 404 first, so they refuse the page.
 *
 * After `npm run build`, copy build/index.html into one folder per static route
 * so GitHub Pages answers HTTP 200 for those URLs. The existing 404.html
 * fallback stays for dynamic routes (/games/:slug, /steam/games/:appid).
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const buildDir = path.join(ROOT, "build");
const indexFile = path.join(buildDir, "index.html");

// Mirrors the static routes in src/App.js, src/routes/catalogRoutes.js and
// src/sitemap-routes.js.
const ROUTES = [
  "allgames",
  "switch",
  "switch-2",
  "playstation",
  "steam",
  "giftcards",
  "faq",
  "pasabuy",
  "flip",
];

function build() {
  if (!fs.existsSync(indexFile)) {
    throw new Error("build/index.html not found; run npm run build first");
  }

  const html = fs.readFileSync(indexFile, "utf8");

  for (const route of ROUTES) {
    const routeDir = path.join(buildDir, route);
    fs.mkdirSync(routeDir, { recursive: true });
    fs.writeFileSync(path.join(routeDir, "index.html"), html);
  }

  const fallback = path.join(ROOT, "404.html");
  if (fs.existsSync(fallback)) {
    fs.copyFileSync(fallback, path.join(buildDir, "404.html"));
  }

  console.log(`route-folders: wrote ${ROUTES.length} route shells and 404.html fallback`);
}

if (require.main === module) build();

module.exports = { ROUTES, build };
