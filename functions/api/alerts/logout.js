// POST /api/alerts/logout
//
// Signs this device out of its watchlist: revokes the identity token sent in
// the Authorization: Bearer header (or `token` body field) so the old
// /watchlist?t=<token> link stops working. The client clears its own copy.
// Other devices keep their own tokens. Idempotent: a revoked/unknown token
// still answers { ok: true, revoked: 0 }.
import {
  readIdentityToken,
  readRequestBodyToken,
  revokeIdentityToken,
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
    console.error("alerts logout: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  let payload = null;
  try {
    payload = await request.json();
  } catch (error) {
    payload = null;
  }

  const token = readIdentityToken(request) || readRequestBodyToken(payload);
  if (!token) return json(401, { ok: false, error: "invalid_token" });

  try {
    const revoked = await revokeIdentityToken(db, token);
    return json(200, { ok: true, revoked });
  } catch (error) {
    console.error(`alerts logout: revoke failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "POST" });
}
