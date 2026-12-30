// Meta (Facebook) Pixel + Conversions API forwarding.
//
// Browser events and the server copy share one event_id so Meta deduplicates a
// pair into a single conversion. The server copy (functions/api/fb-capi.js)
// exists because ad-blockers and iOS tracking limits swallow a large share of
// the browser hits.

// The dataset id is public (it is in the page source for anyone to see), so it
// lives here as the production default: the pixel works without any repo
// configuration. REACT_APP_FB_PIXEL_ID still overrides it. Local dev (`npm
// start`, NODE_ENV development) stays silent so dev clicks never land in the
// real dataset.
const DEFAULT_PIXEL_ID = "1481865003572647";
const PIXEL_ID = String(
  process.env.REACT_APP_FB_PIXEL_ID ||
    (process.env.NODE_ENV === "production" ? DEFAULT_PIXEL_ID : "")
).trim();
const CAPI_URL = "/api/fb-capi";

// Events fbq reports via `trackCustom` instead of the standard `track`.
const CUSTOM_EVENTS = new Set(["OutboundClick"]);

// Outbound links worth counting. Only purchase destinations are tracked —
// MetaCritic, HowLongToBeat and YouTube links are not conversions.
const OUTBOUND_STORES = [
  { pattern: /(^|\.)eneba\.com$/i, store: "eneba", affiliate: true },
  { pattern: /(^|\.)nintendo\.com$/i, store: "nintendo" },
  { pattern: /(^|\.)playstation\.com$/i, store: "playstation" },
  { pattern: /(^|\.)steampowered\.com$/i, store: "steam" },
  { pattern: /(^|\.)datablitz\.com\.ph$/i, store: "datablitz" },
  { pattern: /(^|\.)shopee\.ph$/i, store: "shopee", affiliate: true },
  { pattern: /(^|\.)lazada\.com\.ph$/i, store: "lazada", affiliate: true },
  { pattern: /(^|\.)seagm\.com$/i, store: "seagm", affiliate: true },
];

let pixelRequested = false;
let outboundInstalled = false;
let eventSequence = 0;

export function isMetaPixelEnabled() {
  return Boolean(PIXEL_ID);
}

function readCookie(name) {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function newEventId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  eventSequence += 1;
  return `msb-${Date.now()}-${eventSequence}-${Math.random().toString(36).slice(2, 10)}`;
}

export function initMetaPixel() {
  if (!PIXEL_ID || typeof window === "undefined") return;
  if (!window.fbq) {
    const queue = [];
    const stub = (...args) => {
      if (stub.callMethod) stub.callMethod(...args);
      else queue.push(args);
    };
    stub.push = stub;
    stub.loaded = true;
    stub.version = "2.0";
    stub.queue = queue;
    window.fbq = stub;
    window._fbq = window._fbq || stub;
  }
  if (pixelRequested) return;
  pixelRequested = true;
  if (!document.querySelector('script[data-meta-pixel="1"]')) {
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    script.setAttribute("data-meta-pixel", "1");
    document.head.appendChild(script);
  }
  window.fbq("init", PIXEL_ID);
}

