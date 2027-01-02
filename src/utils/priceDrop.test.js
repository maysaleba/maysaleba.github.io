/**
 * @jest-environment node
 */
/* global globalThis */
import { webcrypto } from "crypto";
import nodeFetch from "node-fetch";
import {
  buildAlertEmail,
  buildPriceEmailData,
  consoleLowStatus,
  diffOnSaleState,
  extractOnSaleItems,
  shouldAlertWatch,
} from "../../functions/_shared/priceDrop.js";
import { onRequestGet as actionGet, onRequestPost as actionPost, onRequest as actionOther } from "../../functions/api/alerts/action.js";
import { onRequestPost as runPost, onRequest as runOther } from "../../functions/api/alerts/run.js";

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

const RATES = { PHP: 60, USD: 1, CAD: 2, AUD: 3, BRL: 5, JPY: 150, IDR: 15000 };

function createFakeDb() {
  const actionTokens = new Map();
  const watches = [];
  let nextWatchId = 1;
  let identityCount = 0;
  let subscriberConfirmed = false;

  function execute(sql, params) {
    const text = String(sql).replace(/\s+/g, " ").trim();
    if (text.startsWith("INSERT INTO action_tokens")) {
      actionTokens.set(params[1], {
        subscriber_id: params[0],
        token_hash: params[1],
        purpose: params[2],
        platform: params[3],
        game_key: params[4],
        expires_at: params[5],
        used_at: null,
      });
      return { meta: { changes: 1 } };
    }
    if (text.startsWith("SELECT subscriber_id, purpose, platform, game_key, expires_at, used_at FROM action_tokens")) {
      const row = actionTokens.get(params[0]);
      return { results: row ? [row] : [] };
    }
    if (text.startsWith("UPDATE action_tokens SET used_at")) {
      const row = actionTokens.get(params[1]);
      const matches = row && row.used_at == null && row.expires_at > params[0];
      if (!matches) return { results: [] };
      row.used_at = params[0];
      return {
        results: [
          {
            subscriber_id: row.subscriber_id,
            purpose: row.purpose,
            platform: row.platform,
            game_key: row.game_key,
          },
        ],
      };
    }
    if (text.includes("UPDATE subscribers SET confirmed_at")) {
      subscriberConfirmed = true;
      return { meta: { changes: 1 } };
    }
    if (text.startsWith("INSERT INTO identity_tokens")) {
      identityCount += 1;
      return { meta: { changes: 1 } };
    }
    if (text.startsWith("SELECT title FROM watches")) {
      const watch = watches.find(
        (w) =>
          w.subscriber_id === params[0] &&
          w.platform === params[1] &&
          w.game_key === params[2] &&
          (w.status === "pending" || w.status === "active")
      );
      return { results: watch ? [{ title: watch.title }] : [] };
    }
    if (text.startsWith("SELECT COUNT(*) AS total FROM watches")) {
      const total = watches.filter(
        (w) => w.subscriber_id === params[0] && (w.status === "pending" || w.status === "active")
      ).length;
      return { results: [{ total }] };
    }
    if (text.startsWith("UPDATE watches") && text.includes("RETURNING title")) {
      const removed = watches.filter(
        (w) =>
          w.subscriber_id === params[1] &&
          w.platform === params[2] &&
          w.game_key === params[3] &&
          (w.status === "pending" || w.status === "active")
      );
      removed.forEach((w) => {
        w.status = "removed";
      });
      return { results: removed.map((w) => ({ title: w.title })) };
    }
    if (text.startsWith("UPDATE watches") && !text.includes("RETURNING")) {
      const removed = watches.filter(
        (w) => w.subscriber_id === params[1] && (w.status === "pending" || w.status === "active")
      );
      removed.forEach((w) => {
        w.status = "removed";
      });
      return { meta: { changes: removed.length } };
    }
    throw new Error(`fake db: unhandled SQL: ${text}`);
  }

  function statement(sql, params = []) {
    return {
      bind(...next) {
        return statement(sql, next);
      },
      async run() {
        return execute(sql, params);
      },
      async all() {
        return execute(sql, params);
      },
      async first() {
        const result = execute(sql, params);
        return result.results?.[0] || null;
      },
    };
  }

  return {
    prepare(sql) {
      return statement(sql);
    },
    async batch(statements) {
      return Promise.all(statements.map((s) => s.run()));
    },
    // test helpers
    _watches: watches,
    _actionTokens: actionTokens,
    _identityCount: () => identityCount,
    _subscriberConfirmed: () => subscriberConfirmed,
    _addWatch(watch) {
      const row = { id: nextWatchId++, status: "active", ...watch };
      watches.push(row);
      return row;
    },
    _seedActionToken(hash, row) {
      actionTokens.set(hash, {
        subscriber_id: 1,
        purpose: "manage",
        platform: null,
        game_key: null,
        expires_at: "2099-01-01T00:00:00.000Z",
        used_at: null,
        ...row,
        token_hash: hash,
      });
    },
  };
}

