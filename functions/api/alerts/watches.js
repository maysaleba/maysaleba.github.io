// GET /api/alerts/watches
//
// Lists the pending and active watches for the subscriber that owns the
// watchlist token (Authorization: Bearer <token>, or ?t=<token>). Used by the
// game-page alert card to show the "already watching" state and by the future
// /watchlist page. Never cached: the response is per-token.
import { WATCH_LIMIT, readIdentityToken, resolveSubscriber } from "../../_shared/alerts.js";

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

export async function onRequestGet({ request, env }) {
  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts watches: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  const token = readIdentityToken(request);
  if (!token) return json(401, { ok: false, error: "invalid_token" });

  let subscriber;
  try {
    subscriber = await resolveSubscriber(db, token);
  } catch (error) {
    console.error(`alerts watches: token lookup failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }
  if (!subscriber) return json(401, { ok: false, error: "invalid_token" });

  let rows;
  try {
    const result = await db
      .prepare(
        `SELECT platform, game_key, title, image, status, created_at
           FROM watches
          WHERE subscriber_id = ?1 AND status IN ('pending', 'active')
          ORDER BY created_at DESC`
      )
      .bind(subscriber.subscriber_id)
      .all();
    rows = Array.isArray(result?.results) ? result.results : [];
  } catch (error) {
    console.error(`alerts watches: list failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }

  // Touch last_used_at best-effort; a failure must not fail the listing.
  try {
    await db
      .prepare("UPDATE identity_tokens SET last_used_at = ?1 WHERE id = ?2")
      .bind(new Date().toISOString(), subscriber.token_id)
      .run();
  } catch (error) {
    // ignore
  }

  const watches = rows.map((row) => ({
    platform: row.platform,
    game: row.game_key,
    title: row.title || "",
    image: row.image || null,
    status: row.status,
    createdAt: row.created_at,
  }));

  return json(200, {
    ok: true,
    email: subscriber.email,
    limit: WATCH_LIMIT,
    count: watches.length,
    watches,
  });
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "GET" });
}
