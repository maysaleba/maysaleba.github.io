// POST /api/alerts/subscribe
//
// Body: { email, platform: "switch"|"playstation"|"steam", game, title?, image? }
// Optional Authorization: Bearer <watchlist token> (or `token` in the body).
//
// Flow:
//   - A device that already confirmed its email (valid watchlist token for the
//     same address) gets the watch inserted as active immediately — no email.
//   - Otherwise the watch is stored as pending and a 24h confirmation email is
//     sent. One link confirms the address for every pending watch, so further
//     adds before confirming are queued without sending another email
//     (throttled per address).
//   - Expired pending watches are removed first so an unconfirmed user is not
//     stuck at the 20-watch cap.
// Success responses stay generic unless the caller proved identity with a token.
import {
  CONFIRM_EMAIL_THROTTLE_MS,
  CONFIRM_PATH,
  CONFIRM_TTL_MS,
  WATCH_LIMIT,
  buildConfirmationEmail,
  generateToken,
  readIdentityToken,
  readRequestBodyToken,
  resolveSubscriber,
  sha256Hex,
  sendEmail,
  validateSubscribePayload,
} from "../../_shared/alerts.js";

const GENERIC_SUCCESS = { ok: true };

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

async function rotatePendingWatch(db, { watchId, confirmHash, expiresIso, nowIso, title, image }) {
  await db
    .prepare(
      `UPDATE watches
          SET confirm_token_hash = ?1,
              confirm_expires_at = ?2,
              title = ?3,
              image = COALESCE(?4, image),
              updated_at = ?5
        WHERE id = ?6 AND status = 'pending'`
    )
    .bind(confirmHash, expiresIso, title, image, nowIso, watchId)
    .run();
}

async function refreshPendingWatch(db, { watchId, nowIso, title, image }) {
  await db
    .prepare(
      `UPDATE watches
          SET title = ?1,
              image = COALESCE(?2, image),
              updated_at = ?3
        WHERE id = ?4 AND status = 'pending'`
    )
    .bind(title, image, nowIso, watchId)
    .run();
}