test("console on-sale extraction skips zero-date cards and keeps the catalog row", () => {
  const catalog = [
    { Slug: "hades-switch", SaleStarted: "2026-12-24", Title: "Hades" },
    { Slug: "odyssey-switch", SaleStarted: "0000-00-00", Title: "Odyssey" },
    { Slug: "hades-switch", SaleStarted: "2026-12-24", Title: "dupe" },
  ];
  const { items, byKey } = extractOnSaleItems("switch", catalog);
  expect(items).toEqual([{ key: "hades-switch", saleStarted: "2026-12-24" }]);
  expect(byKey.get("hades-switch").Title).toBe("Hades");
});

test("steam on-sale extraction only keeps rows with a PH final price", () => {
  const catalog = [
    { appid: "10", final_price_php: 100, sale_started: "2026-12-18T00:00:00+08:00" },
    { appid: "11", final_price_php: null, sale_started: null },
  ];
  const { items } = extractOnSaleItems("steam", catalog);
  expect(items).toEqual([{ key: "10", saleStarted: "2026-12-18T00:00:00+08:00" }]);
});

test("the diff reports newly started, still-running, changed and ended sales", () => {
  const previous = [
    { game_key: "a", sale_started: "2026-12-01" },
    { game_key: "b", sale_started: "2026-12-01" },
    { game_key: "c", sale_started: "2026-12-01" },
  ];
  const current = [
    { key: "a", saleStarted: "2026-12-01" }, // still the same sale
    { key: "b", saleStarted: "2026-12-20" }, // ended and restarted between runs
    { key: "d", saleStarted: "2026-12-21" }, // brand new
  ];
  const diff = diffOnSaleState(previous, current);
  expect(diff.started).toEqual([
    { key: "b", saleStarted: "2026-12-20" },
    { key: "d", saleStarted: "2026-12-21" },
  ]);
  expect(diff.ended).toEqual(["c"]);
});

test("watches created before the sale alert; same-day or later ones do not", () => {
  // 2026-12-24 01:00 Manila is still 2026-12-23 in UTC.
  const beforeSale = "2026-12-23T10:00:00.000Z";
  const afterSale = "2026-12-24T05:00:00.000Z";
  expect(shouldAlertWatch({ platform: "switch", saleStarted: "2026-12-24", watchCreatedAt: beforeSale })).toBe(true);
  expect(shouldAlertWatch({ platform: "switch", saleStarted: "2026-12-24", watchCreatedAt: "2026-12-23T16:30:00.000Z" })).toBe(false);
  expect(shouldAlertWatch({ platform: "switch", saleStarted: "2026-12-24", watchCreatedAt: afterSale })).toBe(false);

  const saleStart = "2026-12-18T22:11:14+08:00";
  expect(
    shouldAlertWatch({ platform: "steam", saleStarted: saleStart, watchCreatedAt: "2026-12-17T00:00:00Z" })
  ).toBe(true);
  expect(
    shouldAlertWatch({ platform: "steam", saleStarted: saleStart, watchCreatedAt: "2026-12-19T00:00:00Z" })
  ).toBe(false);
});

test("console low status prefers a new low anywhere, else the cheapest region", () => {
  const card = { SalePrice: "6.24", RegularPrices: { BR: "92.46" }, BrazilPrice: "23.11" };
  expect(consoleLowStatus(card, { BR: "new_low", JP: "not_low" }, RATES)).toBe("new_low");
  expect(consoleLowStatus(card, { BR: "matches_low", JP: "new_low" }, RATES)).toBe("new_low");
  expect(consoleLowStatus(card, { JP: "matches_low" }, RATES)).toBeNull();
  expect(consoleLowStatus(card, { BR: "matches_low" }, RATES)).toBe("matches_low");
});

