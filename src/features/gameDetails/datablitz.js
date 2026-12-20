import { useEffect, useState } from "react";

const bucketCount = 512;
const empty = [];
const dataRoot = `${process.env.PUBLIC_URL || ""}/datablitz-data`;

export function normalizeDatablitzSlug(slug = "") {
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

// Must match scripts/buildDatablitzData.js bucketForSlug (FNV-1a, 32-bit).
export function datablitzBucketForSlug(slug, count = bucketCount) {
  let hash = 0x811c9dc5;
  const text = String(slug || "");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
}

export function datablitzBucketPath(slug) {
  return `${dataRoot}/${datablitzBucketForSlug(normalizeDatablitzSlug(slug))}.json.gz`;
}

export function getDatablitzAvailabilityTone(availability = "") {
  const value = String(availability).toLowerCase();
  if (value.includes("out") && value.includes("stock")) return "is-out";
  if (value.includes("in") && value.includes("stock")) return "is-in";
  if (value.includes("pre") && value.includes("order")) return "is-pre";
  if (value.includes("low") && value.includes("stock")) return "is-low";
  return "is-unknown";
}

const fileCache = new Map();
const pendingReads = new Map();

async function readDatablitzFile(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Datablitz data unavailable");
  // Some hosts automatically decode .gz files via Content-Encoding.
  const bytes = new Uint8Array(await response.arrayBuffer());
  const body =
    bytes[0] === 31 && bytes[1] === 139
      ? new Blob([bytes]).stream().pipeThrough(new window.DecompressionStream("gzip"))
      : bytes;
  const rows = await new Response(body).json();
  if (!Array.isArray(rows)) throw new Error("Invalid Datablitz data");
  return rows;
}

function loadDatablitzFile(path) {
  if (fileCache.has(path)) return Promise.resolve(fileCache.get(path));
  if (pendingReads.has(path)) return pendingReads.get(path);
  const promise = readDatablitzFile(path)
    .then((rows) => {
      fileCache.set(path, rows);
      pendingReads.delete(path);
      return rows;
    })
    .catch((error) => {
      pendingReads.delete(path);
      throw error;
    });
  pendingReads.set(path, promise);
  return promise;
}

export function prefetchDatablitzEntry(slug) {
  if (!slug) return Promise.resolve(empty);
  return loadDatablitzFile(datablitzBucketPath(slug)).catch(() => empty);
}

// Physical retail price rows come from per-slug buckets generated into
// public/datablitz-data at build time instead of being bundled with the page.
export function useDatablitzEntry(slug) {
  const target = slug ? normalizeDatablitzSlug(slug) : "";
  const path = slug ? datablitzBucketPath(slug) : null;
  const cached = path ? fileCache.get(path) : undefined;
  const [state, setState] = useState({});
  const current = state.path === path;
  const settled =
    cached !== undefined || (current && (state.rows !== undefined || Boolean(state.error)));
  const rows =
    cached !== undefined ? cached : current && state.rows !== undefined ? state.rows : empty;
  useEffect(() => {
    if (!path || settled) return;
    let cancelled = false;
    loadDatablitzFile(path)
      .then((data) => {
        if (!cancelled) setState({ path, rows: data });
      })
      .catch(() => {
        if (!cancelled) setState({ path, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [path, settled]);
  const entry = target
    ? rows.find((item) => (item.key || normalizeDatablitzSlug(item.slug)) === target) || null
    : null;
  return { entry, loading: Boolean(path && !settled) };
}
