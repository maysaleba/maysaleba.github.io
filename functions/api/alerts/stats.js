// GET /api/alerts/stats?platform=switch&game=hades-switch
//
// Public aggregate: how many confirmed (active) watches exist for a game.
// Shown next to the "Create Alert" button. Only counts active watches so the
// number cannot be inflated by unconfirmed signups. Response is cacheable
// briefly at the edge since it is the same for everyone.
import { normalizeGameKey, normalizePlatform } from "../../_shared/alerts.js";

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const platform = normalizePlatform(url.searchParams.get("platform"));
  const gameKey = platform ? normalizeGameKey(platform, url.searchParams.get("game")) : null;
  if (!platform || !gameKey) return json(400, { ok: false, error: "invalid_request" });

  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts stats: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  try {
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS total
           FROM watches
          WHERE platform = ?1 AND game_key = ?2 AND status = 'active'`
      )
      .bind(platform, gameKey)
      .first();
    const count = Math.max(0, Number(row?.total) || 0);
    return json(
      200,
      { ok: true, count },
      { "Cache-Control": "public, max-age=30, s-maxage=120" }
    );
  } catch (error) {
    console.error(`alerts stats: count failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "GET" });
}
