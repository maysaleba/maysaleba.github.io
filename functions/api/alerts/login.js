// Magic-link sign-in for the watchlist (no accounts, no passwords).
//
//   POST /api/alerts/login  { email }
//     Sends a one-time 15-minute link to a confirmed subscriber. Always answers
//     { ok: true } so the response cannot reveal whether the address exists.
//     Throttled to one link per address per 10 minutes.
//
//   GET /api/alerts/login?t=<token>
//     Consumes the link, issues a fresh watchlist token (identity token) for
//     this device, and redirects to /watchlist?t=<token> (the page stores the
//     token in localStorage and scrubs it from the URL).
import {
  LOGIN_EMAIL_THROTTLE_MS,
  LOGIN_TTL_MS,
  generateToken,
  isPlausibleToken,
  issueIdentityToken,
  normalizeEmail,
  renderMessagePage,
  sha256Hex,
  sendEmail,
  buildLoginEmail,
} from "../../_shared/alerts.js";

const LOGIN_PATH = "/api/alerts/login";
const GENERIC_SUCCESS = { ok: true };

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

function htmlResponse(status, html, extraHeaders = {}) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function invalidLink(origin) {
  return htmlResponse(
    400,
    renderMessagePage({
      heading: "This link is no longer valid",
      message:
        "Sign-in links expire after 15 minutes and can only be used once. Open the watchlist page and request a new link.",
      linkHref: `${origin}/watchlist`,
      linkLabel: "Go to watchlist",
    })
  );
}

export async function onRequestPost({ request, env }) {
  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts login: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  let payload;
  try {
    payload = await request.json();
  } catch (error) {
    return json(400, { ok: false, error: "invalid_json" });
  }

  const email = normalizeEmail(payload?.email);
  if (!email) return json(400, { ok: false, error: "invalid_email" });

  const now = new Date();
  const nowIso = now.toISOString();

  let subscriber;
  try {
    subscriber = await db
      .prepare(
        `SELECT id, confirmed_at, last_login_sent_at
           FROM subscribers WHERE email = ?1`
      )
      .bind(email)
      .first();
  } catch (error) {
    console.error(`alerts login: subscriber lookup failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }

  // Unknown or unconfirmed addresses get the same generic answer and no email.
  if (!subscriber?.id || !subscriber.confirmed_at) return json(200, GENERIC_SUCCESS);

  const lastSentMs = Date.parse(subscriber.last_login_sent_at || "");
  if (Number.isFinite(lastSentMs) && now.getTime() - lastSentMs < LOGIN_EMAIL_THROTTLE_MS) {
    return json(200, GENERIC_SUCCESS);
  }

  const loginToken = generateToken();
  const loginHash = await sha256Hex(loginToken);
  const expiresIso = new Date(now.getTime() + LOGIN_TTL_MS).toISOString();
  try {
    await db
      .prepare(
        `INSERT INTO login_tokens (subscriber_id, token_hash, expires_at, created_at)
         VALUES (?1, ?2, ?3, ?4)`
      )
      .bind(subscriber.id, loginHash, expiresIso, nowIso)
      .run();
  } catch (error) {
    console.error(`alerts login: token insert failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }

  const origin = new URL(request.url).origin;
  const loginUrl = `${origin}${LOGIN_PATH}?t=${encodeURIComponent(loginToken)}`;
  const mail = buildLoginEmail({ origin, loginUrl });
  const sent = await sendEmail(env, { to: email, ...mail });
  if (!sent.ok) return json(502, { ok: false, error: "email_failed" });

  try {
    await db
      .prepare("UPDATE subscribers SET last_login_sent_at = ?1, updated_at = ?1 WHERE id = ?2")
      .bind(nowIso, subscriber.id)
      .run();
  } catch (error) {
    // Throttle bookkeeping is best-effort; the email already went out.
  }

  return json(200, GENERIC_SUCCESS);
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const token = String(new URL(request.url).searchParams.get("t") || "").trim();
  if (!isPlausibleToken(token)) return invalidLink(origin);

  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts login: ALERTS_DB binding missing");
    return htmlResponse(
      503,
      renderMessagePage({
        heading: "Something went wrong",
        message: "We could not sign you in right now. Please try again in a moment.",
        linkHref: `${origin}/watchlist`,
        linkLabel: "Go to watchlist",
      })
    );
  }

  const nowIso = new Date().toISOString();
  const tokenHash = await sha256Hex(token);

  let loginRow;
  try {
    const result = await db
      .prepare(
        `UPDATE login_tokens
            SET used_at = ?1
          WHERE token_hash = ?2
            AND used_at IS NULL
            AND expires_at > ?1
        RETURNING subscriber_id`
      )
      .bind(nowIso, tokenHash)
      .all();
    loginRow = result?.results?.[0] || null;
  } catch (error) {
    console.error(`alerts login: token consume failed: ${error?.message || error}`);
    return htmlResponse(
      503,
      renderMessagePage({
        heading: "Something went wrong",
        message: "We could not sign you in right now. Please try again in a moment.",
        linkHref: `${origin}/watchlist`,
        linkLabel: "Go to watchlist",
      })
    );
  }

  if (!loginRow) return invalidLink(origin);

  let identityToken;
  try {
    identityToken = await issueIdentityToken(db, loginRow.subscriber_id, nowIso);
  } catch (error) {
    console.error(`alerts login: identity token write failed: ${error?.message || error}`);
    return htmlResponse(
      500,
      renderMessagePage({
        heading: "Something went wrong",
        message: "We could not sign you in right now. Please try again in a moment.",
        linkHref: `${origin}/watchlist`,
        linkLabel: "Go to watchlist",
      })
    );
  }

  // Land on /watchlist?t=<token>: the page stores the token and strips it from
  // the address bar. The Location header carries it, so keep the response
  // uncached and referrer-free.
  return new Response(null, {
    status: 302,
    headers: {
      Location: `/watchlist?t=${encodeURIComponent(identityToken)}`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "GET, POST" });
}
