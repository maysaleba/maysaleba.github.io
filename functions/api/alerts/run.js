// POST /api/alerts/run
//
// Daily price-drop run, triggered by .github/workflows/price-alerts.yml.
// Auth: Authorization: Bearer <ALERT_RUN_SECRET> (Pages secret).
// Optional ?platform=switch|playstation|steam runs a single platform.
//
// For each platform:
//   1. Download the published catalog.json.gz (its current on-sale set).
//   2. Diff it against the game_state rows that were on sale on the last run.
//   3. For every off -> on transition (or a changed SaleStarted), email the
//      game's active watches via Sender.net. alert_log makes each
//      (watch, sale) pair one-shot so retries never double-send.
//   4. Persist the transitions into game_state.
// The first run of a platform only seeds game_state, so games that are already
// on sale when the job is deployed never trigger a backlog of emails.
import { sendEmail, sha256Hex, titleFromKey } from "../../_shared/alerts.js";
import { dataOrigin, fetchGzipJson } from "../../_shared/gameMeta.js";
import { loadRates } from "../../_shared/ogPrices.js";
import {
  CATALOG_SOURCES,
  actionUrl,
  buildAlertEmail,
  buildPriceEmailData,
  diffOnSaleState,
  extractOnSaleItems,
  issueActionToken,
  saleStartedKey,
  shouldAlertWatch,
} from "../../_shared/priceDrop.js";

const RUN_PLATFORMS = ["switch", "playstation", "steam"];
const TRACKED_KEYS_PER_QUERY = 200;
const STATE_ROWS_PER_QUERY = 200;

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

function chunks(list, size) {
  const out = [];
  for (let index = 0; index < list.length; index += size) out.push(list.slice(index, index + size));
  return out;
}

