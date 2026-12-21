#!/usr/bin/env node
/**
 * Normalizes public/sitemap.xml to clean path URLs on https://maysaleba.com.
 *
 * Older sitemap entries used the spa-github-pages query form
 * (https://www.maysaleba.com?/switch), which resolves to the homepage on the
 * www redirect and never exposes the real route to crawlers. This rewrite keeps
 * the existing game URLs, deduplicates entries, and makes sure every static
 * route is present.
 */
const fs = require("fs");
const path = require("path");

const ORIGIN = "https://maysaleba.com";
const SITEMAP_FILE = path.join(__dirname, "..", "public", "sitemap.xml");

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

function normalizeLoc(loc) {
  let value = String(loc || "").trim();

  // Strip the host so query-style and path-style entries normalize the same way.
  value = value.replace(/^https?:\/\/(?:www\.)?maysaleba\.com/i, "");
  // "?/switch" -> "/switch"
  if (value.startsWith("?/")) value = value.slice(1);
  if (!value.startsWith("/")) value = `/${value}`;
  value = value.replace(/\/+$/, "");

  return value || "/";
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function build() {
  const xml = fs.readFileSync(SITEMAP_FILE, "utf8");
  const paths = [];
  const seen = new Set();

  const add = (route) => {
    if (!seen.has(route)) {
      seen.add(route);
      paths.push(route);
    }
  };

  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const value = match[1].replace(/&amp;/g, "&").trim();
    if (value) add(normalizeLoc(value));
  }

  for (const route of STATIC_ROUTES) add(route);

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map((route) => {
      const url = `${ORIGIN}${route === "/" ? "/" : route}`;
      return `  <url> <loc>${escapeXml(url)}</loc> </url>`;
    }),
    "</urlset>",
  ];

  fs.writeFileSync(SITEMAP_FILE, `${lines.join("\n")}\n`, "utf8");
  console.log(`sitemap: wrote ${paths.length} clean URLs to public/sitemap.xml`);
}

if (require.main === module) build();

module.exports = { ORIGIN, STATIC_ROUTES, normalizeLoc, build };
