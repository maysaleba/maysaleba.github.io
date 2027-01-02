/**
 * @jest-environment node
 */
/* global globalThis */
import { webcrypto } from "crypto";
import nodeFetch from "node-fetch";
import {
  WATCHLIST_TOKEN_STORAGE_KEY,
  buildConfirmationEmail,
  generateToken,
  isPlausibleToken,
  renderConfirmPage,
  sha256Hex,
  validateSubscribePayload,
} from "../../functions/_shared/alerts.js";
import { onRequestPost, onRequest as subscribeOther } from "../../functions/api/alerts/subscribe.js";
import { onRequestGet, onRequest as confirmOther } from "../../functions/api/alerts/confirm.js";
import {
  onRequestPost as loginPost,
  onRequestGet as loginGet,
  onRequest as loginOther,
} from "../../functions/api/alerts/login.js";
import { onRequestPost as logoutPost, onRequest as logoutOther } from "../../functions/api/alerts/logout.js";
import { buildLoginEmail } from "../../functions/_shared/alerts.js";
import {
  clearAllPendingAlerts,
  formatAlertCount,
  maskEmail,
  readAnyPendingAlert,
  readPendingAlert,
  readPendingEmail,
  readWatchToken,
  savePendingAlert,
  saveWatchToken,
  watchGamePath,
  watchPlatformLabel,
} from "./priceAlerts";

// Jest 26's node sandbox predates Node's global WebCrypto and fetch classes.
if (typeof globalThis.crypto === "undefined") {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}
if (typeof globalThis.Request === "undefined") {
  globalThis.Request = nodeFetch.Request;
  globalThis.Response = nodeFetch.Response;
}
if (typeof globalThis.btoa === "undefined") {
  globalThis.btoa = (value) => Buffer.from(value, "binary").toString("base64");
}

const untouchedDb = {
  prepare() {
    throw new Error("D1 should not be queried for rejected input");
  },
};

test("subscribe payload normalizes the platform, address and game key", () => {
  expect(
    validateSubscribePayload({
      email: "  Player@Example.COM ",
      platform: "Nintendo Switch",
      game: "Hades-Switch",
      title: "  Hades   II ",
    })
  ).toEqual({
    email: "player@example.com",
    platform: "switch",
    gameKey: "hades-switch",
    title: "Hades II",
    image: null,
  });

  expect(
    validateSubscribePayload({ email: "a@b.co", platform: "Playstation", game: "hades-ps5" })
  ).toMatchObject({ platform: "playstation", gameKey: "hades-ps5" });

  expect(
    validateSubscribePayload({ email: "a@b.co", platform: "Steam", game: "1145360" })
  ).toMatchObject({ platform: "steam", gameKey: "1145360" });
});

test("subscribe payload rejects invalid addresses, platforms and game keys", () => {
  expect(validateSubscribePayload({ email: "nope", platform: "switch", game: "hades-switch" })).toEqual({
    error: "invalid_email",
  });
  expect(validateSubscribePayload({ email: "a@b.co", platform: "xbox", game: "hades" })).toEqual({
    error: "invalid_platform",
  });
  expect(validateSubscribePayload({ email: "a@b.co", platform: "steam", game: "hades" })).toEqual({
    error: "invalid_game",
  });
  expect(
    validateSubscribePayload({ email: "a@b.co", platform: "switch", game: "hades/<script>" })
  ).toEqual({ error: "invalid_game" });
  expect(validateSubscribePayload(null)).toEqual({ error: "invalid_body" });
});

test("watcher counts under a thousand stay plain; thousands shorten to k", () => {
  expect(formatAlertCount(0)).toBe("0");
  expect(formatAlertCount(12)).toBe("12");
  expect(formatAlertCount(999)).toBe("999");
  expect(formatAlertCount(1000)).toBe("1k");
  expect(formatAlertCount(1200)).toBe("1.2k");
  expect(formatAlertCount(12500)).toBe("12.5k");
  expect(formatAlertCount(120000)).toBe("120k");
  expect(formatAlertCount(null)).toBe("0");
});