test("price data for a Switch card uses the cheapest region and its discount", () => {
  const card = {
    Slug: "hades-switch",
    Title: "Hades",
    Image: "https://example.com/hades.png",
    SalePrice: "6.24",
    RegularPrices: { BR: "92.46" },
    BrazilPrice: "23.11",
    PercentOff: "75%",
  };
  const price = buildPriceEmailData("switch", card, RATES, { BR: "new_low" });
  expect(price.title).toBe("Hades");
  expect(price.pricePhp).toBe(278); // 23.11 BRL * 60/5 = 277.32 -> ceil
  expect(price.regularPhp).toBe(1110); // 92.46 BRL * 12 = 1109.52 -> ceil
  expect(price.discountPercent).toBe(75);
  expect(price.lowStatus).toBe("new_low");
});

test("price data for Steam reads the PH price and low badge directly", () => {
  const price = buildPriceEmailData("steam", {
    appid: "4080220",
    title: "EA SPORTS FC 27",
    image_url: "https://example.com/fc.jpg",
    discount: 60,
    original_price: "₱3,499.00",
    final_price_php: 1399.6,
    low_status: "new_low",
  });
  expect(price).toMatchObject({
    title: "EA SPORTS FC 27",
    pricePhp: 1400,
    regularPhp: 3499,
    discountPercent: 60,
    lowStatus: "new_low",
    image: "https://example.com/fc.jpg",
  });
});

test("price data without exchange rates keeps the title and low badge only", () => {
  const price = buildPriceEmailData(
    "playstation",
    { Slug: "x-ps5", Title: "X", Image: "https://example.com/x.png", usPrice: "40", PercentOff: "50%" },
    null,
    null
  );
  expect(price).toMatchObject({ pricePhp: null, regularPhp: null, discountPercent: null, title: "X" });
});

test("alert email carries the price, low badge, UTM view link and action links", () => {
  const mail = buildAlertEmail({
    origin: "https://maysaleba.com",
    platform: "switch",
    gameKey: "hades-switch",
    title: "Hades <b>",
    image: "https://example.com/hades.png",
    pricePhp: 166,
    regularPhp: 665,
    discountPercent: 75,
    lowStatus: "new_low",
    manageUrl: "https://maysaleba.com/api/alerts/action?t=manage123",
    unsubscribeGameUrl: "https://maysaleba.com/api/alerts/action?t=game123",
    unsubscribeAllUrl: "https://maysaleba.com/api/alerts/action?t=all123",
  });
  expect(mail.subject).toBe("Hades <b> is ₱166 — new all-time low on Switch");
  expect(mail.html).toContain("Hades &lt;b&gt; just hit a new low");
  expect(mail.html).toContain("was ₱665");
  expect(mail.html).toContain("−75%");
  expect(mail.html).toContain("&#8369;166");
  expect(mail.html).toContain("https://maysaleba.com/games/hades-switch?utm_source=price-alert");
  expect(mail.html).toContain("https://maysaleba.com/api/alerts/action?t=manage123");
  expect(mail.html).toContain("https://maysaleba.com/api/alerts/action?t=game123");
  expect(mail.html).toContain("https://maysaleba.com/api/alerts/action?t=all123");
  expect(mail.text).toContain("Unsubscribe from this game: https://maysaleba.com/api/alerts/action?t=game123");
  expect(mail.text).toContain("Now ₱166");
});

test("alert email wording changes for low matches and plain sales", () => {
  const base = {
    origin: "https://maysaleba.com",
    platform: "steam",
    gameKey: "10",
    title: "Game",
    manageUrl: "m",
    unsubscribeGameUrl: "g",
    unsubscribeAllUrl: "a",
  };
  expect(buildAlertEmail({ ...base, lowStatus: "matches_low" }).subject).toBe(
    "Game is now at its all-time low on Steam"
  );
  expect(buildAlertEmail({ ...base, lowStatus: "new_low", pricePhp: 50 }).subject).toBe(
    "Game is ₱50 — new all-time low on Steam"
  );
  expect(buildAlertEmail({ ...base }).subject).toBe("Game is on sale on Steam");
});

