// public/index.html ships default description/OG tags so non-JS scrapers have a
// fallback before React renders. react-helmet adds route-specific tags with
// data-react-helmet="true" but never removes the static ones, which left two
// <meta name="description"> / og:* tags per page. Once Helmet has provided its
// own version of a tag, drop the static duplicate.
const DEDUPED_META = [
  'meta[name="description"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
  'meta[property="og:image"]',
  'meta[property="og:type"]',
];

export function dedupeStaticMeta(doc = document) {
  const head = doc?.head;
  if (!head) return 0;
  let removed = 0;
  for (const selector of DEDUPED_META) {
    if (!head.querySelector(`${selector}[data-react-helmet="true"]`)) continue;
    for (const element of head.querySelectorAll(`${selector}:not([data-react-helmet])`)) {
      element.remove();
      removed += 1;
    }
  }
  return removed;
}

// Watch the head so route-specific Helmet tags added after a lazy page load
// (e.g. a game bucket finishing its fetch) also drop the static fallbacks.
export function observeStaticMetaDuplicates(doc = document) {
  const head = doc?.head;
  if (!head || typeof MutationObserver === "undefined") return () => {};
  dedupeStaticMeta(doc);
  const observer = new MutationObserver(() => {
    dedupeStaticMeta(doc);
  });
  observer.observe(head, { childList: true });
  return () => observer.disconnect();
}