test("watchlist helpers build detail links and platform labels", () => {
  expect(watchGamePath("switch", "hades-switch")).toBe("/games/hades-switch");
  expect(watchGamePath("playstation", "bloodborne-ps4")).toBe("/games/bloodborne-ps4");
  expect(watchGamePath("steam", "1145360")).toBe("/steam/games/1145360");
  expect(watchPlatformLabel("steam", "1145360")).toBe("Steam");
  expect(watchPlatformLabel("playstation", "bloodborne-ps4")).toBe("PlayStation");
  expect(watchPlatformLabel("switch", "hades-switch")).toBe("Nintendo Switch");
  expect(watchPlatformLabel("switch", "mario-kart-world-switch-2")).toBe("Nintendo Switch 2");
});

test("saveWatchToken only stores well-formed tokens", () => {
  const store = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = String(v); } };
  globalThis.window = { localStorage: store };
  try {
    expect(saveWatchToken("short")).toBe(false);
    expect(saveWatchToken("dev-token-1234567890abcdef")).toBe(true);
    expect(readWatchToken()).toBe("dev-token-1234567890abcdef");
    expect(store.data[WATCHLIST_TOKEN_STORAGE_KEY]).toBe("dev-token-1234567890abcdef");
  } finally {
    delete globalThis.window;
  }
});

test("pending alert is device-wide, stores only a masked address, clears on dismiss", () => {
  const makeStore = () => {
    const data = {};
    return {
      data,
      getItem(k) { return data[k] ?? null; },
      setItem(k, v) { data[k] = String(v); },
      removeItem(k) { delete data[k]; },
    };
  };
  const local = makeStore();
  const session = makeStore();
  globalThis.window = { localStorage: local, sessionStorage: session };
  try {
    savePendingAlert("switch", "hades-switch", "Alice@Example.com");
    // localStorage never holds the full address; display value is masked.
    expect(readPendingAlert("switch", "hades-switch")?.email).toBe("a***@example.com");
    expect(readAnyPendingAlert("steam", "1145360")?.email).toBe("a***@example.com");
    expect(JSON.stringify(local.data)).not.toContain("alice@example.com");
    // The raw address is kept for this browser session only (for resends).
    expect(readPendingEmail()).toBe("alice@example.com");
    expect(maskEmail("alice@example.com")).toBe("a***@example.com");
    expect(maskEmail("")).toBe("");

    clearAllPendingAlerts();
    expect(readAnyPendingAlert()).toBeNull();
    expect(readPendingEmail()).toBe("");
  } finally {
    delete globalThis.window;
  }
});

