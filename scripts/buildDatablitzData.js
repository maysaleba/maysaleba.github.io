#!/usr/bin/env node
/**
 * Split src/datablitz_prices.json into gzipped per-slug buckets under
 * public/datablitz-data so the details page can look up one physical price row
 * without bundling the whole 1.7 MB retail price list into its JS chunk.
 *
 * Normalization and hashing must match src/features/gameDetails/datablitz.js.
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const BUCKET_COUNT = 512;
const source = path.join(__dirname, "..", "src", "datablitz_prices.json");
const outputDir = path.join(__dirname, "..", "public", "datablitz-data");

function normalizeDatablitzSlug(slug = "") {
  return String(slug)
    .toLowerCase()
    .replace(/-ps4-ps5(?=-|$)/g, "-ps4")
    .replace(/-?nintendo-switch-2-edition/g, "")
    .replace(/-?standard-edition/g, "")
    .replace(/-?anniversary-edition/g, "")
    .replace(/-?for-nintendo-switch/g, "")
    .replace(/-?plus/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

// FNV-1a, 32-bit (same hash used by the Switch detail buckets).
function bucketForSlug(slug, bucketCount = BUCKET_COUNT) {
  let hash = 0x811c9dc5;
  const text = String(slug || "");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % bucketCount;
}

function build() {
  const prices = JSON.parse(fs.readFileSync(source, "utf8"));
  if (!Array.isArray(prices)) {
    throw new Error("datablitz_prices.json must contain an array");
  }
  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });
  const buckets = Array.from({ length: BUCKET_COUNT }, () => []);
  for (const item of prices) {
    // Precompute the normalized key so the browser only compares strings.
    buckets[bucketForSlug(normalizeDatablitzSlug(item.slug))].push({
      ...item,
      key: normalizeDatablitzSlug(item.slug),
    });
  }
  let total = 0;
  buckets.forEach((items, index) => {
    const file = path.join(outputDir, `${index}.json.gz`);
    fs.writeFileSync(file, zlib.gzipSync(Buffer.from(JSON.stringify(items), "utf8"), { level: 6 }));
    total += fs.statSync(file).size;
  });
  console.log(
    `datablitz-data: ${prices.length} entries in ${BUCKET_COUNT} buckets (${Math.round(total / 1024)} KB)`
  );
}

if (require.main === module) build();

module.exports = { BUCKET_COUNT, normalizeDatablitzSlug, bucketForSlug, build };
