// One-time action links from price-drop alert emails.
//
//   GET  /api/alerts/action?t=<token>
//     manage            -> consumes the token, issues a fresh watchlist token
//                          and redirects to /watchlist?t=<token>
//     unsubscribe_watch -> shows a one-click confirmation page (does not
//     unsubscribe_all      consume the token; email scanners prefetch GETs)
//
//   POST /api/alerts/action?t=<token>
//     Performs the unsubscribe (also the RFC 8058 one-click target) and shows
//     the result page. The manage token redirects like GET.
//
// Invalid, reused or expired tokens render the "link is no longer valid" page
// (400). Responses are never cached and carry no referrer.
import {
  escapeHtml,
  isPlausibleToken,
  issueIdentityToken,
  pageShell,
  platformLabel,
  renderMessagePage,
  sha256Hex,
} from "../../_shared/alerts.js";
import { actionUrl } from "../../_shared/priceDrop.js";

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

function json(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

function invalidLink(origin) {
  return htmlResponse(
    400,
    renderMessagePage({
      heading: "This link is no longer valid",
      message:
        "Email links can only be used once and expire after 30 days. Open your watchlist to manage your alerts instead.",
      linkHref: `${origin}/watchlist`,
      linkLabel: "Go to watchlist",
    })
  );
}

function serviceError(origin) {
  return htmlResponse(
    503,
    renderMessagePage({
      heading: "Something went wrong",
      message: "We could not update your watchlist right now. Please try again in a moment.",
      linkHref: `${origin}/watchlist`,
      linkLabel: "Go to watchlist",
    })
  );
}

function renderConfirmAction({ origin, token, heading, message, actionLabel }) {
  const formAction = escapeHtml(actionUrl(origin, token));
  const body = `
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(message)}</p>
      <form method="POST" action="${formAction}">
        <button class="btn" type="submit" style="border:0;cursor:pointer;">${escapeHtml(actionLabel)}</button>
      </form>
      <p style="margin:16px 0 0;font-size:13px;color:#5f5f6f;">Changed your mind? Just close this page.</p>`;
  return pageShell({ title: `${heading} - May Sale Ba?`, body });
}

function redirectToWatchlist(identityToken) {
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

async function consumeActionToken(db, { tokenHash, nowIso }) {
  const result = await db
    .prepare(
      `UPDATE action_tokens
          SET used_at = ?1
        WHERE token_hash = ?2
          AND used_at IS NULL
          AND expires_at > ?1
      RETURNING subscriber_id, purpose, platform, game_key`
    )
    .bind(nowIso, tokenHash)
    .all();
  return result?.results?.[0] || null;
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const token = String(new URL(request.url).searchParams.get("t") || "").trim();
  if (!isPlausibleToken(token)) return invalidLink(origin);

  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts action: ALERTS_DB binding missing");
    return serviceError(origin);
  }

  const nowIso = new Date().toISOString();
  const tokenHash = await sha256Hex(token);

  let row;
  try {
    row = await db
      .prepare(
        `SELECT subscriber_id, purpose, platform, game_key, expires_at, used_at
           FROM action_tokens
          WHERE token_hash = ?1
          LIMIT 1`
      )
      .bind(tokenHash)
      .first();
  } catch (error) {
    console.error(`alerts action: token lookup failed: ${error?.message || error}`);
    return serviceError(origin);
  }
  if (!row || row.used_at || !(row.expires_at > nowIso)) return invalidLink(origin);

  if (row.purpose === "manage") {
    let consumed;
    try {
      consumed = await consumeActionToken(db, { tokenHash, nowIso });
    } catch (error) {
      console.error(`alerts action: token consume failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    if (!consumed) return invalidLink(origin);
    let identityToken;
    try {
      identityToken = await issueIdentityToken(db, consumed.subscriber_id, nowIso);
    } catch (error) {
      console.error(`alerts action: identity token write failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    return redirectToWatchlist(identityToken);
  }

  if (row.purpose === "unsubscribe_watch") {
    let watch;
    try {
      watch = await db
        .prepare(
          `SELECT title
             FROM watches
            WHERE subscriber_id = ?1 AND platform = ?2 AND game_key = ?3
              AND status IN ('pending', 'active')
            LIMIT 1`
        )
        .bind(row.subscriber_id, row.platform, row.game_key)
        .first();
    } catch (error) {
      console.error(`alerts action: watch lookup failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    if (!watch) {
      return htmlResponse(
        200,
        renderMessagePage({
          heading: "This game is already off your watchlist",
          message: "You won't receive price-drop emails for it.",
          linkHref: `${origin}/watchlist`,
          linkLabel: "Go to watchlist",
        })
      );
    }
    const title = watch.title || row.game_key;
    const label = platformLabel(row.platform);
    return htmlResponse(
      200,
      renderConfirmAction({
        origin,
        token,
        heading: `Stop watching ${title}?`,
        message: `We'll stop emailing you when ${title} on ${label} goes on sale. Your other watches stay active.`,
        actionLabel: `Unsubscribe from ${title}`,
      })
    );
  }

  if (row.purpose === "unsubscribe_all") {
    let total = 0;
    try {
      const result = await db
        .prepare(
          `SELECT COUNT(*) AS total
             FROM watches
            WHERE subscriber_id = ?1 AND status IN ('pending', 'active')`
        )
        .bind(row.subscriber_id)
        .first();
      total = Number(result?.total || 0);
    } catch (error) {
      console.error(`alerts action: watch count failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    if (!total) {
      return htmlResponse(
        200,
        renderMessagePage({
          heading: "No active price alerts",
          message: "You're not watching any games right now.",
          linkHref: `${origin}/`,
          linkLabel: "Browse deals",
        })
      );
    }
    return htmlResponse(
      200,
      renderConfirmAction({
        origin,
        token,
        heading: "Turn off all price alerts?",
        message: `This removes all ${total} game${total === 1 ? "" : "s"} from your watchlist. We won't email you about price drops until you add a game again.`,
        actionLabel: "Unsubscribe from all alerts",
      })
    );
  }

  return invalidLink(origin);
}

async function readPostToken(request) {
  const url = new URL(request.url);
  const fromQuery = String(url.searchParams.get("t") || "").trim();
  if (fromQuery) return fromQuery;
  const contentType = String(request.headers.get("content-type") || "").toLowerCase();
  try {
    if (contentType.includes("application/json")) {
      const payload = await request.json();
      return typeof payload?.t === "string" ? payload.t.trim() : "";
    }
    const body = await request.text();
    return String(new URLSearchParams(body).get("t") || "").trim();
  } catch (error) {
    return "";
  }
}

export async function onRequestPost({ request, env }) {
  const origin = new URL(request.url).origin;
  const token = await readPostToken(request);
  if (!isPlausibleToken(token)) return invalidLink(origin);

  const db = env?.ALERTS_DB;
  if (!db) {
    console.error("alerts action: ALERTS_DB binding missing");
    return serviceError(origin);
  }

  const nowIso = new Date().toISOString();
  const tokenHash = await sha256Hex(token);

  let consumed;
  try {
    consumed = await consumeActionToken(db, { tokenHash, nowIso });
  } catch (error) {
    console.error(`alerts action: token consume failed: ${error?.message || error}`);
    return serviceError(origin);
  }
  if (!consumed) return invalidLink(origin);

  if (consumed.purpose === "manage") {
    let identityToken;
    try {
      identityToken = await issueIdentityToken(db, consumed.subscriber_id, nowIso);
    } catch (error) {
      console.error(`alerts action: identity token write failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    return redirectToWatchlist(identityToken);
  }

  if (consumed.purpose === "unsubscribe_watch") {
    if (!consumed.platform || !consumed.game_key) return invalidLink(origin);
    let removed;
    try {
      const result = await db
        .prepare(
          `UPDATE watches
              SET status = 'removed',
                  removed_at = ?1,
                  confirm_token_hash = NULL,
                  confirm_expires_at = NULL,
                  updated_at = ?1
            WHERE subscriber_id = ?2 AND platform = ?3 AND game_key = ?4
              AND status IN ('pending', 'active')
          RETURNING title`
        )
        .bind(nowIso, consumed.subscriber_id, consumed.platform, consumed.game_key)
        .all();
      removed = Array.isArray(result?.results) ? result.results : [];
    } catch (error) {
      console.error(`alerts action: unsubscribe failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    if (!removed.length) {
      return htmlResponse(
        200,
        renderMessagePage({
          heading: "This game is already off your watchlist",
          message: "You won't receive price-drop emails for it.",
          linkHref: `${origin}/watchlist`,
          linkLabel: "Go to watchlist",
        })
      );
    }
    const title = removed[0].title || consumed.game_key;
    return htmlResponse(
      200,
      renderMessagePage({
        heading: `Unsubscribed from ${title}`,
        message: `We won't email you about ${title} again. Your other watches stay active.`,
        linkHref: `${origin}/watchlist`,
        linkLabel: "Go to watchlist",
      })
    );
  }

  if (consumed.purpose === "unsubscribe_all") {
    let changes = 0;
    try {
      const result = await db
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
        .bind(nowIso, consumed.subscriber_id)
        .run();
      changes = Number(result?.meta?.changes || 0);
    } catch (error) {
      console.error(`alerts action: unsubscribe all failed: ${error?.message || error}`);
      return serviceError(origin);
    }
    return htmlResponse(
      200,
      renderMessagePage({
        heading: changes ? "You're unsubscribed from all price alerts" : "No active price alerts",
        message: changes
          ? `We removed ${changes} game${changes === 1 ? "" : "s"} from your watchlist. We won't email you about price drops until you add a game again.`
          : "You're not watching any games right now.",
        linkHref: `${origin}/`,
        linkLabel: "Browse deals",
      })
    );
  }

  return invalidLink(origin);
}

export async function onRequest() {
  return json(405, { ok: false, error: "method_not_allowed" }, { Allow: "GET, POST" });
}