test("tokens are random, URL-safe and only stored as SHA-256 hashes", async () => {
  const first = generateToken();
  const second = generateToken();
  expect(first).not.toBe(second);
  expect(isPlausibleToken(first)).toBe(true);
  expect(isPlausibleToken("short")).toBe(false);

  // Known SHA-256 of "abc"; the database never receives the raw token.
  expect(await sha256Hex("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
});

test("confirm page counts the sibling pending watches activated by one click", () => {
  const one = renderConfirmPage({
    title: "Hades",
    platform: "switch",
    gameKey: "hades-switch",
    origin: "https://maysaleba.com",
    identityToken: "identity-token-123",
    activatedCount: 1,
  });
  expect(one).not.toContain("more game");

  const three = renderConfirmPage({
    title: "Hades",
    platform: "switch",
    gameKey: "hades-switch",
    origin: "https://maysaleba.com",
    identityToken: "identity-token-123",
    activatedCount: 3,
  });
  expect(three).toContain("2 more games");
  expect(three).toContain("now on watch too");
  // The device-wide pending flag is cleared on confirmation.
  expect(three).toContain('localStorage.removeItem("msb_price_alert_pending")');
});

test("confirmation email links to the confirm endpoint and escapes the title", () => {
  const mail = buildConfirmationEmail({
    origin: "https://maysaleba.com",
    platform: "switch",
    gameKey: "hades-switch",
    title: "<b>Hades</b> & Friends",
    confirmUrl: "https://maysaleba.com/api/alerts/confirm?t=abc&x=1",
  });

  expect(mail.subject).toContain("(Nintendo Switch)");
  expect(mail.html).toContain("https://maysaleba.com/api/alerts/confirm?t=abc&amp;x=1");
  expect(mail.html).toContain("&lt;b&gt;Hades&lt;/b&gt; &amp; Friends");
  expect(mail.html).not.toContain("<b>Hades</b>");
  expect(mail.html).toContain("https://maysaleba.com/games/hades-switch");
});

test("login rejects bad input and bad links without touching D1", async () => {
  const jsonPost = (body) =>
    loginPost({
      request: new Request("https://maysaleba.com/api/alerts/login", { method: "POST", body }),
      env: { ALERTS_DB: untouchedDb },
    });

  let response = await jsonPost("{not json");
  expect(response.status).toBe(400);
  response = await jsonPost(JSON.stringify({ email: "nope" }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ ok: false, error: "invalid_email" });

  response = await loginGet({
    request: new Request("https://maysaleba.com/api/alerts/login?t=short"),
    env: { ALERTS_DB: untouchedDb },
  });
  expect(response.status).toBe(400);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");

  response = await loginOther();
  expect(response.status).toBe(405);
});

test("logout requires a token and only accepts POST", async () => {
  let response = await logoutPost({
    request: new Request("https://maysaleba.com/api/alerts/logout", { method: "POST", body: "{}" }),
    env: { ALERTS_DB: untouchedDb },
  });
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ ok: false, error: "invalid_token" });

  response = await logoutOther();
  expect(response.status).toBe(405);
  expect(response.headers.get("allow")).toBe("POST");
});

test("login email carries the one-time link and escapes it", () => {
  const mail = buildLoginEmail({
    origin: "https://maysaleba.com",
    loginUrl: "https://maysaleba.com/api/alerts/login?t=abc&x=1",
  });
  expect(mail.subject).toContain("watchlist link");
  expect(mail.html).toContain("https://maysaleba.com/api/alerts/login?t=abc&amp;x=1");
  expect(mail.html).toContain("Open my watchlist");
  expect(mail.html).toContain("expires in 15 minutes");
});

test("confirm page stores the watchlist token and escapes the title", () => {
  const html = renderConfirmPage({
    title: "<script>alert(1)</script>",
    platform: "steam",
    gameKey: "1145360",
    origin: "https://maysaleba.com",
    identityToken: "identity-token-123",
  });

  expect(html).toContain(`localStorage.setItem("${WATCHLIST_TOKEN_STORAGE_KEY}","identity-token-123")`);
  expect(html).toContain("https://maysaleba.com/watchlist?t=identity-token-123");
  expect(html).toContain("https://maysaleba.com/steam/games/1145360");
  expect(html).toContain("On Steam.");
  expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  expect(html).not.toContain("<script>alert(1)</script>");
});

test("subscribe rejects bad input before touching D1 and only accepts POST", async () => {
  const post = (body) =>
    onRequestPost({
      request: new Request("https://maysaleba.com/api/alerts/subscribe", { method: "POST", body }),
      env: { ALERTS_DB: untouchedDb },
    });

  let response = await post("{not json");
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ ok: false, error: "invalid_json" });

  response = await post(JSON.stringify({ email: "nope", platform: "switch", game: "hades-switch" }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ ok: false, error: "invalid_email" });

  response = await subscribeOther();
  expect(response.status).toBe(405);
  expect(response.headers.get("allow")).toBe("POST");
});

test("confirm rejects malformed tokens without touching D1 and is never cached", async () => {
  const response = await onRequestGet({
    request: new Request("https://maysaleba.com/api/alerts/confirm?t=short"),
    env: { ALERTS_DB: untouchedDb },
  });
  expect(response.status).toBe(400);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(await response.text()).toContain("no longer valid");

  const other = await confirmOther();
  expect(other.status).toBe(405);
  expect(other.headers.get("allow")).toBe("GET");
});