test("manage links sign the device in once, then expire", async () => {
  const db = createFakeDb();
  const env = { ALERTS_DB: db };
  // The handler hashes the raw token, so seed by computing the hash the same way.
  const { sha256Hex } = await import("../../functions/_shared/alerts.js");
  const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-";
  const hash = await sha256Hex(token);
  db._seedActionToken(hash, { purpose: "manage" });

  const first = await actionGet({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`),
    env,
  });
  expect(first.status).toBe(302);
  expect(first.headers.get("location")).toMatch(/^\/watchlist\?t=/);
  expect(first.headers.get("cache-control")).toBe("no-store");
  expect(db._identityCount()).toBe(1);
  expect(db._subscriberConfirmed()).toBe(true);

  const second = await actionGet({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`),
    env,
  });
  expect(second.status).toBe(400);
  expect(await second.text()).toContain("no longer valid");
});

test("unsubscribe links only ask on GET and remove on POST", async () => {
  const db = createFakeDb();
  const env = { ALERTS_DB: db };
  db._addWatch({ subscriber_id: 1, platform: "switch", game_key: "hades-switch", title: "Hades" });
  db._addWatch({ subscriber_id: 1, platform: "steam", game_key: "10", title: "Other" });

  const { issueActionToken } = await import("../../functions/_shared/priceDrop.js");
  const token = await issueActionToken(db, {
    subscriberId: 1,
    purpose: "unsubscribe_watch",
    platform: "switch",
    gameKey: "hades-switch",
  });

  const confirm = await actionGet({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`),
    env,
  });
  expect(confirm.status).toBe(200);
  const confirmHtml = await confirm.text();
  expect(confirmHtml).toContain("Stop watching Hades?");
  expect(confirmHtml).toContain(`method="POST"`);
  // Prefetching the link must not have removed anything.
  expect(db._watches.every((w) => w.status === "active")).toBe(true);

  const posted = await actionPost({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "",
    }),
    env,
  });
  expect(posted.status).toBe(200);
  expect(await posted.text()).toContain("Unsubscribed from Hades");
  expect(db._watches.filter((w) => w.status === "removed")).toHaveLength(1);
  expect(db._watches.find((w) => w.game_key === "10").status).toBe("active");

  const reused = await actionPost({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`, { method: "POST" }),
    env,
  });
  expect(reused.status).toBe(400);
});

test("unsubscribe-all links remove every live watch of that subscriber", async () => {
  const db = createFakeDb();
  const env = { ALERTS_DB: db };
  db._addWatch({ subscriber_id: 1, platform: "switch", game_key: "a", title: "A" });
  db._addWatch({ subscriber_id: 1, platform: "steam", game_key: "b", title: "B" });
  db._addWatch({ subscriber_id: 2, platform: "switch", game_key: "c", title: "C" });

  const { issueActionToken } = await import("../../functions/_shared/priceDrop.js");
  const token = await issueActionToken(db, { subscriberId: 1, purpose: "unsubscribe_all" });

  const confirm = await actionGet({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`),
    env,
  });
  expect(await confirm.text()).toContain("Turn off all price alerts?");

  const posted = await actionPost({
    request: new Request(`https://maysaleba.com/api/alerts/action?t=${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    }),
    env,
  });
  expect(posted.status).toBe(200);
  expect(await posted.text()).toContain("unsubscribed from all price alerts");
  expect(db._watches.filter((w) => w.subscriber_id === 1 && w.status === "removed")).toHaveLength(2);
  expect(db._watches.find((w) => w.subscriber_id === 2).status).toBe("active");
});

test("action links reject malformed tokens and non-GET/POST methods", async () => {
  const untouchedDb = {
    prepare() {
      throw new Error("D1 should not be queried for rejected input");
    },
  };
  const bad = await actionGet({
    request: new Request("https://maysaleba.com/api/alerts/action?t=short"),
    env: { ALERTS_DB: untouchedDb },
  });
  expect(bad.status).toBe(400);
  expect(bad.headers.get("referrer-policy")).toBe("no-referrer");

  const other = await actionOther();
  expect(other.status).toBe(405);
  expect(other.headers.get("allow")).toBe("GET, POST");
});

test("the daily run requires the configured secret and POST", async () => {
  const response = await runPost({
    request: new Request("https://maysaleba.com/api/alerts/run", {
      method: "POST",
      headers: { Authorization: "Bearer wrong" },
    }),
    env: { ALERT_RUN_SECRET: "correct-secret", ALERTS_DB: {} },
  });
  expect(response.status).toBe(401);

  const unconfigured = await runPost({
    request: new Request("https://maysaleba.com/api/alerts/run", { method: "POST" }),
    env: {},
  });
  expect(unconfigured.status).toBe(503);

  const other = await runOther();
  expect(other.status).toBe(405);
  expect(other.headers.get("allow")).toBe("POST");
});