// Server-side copy of the same event (same event_id, so Meta merges them).
function sendToConversionsApi({ name, eventId, data }) {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  const body = JSON.stringify({
    event_name: name,
    event_id: eventId,
    event_source_url: window.location.href,
    user_data: {
      fbp: readCookie("_fbp"),
      fbc: readCookie("_fbc"),
    },
    custom_data: data,
  });
  // sendBeacon survives the navigation an outbound click kicks off; the pixel
  // hit is sent in the same tick.
  try {
    if (typeof navigator.sendBeacon === "function") {
      if (navigator.sendBeacon(CAPI_URL, new Blob([body], { type: "application/json" }))) return;
    }
  } catch (error) {
    // fall through to fetch
  }
  try {
    fetch(CAPI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch (error) {
    // Analytics must never break the page.
  }
}

export function trackEvent(name, data = {}, { serverSide = false } = {}) {
  if (!PIXEL_ID || typeof window === "undefined") return;
  initMetaPixel();
  const eventId = newEventId();
  if (typeof window.fbq === "function") {
    const payload = { ...data };
    if (CUSTOM_EVENTS.has(name)) window.fbq("trackCustom", name, payload, { eventID: eventId });
    else window.fbq("track", name, payload, { eventID: eventId });
  }
  if (serverSide) sendToConversionsApi({ name, eventId, data });
}

export function trackPageView() {
  trackEvent("PageView");
}

export function trackViewContent({ contentId, contentName, value, currency = "PHP", platform } = {}) {
  if (!contentId) return;
  const data = {
    content_ids: [String(contentId)],
    content_type: "product",
  };
  if (contentName) data.content_name = String(contentName);
  if (platform) data.platform = String(platform);
  if (Number.isFinite(Number(value)) && Number(value) > 0) {
    // Ceil like the price table does, so the reported value matches what the
    // visitor saw on the page.
    data.value = Math.ceil(Number(value));
    data.currency = currency;
  }
  trackEvent("ViewContent", data, { serverSide: true });
}

export function storeForHost(hostname) {
  const host = String(hostname || "");
  return OUTBOUND_STORES.find((entry) => entry.pattern.test(host)) || null;
}

export function currentGameContent() {
  if (typeof window === "undefined") return {};
  const path = window.location.pathname.replace(/\/$/, "");
  const steamMatch = path.match(/^\/steam\/games\/(\d+)$/i);
  if (steamMatch) return { contentId: `steam-${steamMatch[1]}`, platform: "Steam" };
  const gameMatch = path.match(/^\/games\/([^/]+)$/i);
  if (gameMatch) return { contentId: decodeURIComponent(gameMatch[1]) };
  return {};
}

function gameTitle() {
  if (typeof document === "undefined") return undefined;
  const title = String(document.title || "").replace(/\s+-\s+May Sale Ba\?.*$/i, "").trim();
  return title && !/^May Sale Ba\?/i.test(title) ? title : undefined;
}

export function trackOutboundClick({ href, store, affiliate, contentId, contentName, platform } = {}) {
  const data = { store: String(store || "other") };
  if (contentId) data.content_ids = [String(contentId)];
  if (contentName) data.content_name = String(contentName);
  if (platform) data.platform = String(platform);
  if (href) data.destination = String(href).slice(0, 300);
  trackEvent("OutboundClick", data, { serverSide: true });
  // Affiliate clicks (Eneba gift cards, Shopee, Lazada, SEAGM) are the ones
  // that pay, so they also count as a Lead for optimisation later.
  if (affiliate) {
    trackEvent(
      "Lead",
      { content_name: contentName ? String(contentName) : data.store, store: data.store },
      { serverSide: true }
    );
  }
}

function handleOutboundClick(event) {
  if (event.defaultPrevented) return;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = event.target;
  const anchor = target && target.closest ? target.closest("a[href]") : null;
  if (!anchor) return;
  const href = anchor.getAttribute("href") || "";
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("javascript:")) return;
  let url;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch (error) {
    return;
  }
  if (url.origin === window.location.origin) return;
  const store = storeForHost(url.hostname);
  if (!store) return;
  const content = currentGameContent();
  trackOutboundClick({
    href: url.toString(),
    store: store.store,
    affiliate: Boolean(store.affiliate),
    contentId: content.contentId,
    contentName: gameTitle(),
    platform: content.platform,
  });
}

// Capture-phase listener so a click that also navigates away (target=_blank is
// unaffected, same-tab outbound links would otherwise drop the hit) is still
// reported before React's handlers run.
export function installOutboundTracking() {
  if (outboundInstalled || typeof document === "undefined") return;
  outboundInstalled = true;
  document.addEventListener("click", handleOutboundClick, true);
}
