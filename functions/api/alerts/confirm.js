// GET /api/alerts/confirm?t=<confirm token>
//
// Double opt-in landing page (server-rendered to match the mockup). Consumes
// the 24-hour token, verifies the subscriber, and activates that pending watch
// plus every other pending watch of the same email (one click confirms the
// address for everything queued). Hands this browser an opaque watchlist token
// via localStorage + the "Manage my watchlist" link.
// The response is never cached and tells referrers nothing (Referer is stripped)
// so the token does not leak.
import {
  generateToken,
  isPlausibleToken,
  renderConfirmPage,
  renderMessagePage,
  sha256Hex,
  titleFromKey,
} from "../../_shared/alerts.js";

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

function invalidLink(origin, status = 400) {
  return htmlResponse(
    status,
    renderMessagePage({
      heading: "This link is no longer valid",
      message:
        "Confirmation links expire after 24 hours and can only be used once. Sign up again on the game page to get a fresh link.",
      linkHref: `${origin}/`,
      linkLabel: "Browse deals",
    })
  );
}

function serverError(origin) {
  return htmlResponse(
    500,
    renderMessagePage({
      heading: "Something went wrong",
      message: "We could not confirm that link right now. Please try again in a moment.",
      linkHref: `${origin}/`,
      linkLabel: "Browse deals",
    })
  );
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const token = String(new URL(request.url).searchParams.get("t") || "").trim();
  if (!isPlausibleToken(token)) return invalidLink(origin);

  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts confirm: ALERTS_DB binding missing");
    return serverError(origin);
  }

  const nowIso = new Date().toISOString();
  const tokenHash = await sha256Hex(token);

  let watch;
  try {
    const result = await db
      .prepare(
        `UPDATE watches
            SET status = 'active',
                confirmed_at = ?1,
                confirm_token_hash = NULL,
                confirm_expires_at = NULL,
                updated_at = ?1
          WHERE confirm_token_hash = ?2
            AND status = 'pending'
            AND confirm_expires_at > ?1
        RETURNING id, subscriber_id, platform, game_key, title`
      )
      .bind(nowIso, tokenHash)
      .all();
    watch = result?.results?.[0] || null;
  } catch (error) {
    console.error(`alerts confirm: watch update failed: ${error?.message || error}`);
    return serverError(origin);
  }

  if (!watch) {
    // Clear the token of a pending watch whose link has expired so it cannot be
    // replayed; the user can sign up again to get a fresh one.
    try {
      await db
        .prepare(
          `UPDATE watches
              SET confirm_token_hash = NULL, confirm_expires_at = NULL, updated_at = ?1
            WHERE confirm_token_hash = ?2
              AND status = 'pending'
              AND (confirm_expires_at IS NULL OR confirm_expires_at <= ?1)`
        )
        .bind(nowIso, tokenHash)
        .run();
    } catch (error) {
      // Cleanup is best-effort; the token is already unusable.
    }
    return invalidLink(origin);
  }

  // Verify the email for every pending watch on this subscriber: the click
  // proves the address owns the queue, not just the one game.
  let activatedCount = 1;
  try {
    const activated = await db
      .prepare(
        `UPDATE watches
            SET status = 'active',
                confirmed_at = ?1,
                confirm_token_hash = NULL,
                confirm_expires_at = NULL,
                updated_at = ?1
          WHERE subscriber_id = ?2
            AND status = 'pending'`
      )
      .bind(nowIso, watch.subscriber_id)
      .run();
    // The token's own watch was activated by the UPDATE above; this counts the
    // sibling pending watches verified by the same click.
    activatedCount = 1 + Math.max(0, Number(activated?.meta?.changes || 0));
  } catch (error) {
    console.error(`alerts confirm: sibling activation failed: ${error?.message || error}`);
  }

  const identityToken = generateToken();
  const identityHash = await sha256Hex(identityToken);
  let linked = false;
  let lastError;
  for (let attempt = 0; attempt < 2 && !linked; attempt += 1) {
    try {
      await db.batch([
        db
          .prepare(
            `UPDATE subscribers
                SET confirmed_at = COALESCE(confirmed_at, ?1), updated_at = ?1
              WHERE id = ?2`
          )
          .bind(nowIso, watch.subscriber_id),
        db
          .prepare(
            `INSERT INTO identity_tokens (subscriber_id, token_hash, created_at)
             VALUES (?1, ?2, ?3)`
          )
          .bind(watch.subscriber_id, identityHash, nowIso),
      ]);
      linked = true;
    } catch (error) {
      lastError = error;
    }
  }
  if (!linked) {
    console.error(`alerts confirm: identity token write failed: ${lastError?.message || lastError}`);
    return htmlResponse(
      500,
      renderMessagePage({
        heading: "Your alert is active",
        message:
          "We confirmed the alert but could not link this browser to your watchlist. Visit the game page and sign up again if you need a fresh manage link.",
        linkHref: `${origin}/`,
        linkLabel: "Browse deals",
      })
    );
  }

  const title = watch.title || titleFromKey(watch.game_key);
  return htmlResponse(
    200,
    renderConfirmPage({
      title,
      platform: watch.platform,
      gameKey: watch.game_key,
      origin,
      identityToken,
      activatedCount,
    })
  );
}

export async function onRequest() {
  return htmlResponse(405, "Method Not Allowed", { Allow: "GET" });
}