function bearerToken(request) {
  const header = String(request?.headers?.get("authorization") || "");
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

async function secretMatches(provided, expected) {
  const [a, b] = await Promise.all([sha256Hex(provided), sha256Hex(expected)]);
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

function cardTitle(platform, card) {
  const raw = platform === "steam" ? card?.title : card?.Title;
  return String(raw || "").replace(/\s+/g, " ").trim().slice(0, 200);
}

async function upsertGameState({ db, platform, entries, byKey, nowIso }) {
  for (const part of chunks(entries, STATE_ROWS_PER_QUERY)) {
    const payload = JSON.stringify(
      part.map(({ key, saleStarted }) => ({
        k: key,
        t: cardTitle(platform, byKey.get(key)),
        s: saleStartedKey(saleStarted) || null,
      }))
    );
    await db
      .prepare(
        `INSERT INTO game_state (platform, game_key, title, on_sale, sale_started, last_checked_at)
         SELECT ?1, json_extract(value, '$.k'), json_extract(value, '$.t'), 1,
                json_extract(value, '$.s'), ?2
           FROM json_each(?3)
          WHERE true
         ON CONFLICT(platform, game_key) DO UPDATE SET
           title = excluded.title,
           on_sale = 1,
           sale_started = excluded.sale_started,
           last_checked_at = excluded.last_checked_at`
      )
      .bind(platform, nowIso, payload)
      .run();
  }
}

async function markEnded({ db, platform, keys, nowIso }) {
  for (const part of chunks(keys, STATE_ROWS_PER_QUERY)) {
    await db
      .prepare(
        `UPDATE game_state
            SET on_sale = 0,
                last_checked_at = ?1
          WHERE platform = ?2 AND on_sale = 1
            AND game_key IN (SELECT value FROM json_each(?3))`
      )
      .bind(nowIso, platform, JSON.stringify(part))
      .run();
  }
}

async function loadStatusMap(origin, platform) {
  const source = CATALOG_SOURCES[platform];
  if (!source?.status) return null;
  try {
    return await fetchGzipJson(`${origin}/${source.status}`);
  } catch (error) {
    console.error(`alerts run: status file for ${platform} unavailable: ${error?.message || error}`);
    return null;
  }
}

async function sendAlerts({ env, db, platform, origin, stats, started, byKey }) {
  // Game keys with at least one failed send: the caller leaves their
  // game_state untouched so the next run sees the transition again (already
  // sent watches are skipped by alert_log).
  const failedKeys = new Set();
  const startedByKey = new Map(started.map((item) => [item.key, item.saleStarted]));
  const watches = [];
  for (const part of chunks(
    started.map((item) => item.key),
    TRACKED_KEYS_PER_QUERY
  )) {
    const result = await db
      .prepare(
        `SELECT w.id AS watch_id, w.platform, w.game_key, w.title, w.image, w.created_at,
                s.id AS subscriber_id, s.email
           FROM watches w
           JOIN subscribers s ON s.id = w.subscriber_id
          WHERE w.status = 'active' AND w.platform = ?1
            AND w.game_key IN (SELECT value FROM json_each(?2))`
      )
      .bind(platform, JSON.stringify(part))
      .all();
    if (Array.isArray(result?.results)) watches.push(...result.results);
  }
  if (!watches.length) return failedKeys;
  stats.watchesMatched = watches.length;

  let rates = null;
  try {
    rates = await loadRates();
  } catch (error) {
    console.error(`alerts run: currency rates unavailable: ${error?.message || error}`);
  }
  const statusMap = await loadStatusMap(origin, platform);
  const now = new Date();
  const fallbackSaleStarted = now.toISOString().slice(0, 10);

  const byGame = new Map();
  for (const row of watches) {
    const key = String(row.game_key || "").toLowerCase();
    if (!byGame.has(key)) byGame.set(key, []);
    byGame.get(key).push(row);
  }

  for (const [gameKey, rows] of byGame) {
    const card = byKey.get(gameKey) || null;
    const saleStarted = saleStartedKey(startedByKey.get(gameKey)) || fallbackSaleStarted;
    const statuses = statusMap ? statusMap[card?.Slug] || statusMap[gameKey] || null : null;
    const price = buildPriceEmailData(platform, card, rates, statuses);

    for (const row of rows) {
      if (!shouldAlertWatch({ platform, saleStarted, watchCreatedAt: row.created_at })) {
        stats.skipped += 1;
        continue;
      }

      // Claim the (watch, sale) pair first: the unique key makes the run
      // idempotent, and a failed send releases the claim for the next run.
      let claim;
      try {
        claim = await db
          .prepare("INSERT OR IGNORE INTO alert_log (watch_id, sale_started) VALUES (?1, ?2)")
          .bind(row.watch_id, saleStarted)
          .run();
      } catch (error) {
        console.error(`alerts run: alert_log claim failed: ${error?.message || error}`);
        stats.emailsFailed += 1;
        failedKeys.add(gameKey);
        continue;
      }
      if (!Number(claim?.meta?.changes)) {
        stats.alreadyLogged += 1;
        continue;
      }

      let sent = { ok: false };
      try {
        const [manageToken, unsubGameToken, unsubAllToken] = await Promise.all([
          issueActionToken(db, {
            subscriberId: row.subscriber_id,
            purpose: "manage",
            now,
          }),
          issueActionToken(db, {
            subscriberId: row.subscriber_id,
            purpose: "unsubscribe_watch",
            platform,
            gameKey,
            now,
          }),
          issueActionToken(db, {
            subscriberId: row.subscriber_id,
            purpose: "unsubscribe_all",
            now,
          }),
        ]);
        const unsubscribeGameUrl = actionUrl(origin, unsubGameToken);
        const mail = buildAlertEmail({
          origin,
          platform,
          gameKey,
          title: row.title || price.title || titleFromKey(gameKey),
          image: row.image || price.image,
          pricePhp: price.pricePhp,
          regularPhp: price.regularPhp,
          discountPercent: price.discountPercent,
          lowStatus: price.lowStatus,
          manageUrl: actionUrl(origin, manageToken),
          unsubscribeGameUrl,
          unsubscribeAllUrl: actionUrl(origin, unsubAllToken),
        });
        sent = await sendEmail(env, {
          to: row.email,
          ...mail,
          headers: {
            "List-Unsubscribe": `<${unsubscribeGameUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });
      } catch (error) {
        console.error(`alerts run: email send failed: ${error?.message || error}`);
        sent = { ok: false };
      }

      if (sent.ok) {
        stats.emailsSent += 1;
      } else {
        stats.emailsFailed += 1;
        failedKeys.add(gameKey);
        try {
          await db
            .prepare("DELETE FROM alert_log WHERE watch_id = ?1 AND sale_started = ?2")
            .bind(row.watch_id, saleStarted)
            .run();
        } catch (error) {
          console.error(`alerts run: alert_log release failed: ${error?.message || error}`);
        }
      }
    }
  }
  return failedKeys;
}

async function runPlatform({ env, db, platform }) {
  const source = CATALOG_SOURCES[platform];
  const origin = dataOrigin(env);
  const catalog = await fetchGzipJson(`${origin}/${source.catalog}`);
  const { items, byKey } = extractOnSaleItems(platform, catalog);

  const previousResult = await db
    .prepare(
      `SELECT game_key, sale_started
         FROM game_state
        WHERE platform = ?1 AND on_sale = 1`
    )
    .bind(platform)
    .all();
  const previousRows = Array.isArray(previousResult?.results) ? previousResult.results : [];
  const anyRow = await db
    .prepare("SELECT 1 AS present FROM game_state WHERE platform = ?1 LIMIT 1")
    .bind(platform)
    .first();
  const baseline = !anyRow;

  const diff = diffOnSaleState(previousRows, items);
  const stats = {
    platform,
    onSale: items.length,
    baseline,
    started: baseline ? 0 : diff.started.length,
    ended: baseline ? 0 : diff.ended.length,
    watchesMatched: 0,
    emailsSent: 0,
    emailsFailed: 0,
    alreadyLogged: 0,
    skipped: 0,
  };

  let failedKeys = new Set();
  if (!baseline && diff.started.length) {
    failedKeys = await sendAlerts({ env, db, platform, origin, stats, started: diff.started, byKey });
  }

  const nowIso = new Date().toISOString();
  const startedEntries = failedKeys.size
    ? diff.started.filter((item) => !failedKeys.has(item.key))
    : diff.started;
  await upsertGameState({
    db,
    platform,
    entries: baseline ? items : startedEntries,
    byKey,
    nowIso,
  });
  if (!baseline && diff.ended.length) {
    await markEnded({ db, platform, keys: diff.ended, nowIso });
  }
  return stats;
}

export async function onRequestPost({ request, env }) {
  const secret = String(env?.ALERT_RUN_SECRET || "").trim();
  if (!secret) {
    console.error("alerts run: ALERT_RUN_SECRET missing");
    return json(503, { ok: false, error: "not_configured" });
  }

  const provided = bearerToken(request);
  if (!provided || !(await secretMatches(provided, secret))) {
    return json(401, { ok: false, error: "unauthorized" });
  }

  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts run: ALERTS_DB binding missing");
    return json(503, { ok: false, error: "service_unavailable" });
  }

  const requested = String(new URL(request.url).searchParams.get("platform") || "")
    .trim()
    .toLowerCase();
  if (requested && !CATALOG_SOURCES[requested]) {
    return json(400, { ok: false, error: "invalid_platform" });
  }
  const platforms = requested ? [requested] : RUN_PLATFORMS;

  const results = [];
  for (const platform of platforms) {
    try {
      results.push(await runPlatform({ env, db, platform }));
    } catch (error) {
      console.error(`alerts run: ${platform} failed: ${error?.stack || error}`);
      results.push({ platform, ok: false, error: "run_failed" });
    }
  }
  const ok = results.every((result) => result.ok !== false);
  return json(ok ? 200 : 500, { ok, platforms: results });
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "POST" });
}
