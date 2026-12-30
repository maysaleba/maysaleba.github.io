// POST /api/fb-capi — forwards a browser Meta event to the Conversions API so
// ad-blockers and iOS tracking limits do not swallow it. The browser sends the
// same event_id it gave fbq, so Meta merges the pair into one conversion.
//
// Configure on the Pages project (Workers & Pages -> maysaleba -> Settings ->
// Environment variables, and the same names for Preview if wanted):
//   FB_CAPI_TOKEN   - a system-user token with ads_management (dataset token)
//   FB_PIXEL_ID     - optional; defaults to the public dataset id below
// Without a token the endpoint answers 204 and drops the event, so local dev
// and previews keep working with no configuration.

const GRAPH_VERSION = "v19.0";

// The same public dataset id the browser pixel uses (src/utils/metaPixel.js).
const DEFAULT_PIXEL_ID = "1481865003572647";

// Only the events the site actually fires; keeps the endpoint from becoming an
// open relay into the ad account.
const ALLOWED_EVENTS = new Set(["ViewContent", "Lead", "OutboundClick"]);

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestPost({ request, env }) {
  const pixelId = String(env?.FB_PIXEL_ID || DEFAULT_PIXEL_ID).trim();
  const token = String(env?.FB_CAPI_TOKEN || "").trim();
  if (!token) return new Response(null, { status: 204 });

  let payload;
  try {
    payload = await request.json();
  } catch (error) {
    return json(400, { error: "invalid json" });
  }

  const eventName = String(payload?.event_name || "");
  const eventId = String(payload?.event_id || "");
  if (!ALLOWED_EVENTS.has(eventName) || !eventId) {
    return json(400, { error: "unsupported event" });
  }

  const sourceUrl = String(
    payload?.event_source_url || request.headers.get("referer") || ""
  );
  if (!sourceUrl) return json(400, { error: "missing event_source_url" });

  const userData = {};
  const fbp = payload?.user_data?.fbp;
  const fbc = payload?.user_data?.fbc;
  if (fbp) userData.fbp = String(fbp);
  if (fbc) userData.fbc = String(fbc);
  const email = payload?.user_data?.email;
  if (email) userData.em = await sha256(String(email).trim().toLowerCase());
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) userData.client_ip_address = ip;
  const userAgent = request.headers.get("user-agent");
  if (userAgent) userData.client_user_agent = userAgent;

  const rawCustomData = payload?.custom_data;
  const customData =
    rawCustomData && typeof rawCustomData === "object" && !Array.isArray(rawCustomData)
      ? rawCustomData
      : undefined;

  const graphResponse = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: token,
        data: [
          {
            event_name: eventName,
            event_time: Math.floor(Date.now() / 1000),
            event_id: eventId,
            event_source_url: sourceUrl,
            action_source: "website",
            user_data: userData,
            ...(customData && Object.keys(customData).length ? { custom_data: customData } : {}),
          },
        ],
      }),
    }
  );

  if (!graphResponse.ok) {
    // Surface the Graph error in the Pages log without echoing the token.
    try {
      const detail = await graphResponse.text();
      console.error(`fb-capi: graph ${graphResponse.status} ${detail.slice(0, 300)}`);
    } catch (error) {
      // ignore read failure
    }
    return json(502, { ok: false });
  }
  return json(200, { ok: true });
}

// Only POST is defined above; everything else is rejected here.
export async function onRequest() {
  return json(405, { error: "method not allowed" });
}
