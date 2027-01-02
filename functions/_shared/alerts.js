// Shared helpers for price-alert subscriptions.
//
// Schema: migrations/0001_price_alerts.sql (D1 binding ALERTS_DB).
// Flow: POST /api/alerts/subscribe stores a pending watch and emails a 24h
// confirmation link; GET /api/alerts/confirm activates it and issues the opaque
// watchlist token the device keeps in localStorage. Email is the only
// identifier: there are no accounts or passwords.

export const WATCH_LIMIT = 20;
export const CONFIRM_TTL_MS = 24 * 60 * 60 * 1000;
export const CONFIRM_PATH = "/api/alerts/confirm";
export const LOGIN_TTL_MS = 15 * 60 * 1000;
export const WATCHLIST_TOKEN_STORAGE_KEY = "msb_watch_token";
export const PENDING_WATCHES_STORAGE_KEY = "msb_price_alert_pending";
// One confirmation email per address per window; the pending watch already
// holds a link, and confirming any link activates every pending watch.
export const CONFIRM_EMAIL_THROTTLE_MS = 10 * 60 * 1000;
// Sign-in magic links: one per address per window.
export const LOGIN_EMAIL_THROTTLE_MS = 10 * 60 * 1000;

// The card tracks a single device-wide pending signup under this fixed key.
export function pendingAlertKey() {
  return "pending";
}

export const PLATFORMS = {
  switch: { label: "Nintendo Switch", path: (key) => `/games/${encodeURIComponent(key)}` },
  playstation: { label: "PlayStation", path: (key) => `/games/${encodeURIComponent(key)}` },
  steam: { label: "Steam", path: (key) => `/steam/games/${encodeURIComponent(key)}` },
};

export function platformLabel(platform) {
  return PLATFORMS[platform]?.label || "game";
}

export function platformPath(platform, gameKey) {
  return PLATFORMS[platform]?.path(gameKey) || "/";
}

export function gameUrl(origin, platform, gameKey) {
  const base = String(origin || "").replace(/\/+$/, "");
  return `${base}${platformPath(platform, gameKey)}`;
}

export function normalizeEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email || email.length > 254) return null;
  const at = email.indexOf("@");
  if (at < 1 || at !== email.lastIndexOf("@")) return null;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64 || !domain || domain.length > 253) return null;
  if (!/^[^\s@]+$/.test(local) || !/^[^\s@.]+(?:\.[^\s@.]+)+$/.test(domain)) return null;
  if (domain.split(".").some((label) => !label || label.length > 63)) return null;
  return email;
}

export function normalizePlatform(value) {
  const text = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (
    text === "switch" ||
    text === "switch 2" ||
    text === "nintendo switch" ||
    text === "nintendo switch 2"
  ) {
    return "switch";
  }
  if (
    text === "playstation" ||
    text === "ps4" ||
    text === "ps5" ||
    text === "playstation 4" ||
    text === "playstation 5"
  ) {
    return "playstation";
  }
  if (text === "steam") return "steam";
  return null;
}

export function normalizeGameKey(platform, value) {
  const key = String(value ?? "").trim();
  if (!key) return null;
  if (platform === "steam") return /^[0-9]{1,10}$/.test(key) ? key : null;
  if (key.length > 120) return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key)) return null;
  return key.toLowerCase();
}

export function titleFromKey(gameKey) {
  return String(gameKey || "")
    .split(/[-_.]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
    .slice(0, 200);
}

export function sanitizeTitle(value, fallback = "") {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return text || String(fallback || "").trim().slice(0, 200);
}

export function sanitizeImage(value) {
  const text = String(value ?? "").trim();
  if (!text || text.length > 500) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch (error) {
    return null;
  }
}

// Returns a normalized payload or `{ error }` with a stable error code.
export function validateSubscribePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { error: "invalid_body" };
  }
  const email = normalizeEmail(payload.email);
  if (!email) return { error: "invalid_email" };
  const platform = normalizePlatform(payload.platform);
  if (!platform) return { error: "invalid_platform" };
  const rawGame =
    payload.game ?? payload.gameKey ?? payload.game_key ?? payload.slug ?? payload.appid;
  const gameKey = normalizeGameKey(platform, rawGame);
  if (!gameKey) return { error: "invalid_game" };
  return {
    email,
    platform,
    gameKey,
    title: sanitizeTitle(payload.title, titleFromKey(gameKey)),
    image: sanitizeImage(payload.image),
  };
}