export async function onRequestPost({ request, env }) {
  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts subscribe: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  let payload;
  try {
    payload = await request.json();
  } catch (error) {
    return json(400, { ok: false, error: "invalid_json" });
  }

  const parsed = validateSubscribePayload(payload);
  if (parsed.error) return json(400, { ok: false, error: parsed.error });

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresIso = new Date(now.getTime() + CONFIRM_TTL_MS).toISOString();
  const confirmToken = generateToken();
  const confirmHash = await sha256Hex(confirmToken);
  const requestToken = readIdentityToken(request) || readRequestBodyToken(payload);

  let subscriber;
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO subscribers (email, created_at, updated_at)
         VALUES (?1, ?2, ?2)`
      )
      .bind(parsed.email, nowIso)
      .run();
    subscriber = await db
      .prepare(
        `SELECT id, confirmed_at, last_confirm_sent_at
           FROM subscribers WHERE email = ?1`
      )
      .bind(parsed.email)
      .first();
  } catch (error) {
    console.error(`alerts subscribe: subscriber lookup failed: ${error?.message || error}`);
    return json(503, { ok: false, error: "service_unavailable" });
  }
  if (!subscriber?.id) {
    console.error("alerts subscribe: subscriber row missing after insert");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  // Trusted device: a valid watchlist token for THIS subscriber means the
  // address was already confirmed on this browser — add the watch as active.
  let trusted = false;
  if (requestToken) {
    try {
      const device = await resolveSubscriber(db, requestToken);
      trusted =
        Boolean(device) &&
        Number(device.subscriber_id) === Number(subscriber.id) &&
        Boolean(subscriber.confirmed_at);
    } catch (error) {
      console.error(`alerts subscribe: token lookup failed: ${error?.message || error}`);
    }
  }

  // Drop pending watches whose 24h link has expired: they can never activate,
  // so they must not count toward the cap.
  try {
    await db
      .prepare(
        `DELETE FROM watches
          WHERE subscriber_id = ?1 AND status = 'pending'
            AND (confirm_expires_at IS NULL OR confirm_expires_at <= ?2)`
      )
      .bind(subscriber.id, nowIso)
      .run();
  } catch (error) {
    console.error(`alerts subscribe: expired pending cleanup failed: ${error?.message || error}`);
  }

  try {
    const existing = await db
      .prepare(
        `SELECT id, status
           FROM watches
          WHERE subscriber_id = ?1 AND platform = ?2 AND game_key = ?3
            AND status IN ('pending', 'active')
          LIMIT 1`
      )
      .bind(subscriber.id, parsed.platform, parsed.gameKey)
      .first();

    if (existing?.status === "active") {
      // Already confirmed: same generic answer, no extra email.
      return json(200, trusted ? { ok: true, active: true } : GENERIC_SUCCESS);
    }

    if (trusted) {
      // Confirmed device: activate straight away, no confirmation email.
      if (existing?.status === "pending") {
        await db
          .prepare(
            `UPDATE watches
                SET status = 'active',
                    confirmed_at = ?1,
                    confirm_token_hash = NULL,
                    confirm_expires_at = NULL,
                    title = ?2,
                    image = COALESCE(?3, image),
                    updated_at = ?1
              WHERE id = ?4 AND status = 'pending'`
          )
          .bind(nowIso, parsed.title, parsed.image, existing.id)
          .run();
      } else {
        const countRow = await db
          .prepare(
            `SELECT COUNT(*) AS total
               FROM watches
              WHERE subscriber_id = ?1 AND status IN ('pending', 'active')`
          )
          .bind(subscriber.id)
          .first();
        if (Number(countRow?.total || 0) >= WATCH_LIMIT) {
          return json(409, { ok: false, error: "watch_limit_reached", limit: WATCH_LIMIT });
        }
        const inserted = await db
          .prepare(
            `INSERT INTO watches
               (subscriber_id, platform, game_key, title, image, status,
                confirmed_at, created_at, updated_at)
             SELECT ?1, ?2, ?3, ?4, ?5, 'active', ?6, ?6, ?6
              WHERE (
                SELECT COUNT(*)
                  FROM watches
                 WHERE subscriber_id = ?1 AND status IN ('pending', 'active')
              ) < ?7`
          )
          .bind(
            subscriber.id,
            parsed.platform,
            parsed.gameKey,
            parsed.title,
            parsed.image,
            nowIso,
            WATCH_LIMIT
          )
          .run();
        if (!inserted?.meta?.changes) {
          return json(409, { ok: false, error: "watch_limit_reached", limit: WATCH_LIMIT });
        }
      }
      await db
        .prepare("UPDATE subscribers SET updated_at = ?1 WHERE id = ?2")
        .bind(nowIso, subscriber.id)
        .run();
      return json(200, { ok: true, active: true });
    }

    const lastSentMs = Date.parse(subscriber.last_confirm_sent_at || "");
    const throttled =
      Number.isFinite(lastSentMs) && now.getTime() - lastSentMs < CONFIRM_EMAIL_THROTTLE_MS;

    if (existing?.status === "pending") {
      if (throttled) {
        // Keep the link already emailed intact (it activates every pending
        // watch); just refresh the card's snapshot.
        await refreshPendingWatch(db, {
          watchId: existing.id,
          nowIso,
          title: parsed.title,
          image: parsed.image,
        });
        return json(200, GENERIC_SUCCESS);
      }
      await rotatePendingWatch(db, {
        watchId: existing.id,
        confirmHash,
        expiresIso,
        nowIso,
        title: parsed.title,
        image: parsed.image,
      });
    } else {
      const countRow = await db
        .prepare(
          `SELECT COUNT(*) AS total
             FROM watches
            WHERE subscriber_id = ?1 AND status IN ('pending', 'active')`
        )
        .bind(subscriber.id)
        .first();
      if (Number(countRow?.total || 0) >= WATCH_LIMIT) {
        return json(409, { ok: false, error: "watch_limit_reached", limit: WATCH_LIMIT });
      }

      // The WHERE clause repeats the cap check so two concurrent first-time
      // signups cannot push the account over the limit.
      const inserted = await db
        .prepare(
          `INSERT INTO watches
             (subscriber_id, platform, game_key, title, image, status,
              confirm_token_hash, confirm_expires_at, created_at, updated_at)
           SELECT ?1, ?2, ?3, ?4, ?5, 'pending', ?6, ?7, ?8, ?8
            WHERE (
              SELECT COUNT(*)
                FROM watches
               WHERE subscriber_id = ?1 AND status IN ('pending', 'active')
            ) < ?9`
        )
        .bind(
          subscriber.id,
          parsed.platform,
          parsed.gameKey,
          parsed.title,
          parsed.image,
          confirmHash,
          expiresIso,
          nowIso,
          WATCH_LIMIT
        )
        .run();
      if (!inserted?.meta?.changes) {
        return json(409, { ok: false, error: "watch_limit_reached", limit: WATCH_LIMIT });
      }
    }

    if (throttled) {
      // One confirmation email per address per window: the link already sent
      // activates this queued watch too when clicked.
      return json(200, GENERIC_SUCCESS);
    }
  } catch (error) {
    if (/UNIQUE constraint failed/i.test(String(error?.message || ""))) {
      try {
        const raced = await db
          .prepare(
            `SELECT id, status
               FROM watches
              WHERE subscriber_id = ?1 AND platform = ?2 AND game_key = ?3
                AND status IN ('pending', 'active')
              LIMIT 1`
          )
          .bind(subscriber.id, parsed.platform, parsed.gameKey)
          .first();
        if (raced?.status === "active") {
          return json(200, trusted ? { ok: true, active: true } : GENERIC_SUCCESS);
        }
        if (raced?.status === "pending") {
          await rotatePendingWatch(db, {
            watchId: raced.id,
            confirmHash,
            expiresIso,
            nowIso,
            title: parsed.title,
            image: parsed.image,
          });
        } else {
          throw error;
        }
      } catch (retryError) {
        console.error(`alerts subscribe: watch insert retry failed: ${retryError?.message || retryError}`);
        return json(503, { ok: false, error: "service_unavailable" });
      }
    } else {
      console.error(`alerts subscribe: watch write failed: ${error?.message || error}`);
      return json(503, { ok: false, error: "service_unavailable" });
    }
  }

  const origin = new URL(request.url).origin;
  const confirmUrl = `${origin}${CONFIRM_PATH}?t=${encodeURIComponent(confirmToken)}`;
  const email = buildConfirmationEmail({
    origin,
    platform: parsed.platform,
    gameKey: parsed.gameKey,
    title: parsed.title,
    confirmUrl,
  });
  const sent = await sendEmail(env, { to: parsed.email, ...email });
  if (!sent.ok) return json(502, { ok: false, error: "email_failed" });

  try {
    await db
      .prepare("UPDATE subscribers SET last_confirm_sent_at = ?1, updated_at = ?1 WHERE id = ?2")
      .bind(nowIso, subscriber.id)
      .run();
  } catch (error) {
    // Throttle bookkeeping is best-effort; the email already went out.
  }

  return json(200, GENERIC_SUCCESS);
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "POST" });
}
