// POST /api/alerts/unsubscribe
//
// Removes a watch for the subscriber that owns the watchlist token
// (Authorization: Bearer <token>, or a `token` field in the JSON body).
//
// Body: { platform, game }   - one watch
//       { all: true }        - every pending/active watch on the account
//
// Removal is a status change (removed_at + updated_at), and any outstanding
// confirmation token for that watch is cleared so an old email link stops
// working. Repeating the call is harmless: `removed` is 0 the second time.
import {
  isPlausibleToken,
  normalizeGameKey,
  normalizePlatform,
  readIdentityToken,
  resolveSubscriber,
} from "../../_shared/alerts.js";

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

export async function onRequestPost({ request, env }) {
  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts unsubscribe: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  let payload;
  try {
    payload = await request.json();
  } catch (error) {
    return json(400, { ok: false, error: "invalid_json" });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json(400, { ok: false, error: "invalid_json" });
  }

  const bodyToken = typeof payload.token === "string" ? payload.token.trim() : "";
  const token = readIdentityToken(request) || (isPlausibleToken(bodyToken) ? bodyToken : null);
  if (!token) return json(401, { ok: false, error: "invalid_token" });

  let target = null;
  if (payload.all !== true) {
    const platform = normalizePlatform(payload.platform);
    if (!platform) return json(400, { ok: false, error: "invalid_platform" });
    const rawGame = payload.game ?? payload.gameKey ?? payload.game_key ?? payload.slug ?? payload.appid;
    const gameKey = normalizeGameKey(platform, rawGame);
    if (!gameKey) return json(400, { ok: false, error: "invalid_game" });
    target = { platform, gameKey };
  }

  let subscriber;
  try {
    subscriber = await resolveSubscriber(db, token);
  } catch (error) {
    console.error(`alerts unsubscribe: token lookup failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }
  if (!subscriber) return json(401, { ok: false, error: "invalid_token" });

  const nowIso = new Date().toISOString();
  let changes = 0;
  try {
    const result = target
      ? await db
          .prepare(
            `UPDATE watches
                SET status = 'removed',
                    removed_at = ?1,
                    confirm_token_hash = NULL,
                    confirm_expires_at = NULL,
                    updated_at = ?1
              WHERE subscriber_id = ?2 AND platform = ?3 AND game_key = ?4
                AND status IN ('pending', 'active')`
          )
          .bind(nowIso, subscriber.subscriber_id, target.platform, target.gameKey)
          .run()
      : await db
          .prepare(
            `UPDATE watches
                SET status = 'removed',
                    removed_at = ?1,
                    confirm_token_hash = NULL,
                    confirm_expires_at = NULL,
                    updated_at = ?1
              WHERE subscriber_id = ?2
                AND status IN ('pending', 'active')`
          )
          .bind(nowIso, subscriber.subscriber_id)
          .run();
    changes = Number(result?.meta?.changes || 0);
  } catch (error) {
    console.error(`alerts unsubscribe: update failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }

  return json(200, { ok: true, removed: changes });
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "POST" });
}