export function generateToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function isPlausibleToken(token) {
  return /^[A-Za-z0-9_-]{20,128}$/.test(String(token || ""));
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function maskEmail(email) {
  const [local, domain] = String(email || "").split("@");
  if (!domain) return "(invalid)";
  return `${local.slice(0, 1)}***@${domain}`;
}

export function buildConfirmationEmail({ origin, platform, gameKey, title, confirmUrl }) {
  const label = platformLabel(platform);
  const safeTitle = escapeHtml(title);
  const safeLabel = escapeHtml(label);
  const safeConfirmUrl = escapeHtml(confirmUrl);
  const safeGameUrl = escapeHtml(gameUrl(origin, platform, gameKey));

  const subject = `Confirm your alert: ${title} (${label})`;
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f4f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f8;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:18px 24px 14px;border-bottom:1px solid #e4e4ee;font-size:13px;line-height:1.5;color:#5f5f6f;">
                <div style="font-weight:700;font-size:14px;color:#171717;margin-bottom:2px;">May Sale Ba? &lt;alerts@maysaleba.com&gt;</div>
                <div style="font-weight:600;color:#171717;">${escapeHtml(subject)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 24px;font-size:15px;line-height:1.5;">
                <h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;">One tap to start watching</h1>
                <p style="margin:0 0 18px;">
                  You asked us to tell you when <strong>${safeTitle}</strong> on <strong>${safeLabel}</strong> goes on sale.
                  Confirm below and we'll email you the next time it's on sale.
                </p>
                <p style="margin:0 0 18px;">
                  <a href="${safeConfirmUrl}" style="display:inline-block;background:#5a33ff;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;border-radius:6px;padding:11px 20px;">Confirm this alert &rarr;</a>
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#5f5f6f;">
                  Didn't sign up? Just ignore this email &mdash; nothing will be sent and your address won't be used for alerts.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 24px 18px;border-top:1px solid #e4e4ee;font-size:11px;line-height:1.6;color:#8a8aa3;">
                May Sale Ba? &middot; Philippine game deals for Switch, PlayStation &amp; Steam<br />
                You're receiving this because you signed up at
                <a href="${safeGameUrl}" style="color:#6a6a88;">${escapeHtml(`${String(origin || "").replace(/^https?:\/\//, "").replace(/\/+$/, "")}${platformPath(platform, gameKey)}`)}</a>.
                <br />This link expires in 24 hours.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  return { subject, html };
}

export function buildLoginEmail({ origin, loginUrl }) {
  const host = String(origin || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const subject = "Your May Sale Ba? watchlist link";
  const safeUrl = escapeHtml(loginUrl);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f4f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f8;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:18px 24px 14px;border-bottom:1px solid #e4e4ee;font-size:13px;line-height:1.5;color:#5f5f6f;">
                <div style="font-weight:700;font-size:14px;color:#171717;margin-bottom:2px;">May Sale Ba? &lt;alerts@maysaleba.com&gt;</div>
                <div style="font-weight:600;color:#171717;">${escapeHtml(subject)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 24px;font-size:15px;line-height:1.5;">
                <h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;">Open your watchlist</h1>
                <p style="margin:0 0 18px;">
                  Use the button below to view and manage the games you&apos;re watching on this device.
                  No password needed.
                </p>
                <p style="margin:0 0 18px;">
                  <a href="${safeUrl}" style="display:inline-block;background:#5a33ff;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;border-radius:6px;padding:11px 20px;">Open my watchlist &rarr;</a>
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#5f5f6f;">
                  Didn&apos;t ask for this? Just ignore this email &mdash; nothing changes and this link
                  expires in 15 minutes.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 24px 18px;border-top:1px solid #e4e4ee;font-size:11px;line-height:1.6;color:#8a8aa3;">
                May Sale Ba? &middot; Philippine game deals for Switch, PlayStation &amp; Steam<br />
                You&apos;re receiving this because someone asked for your watchlist link at
                <a href="${escapeHtml(`https://${host}/watchlist`)}" style="color:#6a6a88;">${escapeHtml(host)}/watchlist</a>.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  return { subject, html };
}

// Sender.net transactional API (https://api.sender.net/v2/messages).
// SENDER_API_KEY is a Cloudflare Pages secret; without it (local dev) sending is
// skipped and logged so the endpoint still works unconfigured.
export async function sendEmail(env, { to, subject, html, text, headers, fetcher = fetch }) {
  const apiKey = String(env?.SENDER_API_KEY || "").trim();
  const fromEmail = String(env?.ALERT_FROM_EMAIL || "alerts@maysaleba.com").trim();
  const fromName = String(env?.ALERT_FROM_NAME || "May Sale Ba?").trim();
  if (!apiKey) {
    console.warn(`alerts: SENDER_API_KEY not set; skipped "${subject}" to ${maskEmail(to)}`);
    return { ok: true, skipped: true };
  }
  const payload = {
    from: { email: fromEmail, name: fromName },
    to: [{ email: to }],
    subject,
    html,
  };
  if (text) payload.text = text;
  if (headers && typeof headers === "object" && Object.keys(headers).length) {
    payload.headers = headers;
  }
  try {
    const response = await fetcher("https://api.sender.net/v2/messages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      let detail = "";
      try {
        detail = (await response.text()).slice(0, 300);
      } catch (error) {
        // ignore read failure
      }
      console.error(`alerts: sender.net ${response.status} ${detail}`);
      return { ok: false, status: response.status };
    }
    return { ok: true };
  } catch (error) {
    console.error(`alerts: sender.net request failed: ${error?.message || error}`);
    return { ok: false };
  }
}

export function pageShell({ title, body, script = "" }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="no-referrer" />
    <meta name="robots" content="noindex,nofollow" />
    <title>${escapeHtml(title)}</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: #6464bf;
        color: #171717;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif;
      }
      .card {
        width: 100%;
        max-width: 480px;
        background: #ffffff;
        border-radius: 24px;
        padding: 26px 24px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
      }
      .big-check {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background: #e9f6ec;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 14px;
      }
      h1 { margin: 0 0 6px; font-size: 19px; line-height: 1.3; }
      p { margin: 0 0 16px; font-size: 14px; line-height: 1.45; color: #5f5f6f; }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 16px;
        border-radius: 4px;
        background: #5a33ff;
        color: #ffffff;
        font-size: 14px;
        font-weight: 700;
        text-decoration: none;
      }
      .link-btn {
        display: inline-block;
        margin-top: 10px;
        margin-left: 8px;
        font-size: 13px;
        color: #5a33ff;
        text-decoration: none;
        font-weight: 600;
      }
      .links { display: flex; flex-wrap: wrap; align-items: center; }
    </style>
  </head>
  <body>
    <main class="card">
      ${body}
    </main>
    ${script}
  </body>
</html>`;
}

export function renderConfirmPage({ title, platform, gameKey, origin, identityToken, activatedCount = 1 }) {
  const safeTitle = escapeHtml(title);
  const safeLabel = escapeHtml(platformLabel(platform));
  const viewUrl = escapeHtml(gameUrl(origin, platform, gameKey));
  const watchlistUrl = escapeHtml(
    `${String(origin || "").replace(/\/+$/, "")}/watchlist?t=${encodeURIComponent(identityToken)}`
  );
  const storageKey = JSON.stringify(WATCHLIST_TOKEN_STORAGE_KEY);
  const tokenJson = JSON.stringify(String(identityToken))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  const pendingStoreKey = JSON.stringify(PENDING_WATCHES_STORAGE_KEY);
  const extraCount = Math.max(0, Number(activatedCount) - 1);
  const extraNote =
    extraCount > 0
      ? ` <strong>${extraCount} more game${extraCount === 1 ? "" : "s"}</strong> you added ${
          extraCount === 1 ? "is" : "are"
        } now on watch too.`
      : "";
  const body = `
      <div class="big-check" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1e5a2e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
      <h1>You're watching ${safeTitle}</h1>
      <p>
        On ${safeLabel}. We'll email you the next time it's on sale &mdash; and if that sale is a new all-time
        low, we'll say so in the email.${extraNote}
      </p>
      <div class="links">
        <a class="btn" href="${viewUrl}">View ${safeTitle}</a>
        <a class="link-btn" href="${watchlistUrl}">Manage my watchlist</a>
      </div>`;
  // Pending state is device-wide, so a confirmed email clears the whole map.
  const script = `<script>try{localStorage.setItem(${storageKey},${tokenJson});localStorage.removeItem(${pendingStoreKey});}catch(e){}</script>`;
  return pageShell({ title: `You're watching ${title} - May Sale Ba?`, body, script });
}

// The watchlist/identity token travels in an Authorization: Bearer header; the
// ?t= query fallback matches the /watchlist?t=<token> link shape.
export function readIdentityToken(request) {
  const header = String(request?.headers?.get("authorization") || "");
  const match = header.match(/^Bearer\s+(.+)$/i);
  const candidate = match ? match[1].trim() : new URL(request.url).searchParams.get("t") || "";
  return isPlausibleToken(candidate) ? candidate : null;
}

// Resolves an identity token to its subscriber. Returns null for unknown tokens.
export async function resolveSubscriber(db, token) {
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT t.id AS token_id, t.subscriber_id AS subscriber_id, s.email AS email,
              s.confirmed_at AS confirmed_at
         FROM identity_tokens t
         JOIN subscribers s ON s.id = t.subscriber_id
        WHERE t.token_hash = ?1 AND t.revoked_at IS NULL
        LIMIT 1`
    )
    .bind(tokenHash)
    .first();
  return row || null;
}

// Identity token from a subscribe/unsubscribe request: Authorization header,
// ?t= query, or a `token` field in the JSON body.
export function readRequestBodyToken(payload) {
  const raw = typeof payload?.token === "string" ? payload.token.trim() : "";
  return isPlausibleToken(raw) ? raw : null;
}

// Issues a fresh watchlist token for a subscriber and returns the raw value
// (only its hash is stored). Marks the subscriber confirmed in the same batch.
export async function issueIdentityToken(db, subscriberId, nowIso = new Date().toISOString()) {
  const identityToken = generateToken();
  const identityHash = await sha256Hex(identityToken);
  await db.batch([
    db
      .prepare(
        `UPDATE subscribers
            SET confirmed_at = COALESCE(confirmed_at, ?1), updated_at = ?1
          WHERE id = ?2`
      )
      .bind(nowIso, subscriberId),
    db
      .prepare(
        `INSERT INTO identity_tokens (subscriber_id, token_hash, created_at)
         VALUES (?1, ?2, ?3)`
      )
      .bind(subscriberId, identityHash, nowIso),
  ]);
  return identityToken;
}

// Revokes the identity token matching the raw value (sign out on this device).
export async function revokeIdentityToken(db, token, nowIso = new Date().toISOString()) {
  const tokenHash = await sha256Hex(token);
  const result = await db
    .prepare(
      `UPDATE identity_tokens
          SET revoked_at = ?1
        WHERE token_hash = ?2 AND revoked_at IS NULL`
    )
    .bind(nowIso, tokenHash)
    .run();
  return Number(result?.meta?.changes || 0);
}

export function renderMessagePage({ heading, message, linkHref, linkLabel }) {
  const body = `
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(message)}</p>
      ${
        linkHref
          ? `<a class="btn" href="${escapeHtml(linkHref)}">${escapeHtml(linkLabel || "Back to May Sale Ba?")}</a>`
          : ""
      }`;
  return pageShell({ title: `${heading} - May Sale Ba?`, body });
}
