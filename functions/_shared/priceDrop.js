// Shared helpers for the daily price-drop run: catalog parsing, sale-state
// diffing, alert email rendering and the one-time action tokens used by the
// email's "Manage my watchlist" / unsubscribe links.
//
// Schema: migrations/0001_price_alerts.sql + migrations/0002_alert_actions.sql.

import {
  escapeHtml,
  generateToken,
  platformLabel,
  platformPath,
  sanitizeImage,
  sha256Hex,
} from "./alerts.js";
import {
  getLowestPhpPrice,
  getRankedRegionCodes,
  parseTurkeyPrice,
} from "../../src/utils/regionalPrices.js";
import { cheapestSwitchRegion } from "../../src/utils/switchPrices.js";

export const ALERT_UTM_SOURCE = "price-alert";
export const ACTION_PATH = "/api/alerts/action";
export const ACTION_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const ACTION_PURPOSES = ["manage", "unsubscribe_watch", "unsubscribe_all"];

// catalog.json.gz holds the current on-sale cards for each platform. The
// console status file carries per-country all-time-low badges.
export const CATALOG_SOURCES = {
  switch: {
    catalog: "switch-catalog/switch-data/catalog.json.gz",
    status: "switch-catalog/switch-data/status.json.gz",
  },
  playstation: {
    catalog: "playstation-catalog/playstation-data/catalog.json.gz",
    status: "playstation-catalog/playstation-data/status.json.gz",
  },
  steam: {
    catalog: "steam-catalog/steam-data/catalog.json.gz",
    status: null,
  },
};

const ZERO_DATE = "0000-00-00";
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

function normalizedKey(value) {
  return String(value ?? "").trim().toLowerCase();
}

// Console cards use "0000-00-00" for SaleStarted when the game is not on sale.
export function consoleOnSaleEntry(card) {
  if (!card || typeof card !== "object") return null;
  const key = normalizedKey(card.Slug ?? card.slug);
  if (!key) return null;
  const started = String(card.SaleStarted ?? card.saleStarted ?? "").trim();
  if (!started || started === ZERO_DATE) return null;
  return { key, saleStarted: started.slice(0, 10) };
}

// Archived Steam cards keep their appid but have no final_price_php; only rows
// with a current PH sale price are on sale.
export function steamOnSaleEntry(card) {
  if (!card || typeof card !== "object") return null;
  const key = String(card.appid ?? "").trim();
  if (!/^[0-9]{1,10}$/.test(key)) return null;
  if (card.final_price_php == null || card.final_price_php === "") return null;
  const started = String(card.sale_started ?? "").trim();
  return { key, saleStarted: Number.isFinite(Date.parse(started)) ? started : "" };
}

// Returns the deduped on-sale entries plus a lookup from game key to the
// catalog row (needed for price/email data once a game has watchers).
export function extractOnSaleItems(platform, catalog) {
  const rows = Array.isArray(catalog) ? catalog : [];
  const extract = platform === "steam" ? steamOnSaleEntry : consoleOnSaleEntry;
  const items = [];
  const byKey = new Map();
  for (const card of rows) {
    const entry = extract(card);
    if (!entry || byKey.has(entry.key)) continue;
    items.push(entry);
    byKey.set(entry.key, card);
  }
  return { items, byKey };
}

export function saleStartedKey(value) {
  return String(value ?? "").trim();
}

// Diffs the previous on-sale set (game_state rows with on_sale = 1) against
// the catalog's current on-sale set. A game whose SaleStarted changed between
// runs is a new sale (its old sale ended and a new one started between runs).
export function diffOnSaleState(previousRows, currentItems) {
  const previous = new Map();
  for (const row of Array.isArray(previousRows) ? previousRows : []) {
    const key = normalizedKey(row?.game_key ?? row?.gameKey ?? row?.key);
    if (key) previous.set(key, saleStartedKey(row?.sale_started ?? row?.saleStarted));
  }
  const current = new Set();
  const started = [];
  for (const item of currentItems || []) {
    const key = normalizedKey(item?.key);
    if (!key || current.has(key)) continue;
    current.add(key);
    const saleStarted = saleStartedKey(item.saleStarted);
    if (!previous.has(key) || previous.get(key) !== saleStarted) {
      started.push({ key, saleStarted });
    }
  }
  const ended = [];
  for (const key of previous.keys()) {
    if (!current.has(key)) ended.push(key);
  }
  return { started, ended };
}

// The card copy promises the next sale ("once this sale is over"), and the
// daily run can be up to a day behind a sale that started, so skip watches
// created after (or on the same day as, for date-only console sales) the sale.
export function shouldAlertWatch({ platform, saleStarted, watchCreatedAt }) {
  const started = String(saleStarted ?? "").trim();
  const createdMs = Date.parse(String(watchCreatedAt ?? ""));
  if (!started || !Number.isFinite(createdMs)) return true;
  if (platform === "steam") {
    const startedMs = Date.parse(started);
    return Number.isFinite(startedMs) ? startedMs > createdMs : true;
  }
  const startDate = started.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return true;
  const createdDate = new Date(createdMs + MANILA_OFFSET_MS).toISOString().slice(0, 10);
  return startDate > createdDate;
}

export function actionUrl(origin, token) {
  const base = String(origin || "").replace(/\/+$/, "");
  return `${base}${ACTION_PATH}?t=${encodeURIComponent(token)}`;
}

export async function issueActionToken(
  db,
  { subscriberId, purpose, platform = null, gameKey = null, now = new Date(), ttlMs = ACTION_TOKEN_TTL_MS }
) {
  if (!ACTION_PURPOSES.includes(purpose)) throw new Error(`unknown action purpose: ${purpose}`);
  const token = generateToken();
  const tokenHash = await sha256Hex(token);
  const nowIso = now.toISOString();
  const expiresIso = new Date(now.getTime() + ttlMs).toISOString();
  await db
    .prepare(
      `INSERT INTO action_tokens
         (subscriber_id, token_hash, purpose, platform, game_key, expires_at, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    )
    .bind(subscriberId, tokenHash, purpose, platform, gameKey, expiresIso, nowIso)
    .run();
  return token;
}

function priceNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
  const amount = Number(String(value).replace(/[^0-9.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

// Matches the site's phpCeil: whole pesos, rounded up.
function pesoCeil(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.ceil(amount) : null;
}

function psRegularLowest(card, rates) {
  const php = Number(rates?.PHP);
  if (!Number.isFinite(php) || php <= 0) return null;
  const rows = [
    [card.idPrice, "IDR"],
    [card.inPrice, "INR"],
    [card.sgPrice, "SGD"],
    [parseTurkeyPrice(card.trPrice), "TRY"],
    [card.usPrice, "USD"],
    [card.hkPrice, "HKD"],
  ];
  let best = null;
  for (const [amount, currency] of rows) {
    const value = Number(amount);
    const rate = Number(rates?.[currency]);
    if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(rate) || rate <= 0) continue;
    const converted = value * (php / rate);
    if (best == null || converted < best) best = converted;
  }
  return best;
}

export function consoleLowStatus(card, statuses, rates) {
  if (!card || !statuses || typeof statuses !== "object" || !rates?.PHP) return null;
  if (Object.values(statuses).includes("new_low")) return "new_low";
  const cheapest = getRankedRegionCodes(card, rates)[0] || null;
  const status = cheapest ? statuses[cheapest] : null;
  return status === "new_low" || status === "matches_low" ? status : null;
}

// Price/badge data for the alert email, mirroring the site's cheapest-PHP
// figure (lowest regional price converted to PHP, rounded up).
export function buildPriceEmailData(platform, card, rates, statuses = null) {
  if (!card || typeof card !== "object") {
    return {
      pricePhp: null,
      regularPhp: null,
      discountPercent: null,
      lowStatus: null,
      title: "",
      image: null,
    };
  }

  if (platform === "steam") {
    const rawPrice = priceNumber(card.final_price_php);
    const rawRegular = priceNumber(card.original_price);
    let discountPercent = Math.round(Number(card.discount) || 0);
    if (!discountPercent && rawPrice && rawRegular && rawRegular > rawPrice) {
      discountPercent = Math.round((1 - rawPrice / rawRegular) * 100);
    }
    const lowStatus =
      card.low_status === "new_low" || card.low_status === "matches_low" ? card.low_status : null;
    return {
      pricePhp: pesoCeil(rawPrice),
      regularPhp: rawPrice && rawRegular && rawRegular > rawPrice ? pesoCeil(rawRegular) : null,
      discountPercent: discountPercent > 0 ? discountPercent : null,
      lowStatus,
      title: String(card.title || "").trim(),
      image: sanitizeImage(card.image_url),
    };
  }

  const title = String(card.Title || "").trim();
  const image = sanitizeImage(card.Image);
  const lowStatus = consoleLowStatus(card, statuses, rates);
  if (!rates?.PHP) {
    return { pricePhp: null, regularPhp: null, discountPercent: null, lowStatus, title, image };
  }

  const lowest = getLowestPhpPrice(card, rates);
  const rawPrice = Number.isFinite(lowest) && lowest > 0 ? lowest : null;
  const pricePhp = pesoCeil(rawPrice);

  let rawRegular = null;
  if (platform === "playstation") {
    rawRegular = psRegularLowest(card, rates);
  } else {
    const cheapest = cheapestSwitchRegion(card, rates);
    if (cheapest?.onSale && cheapest.regularPhp != null) rawRegular = cheapest.regularPhp;
  }

  const directDiscount = Math.round(
    Number(String(card.PercentOff || "").replace(/[^0-9.]/g, "")) || 0
  );
  let discountPercent = directDiscount;
  if (!discountPercent && rawPrice && rawRegular && rawRegular > rawPrice) {
    discountPercent = Math.round((1 - rawPrice / rawRegular) * 100);
  }
  // Cards without a per-region regular price can still show "was ₱X" derived
  // from the discount percentage.
  if ((rawRegular == null || rawRegular <= rawPrice) && rawPrice && discountPercent > 0 && discountPercent < 100) {
    rawRegular = rawPrice / (1 - discountPercent / 100);
  }
  if (rawRegular != null && rawPrice && rawRegular <= rawPrice) rawRegular = null;

  return {
    pricePhp,
    regularPhp: rawRegular != null ? pesoCeil(rawRegular) : null,
    discountPercent: discountPercent > 0 ? discountPercent : null,
    lowStatus,
    title,
    image,
  };
}

function shortPlatformLabel(platform, gameKey) {
  if (platform === "switch") {
    return /-switch-2$/i.test(String(gameKey || "")) ? "Switch 2" : "Switch";
  }
  if (platform === "playstation") return "PlayStation";
  return "Steam";
}

export function gameTrackingUrl(origin, platform, gameKey) {
  const base = String(origin || "").replace(/\/+$/, "");
  const path = platformPath(platform, gameKey);
  const params = new URLSearchParams({
    utm_source: ALERT_UTM_SOURCE,
    utm_medium: "email",
    utm_campaign: "price_alert",
  });
  return `${base}${path}?${params.toString()}`;
}

export function buildAlertEmail({
  origin,
  platform,
  gameKey,
  title,
  image,
  pricePhp = null,
  regularPhp = null,
  discountPercent = null,
  lowStatus = null,
  manageUrl,
  unsubscribeGameUrl,
  unsubscribeAllUrl,
}) {
  const safeTitle = String(title || "").trim() || String(gameKey || "");
  const label = platformLabel(platform);
  const shortLabel = shortPlatformLabel(platform, gameKey);
  const localStatus = lowStatus === "new_low" || lowStatus === "matches_low" ? lowStatus : null;

  const tag =
    localStatus === "new_low"
      ? "new all-time low"
      : localStatus === "matches_low"
        ? "matches its all-time low"
        : "on sale";
  const headline =
    localStatus === "new_low"
      ? `${safeTitle} just hit a new low`
      : localStatus === "matches_low"
        ? `${safeTitle} just matched its all-time low`
        : `${safeTitle} is on sale`;
  const plainSubject =
    localStatus === "new_low"
      ? `${safeTitle} just hit a new all-time low on ${shortLabel}`
      : localStatus === "matches_low"
        ? `${safeTitle} is now at its all-time low on ${shortLabel}`
        : `${safeTitle} is on sale on ${shortLabel}`;

  const subject = (
    pricePhp ? `${safeTitle} is \u20b1${pricePhp} \u2014 ${tag} on ${shortLabel}` : plainSubject
  ).replace(/\s+/g, " ");

  const viewUrl = gameTrackingUrl(origin, platform, gameKey);
  const metaParts = [label];
  if (regularPhp && pricePhp && regularPhp > pricePhp) metaParts.push(`was \u20b1${regularPhp}`);
  if (discountPercent) metaParts.push(`\u2212${discountPercent}%`);
  const metaLine = metaParts.join(" \u00b7 ");

  const safeImage = sanitizeImage(image);
  const escTitle = escapeHtml(safeTitle);
  const escMeta = escapeHtml(metaLine);
  const escViewUrl = escapeHtml(viewUrl);
  const escManage = escapeHtml(manageUrl || "");
  const escUnsubGame = escapeHtml(unsubscribeGameUrl || "");
  const escUnsubAll = escapeHtml(unsubscribeAllUrl || "");
  const escSubject = escapeHtml(subject);
  const escHeadline = escapeHtml(headline);
  const escLabel = escapeHtml(label);

  const priceCell =
    pricePhp != null
      ? `<td align="right" style="padding:10px 12px 10px 0;vertical-align:middle;white-space:nowrap;">
                  <span style="font-size:18px;font-weight:800;color:#5a33ff;">&#8369;${escapeHtml(String(pricePhp))}</span>
                </td>`
      : "";
  const imageCell = safeImage
    ? `<td width="68" style="padding:10px 0 10px 12px;vertical-align:middle;">
                  <img src="${escapeHtml(safeImage)}" alt="${escTitle}" width="56" height="56" style="display:block;width:56px;height:56px;border-radius:8px;object-fit:cover;border:0;" />
                </td>`
    : "";
  const priceBox = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d3d3e8;border-radius:10px;background:#f7f4fd;margin:0 0 16px;">
                  <tr>
                    ${imageCell}
                    <td style="padding:10px 12px;vertical-align:middle;">
                      <div style="font-weight:700;font-size:15px;">${escTitle}</div>
                      <div style="font-size:13px;color:#5f5f6f;">${escMeta}</div>
                    </td>
                    ${priceCell}
                  </tr>
                </table>`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escSubject}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f4f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f8;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:18px 24px 14px;border-bottom:1px solid #e4e4ee;font-size:13px;line-height:1.5;color:#5f5f6f;">
                <div style="font-weight:700;font-size:14px;color:#171717;margin-bottom:2px;">May Sale Ba? &lt;alerts@maysaleba.com&gt;</div>
                <div style="font-weight:600;color:#171717;">${escSubject}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 24px;font-size:15px;line-height:1.5;">
                <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;">${escHeadline}</h1>
                ${priceBox}
                <p style="margin:0 0 18px;">
                  <a href="${escViewUrl}" style="display:inline-block;background:#5a33ff;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;border-radius:6px;padding:11px 20px;">View ${escTitle} &rarr;</a>
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#5f5f6f;">
                  You&apos;re getting this because you&apos;re watching ${escTitle} on ${escLabel}. We&apos;ll keep watching until you stop it.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 24px 18px;border-top:1px solid #e4e4ee;font-size:11px;line-height:1.6;color:#8a8aa3;">
                May Sale Ba? &middot; Philippine game deals for Switch, PlayStation &amp; Steam<br />
                <a href="${escManage}" style="color:#6a6a88;">Manage my watchlist</a> &middot;
                <a href="${escUnsubGame}" style="color:#6a6a88;">Unsubscribe from this game</a> &middot;
                <a href="${escUnsubAll}" style="color:#6a6a88;">Unsubscribe from all alerts</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const priceLines = [];
  if (regularPhp && pricePhp && regularPhp > pricePhp) priceLines.push(`Was \u20b1${regularPhp}${discountPercent ? ` (\u2212${discountPercent}%)` : ""}`);
  else if (discountPercent) priceLines.push(`\u2212${discountPercent}%`);
  if (pricePhp != null) priceLines.push(`Now \u20b1${pricePhp}`);

  const textLines = [
    subject,
    "",
    `${safeTitle} \u00b7 ${metaLine}`,
    ...priceLines,
    "",
    `View ${safeTitle}: ${viewUrl}`,
    "",
    `You're getting this because you're watching ${safeTitle} on ${label}. We'll keep watching until you stop it.`,
    "",
    `Manage my watchlist: ${manageUrl || ""}`,
    `Unsubscribe from this game: ${unsubscribeGameUrl || ""}`,
    `Unsubscribe from all alerts: ${unsubscribeAllUrl || ""}`,
  ];
  const text = textLines.join("\n");

  return { subject, html, text };
}
