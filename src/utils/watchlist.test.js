/* global globalThis */
import {
  WATCHLIST_LIMIT,
  WATCHLIST_STORAGE_KEY,
  addToLocalWatchlist,
  clearLocalWatchlist,
  enrollLocalWatchInAlerts,
  importServerWatchlist,
  initLocalWatchlist,
  isInLocalWatchlist,
  localWatchKey,
  readLocalWatchlist,
  registerWatchlistAlerts,
  removeFromLocalWatchlist,
  toggleLocalWatch,
  toggleWatchWithAlerts,
  unenrollWatchFromAlerts,
} from "./watchlist";
import {
  clearAllPendingAlerts,
  clearSubscriberEmail,
  clearWatchToken,
  readAnyPendingAlert,
  readPendingEmail,
  saveSubscriberEmail,
  saveWatchToken,
} from "./priceAlerts";

const originalFetch = globalThis.fetch;

function seedList(count) {
  window.localStorage.removeItem(WATCHLIST_STORAGE_KEY);
  for (let index = 0; index < count; index += 1) {
    addToLocalWatchlist({
      platform: "switch",
      game: `game-${index}-switch`,
      title: `Game ${index}`,
      addedAt: 1000 + index,
    });
  }
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearWatchToken();
  clearSubscriberEmail();
  clearAllPendingAlerts();
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ ok: true }),
  }));
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  window.localStorage.clear();
  window.sessionStorage.clear();
});

test("games can be added and removed without an account or email", () => {
  expect(readLocalWatchlist()).toEqual([]);

  const added = addToLocalWatchlist({
    platform: "Switch",
    game: "Hades-Switch",
    title: "Hades",
    image: "https://example.com/hades.jpg",
  });
  expect(added.ok).toBe(true);
  expect(added.added).toBe(true);
  expect(isInLocalWatchlist("switch", "hades-switch")).toBe(true);

  const list = readLocalWatchlist();
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({
    platform: "switch",
    game: "hades-switch",
    title: "Hades",
    image: "https://example.com/hades.jpg",
  });
  expect(typeof list[0].addedAt).toBe("number");

  const removed = removeFromLocalWatchlist("switch", "hades-switch");
  expect(removed).toMatchObject({ ok: true, removed: true, count: 0 });
  expect(readLocalWatchlist()).toEqual([]);
});

test("adding the same game twice is a no-op", () => {
  addToLocalWatchlist({ platform: "steam", game: "1145360", title: "Hades" });
  const again = addToLocalWatchlist({ platform: "steam", game: "1145360", title: "Hades" });
  expect(again).toMatchObject({ ok: true, added: false, count: 1 });
  expect(readLocalWatchlist()).toHaveLength(1);
});

test("the watchlist stops at the 20-game limit", () => {
  seedList(WATCHLIST_LIMIT);
  expect(readLocalWatchlist()).toHaveLength(WATCHLIST_LIMIT);
  const overflow = addToLocalWatchlist({
    platform: "switch",
    game: "one-too-many-switch",
    title: "One too many",
  });
  expect(overflow).toEqual({
    ok: false,
    error: "watch_limit_reached",
    limit: WATCHLIST_LIMIT,
  });
  expect(readLocalWatchlist()).toHaveLength(WATCHLIST_LIMIT);
});

test("invalid games are rejected and broken storage falls back to empty", () => {
  expect(addToLocalWatchlist({ platform: "xbox", game: "hades" })).toEqual({
    ok: false,
    error: "invalid_game",
  });
  expect(addToLocalWatchlist({ platform: "steam", game: "not-an-appid" })).toEqual({
    ok: false,
    error: "invalid_game",
  });
  window.localStorage.setItem(WATCHLIST_STORAGE_KEY, "{not json");
  expect(readLocalWatchlist()).toEqual([]);
});

test("toggle adds then removes the game and reports the new state", () => {
  const first = toggleLocalWatch({ platform: "playstation", game: "bloodborne-ps4", title: "Bloodborne" });
  expect(first.ok).toBe(true);
  expect(first.watched).toBe(true);
  expect(isInLocalWatchlist("playstation", "bloodborne-ps4")).toBe(true);

  const second = toggleLocalWatch({ platform: "playstation", game: "bloodborne-ps4", title: "Bloodborne" });
  expect(second.ok).toBe(true);
  expect(second.watched).toBe(false);
  expect(readLocalWatchlist()).toEqual([]);
});

test("watch keys are lowercase platform:game pairs", () => {
  expect(localWatchKey("Switch", "Hades-Switch")).toBe("switch:hades-switch");
  expect(localWatchKey("steam", "1145360")).toBe("steam:1145360");
});

test("clearLocalWatchlist empties the list and unsubscribes all server watches when subscribed", async () => {
  seedList(3);
  saveWatchToken("dev-token-1234567890abcdef");
  globalThis.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));

  const result = await clearLocalWatchlist();
  expect(result).toEqual({ ok: true, removed: 3 });
  expect(readLocalWatchlist()).toEqual([]);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(globalThis.fetch.mock.calls[0][0]).toBe("/api/alerts/unsubscribe");
  expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body)).toEqual({ all: true });
});

test("clearLocalWatchlist without a token makes no network call", async () => {
  seedList(2);
  const result = await clearLocalWatchlist();
  expect(result).toEqual({ ok: true, removed: 2 });
  expect(readLocalWatchlist()).toEqual([]);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("toggleWatchWithAlerts adds and removes locally without network when unsubscribed", async () => {
  const added = await toggleWatchWithAlerts({
    platform: "switch",
    game: "hades-switch",
    title: "Hades",
  });
  expect(added).toMatchObject({ ok: true, watched: true, added: true, count: 1 });
  expect(isInLocalWatchlist("switch", "hades-switch")).toBe(true);

  const removed = await toggleWatchWithAlerts({
    platform: "switch",
    game: "hades-switch",
    title: "Hades",
  });
  expect(removed).toEqual({ ok: true, watched: false });
  expect(readLocalWatchlist()).toEqual([]);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("toggleWatchWithAlerts enrolls and unenrolls on a subscribed device", async () => {
  saveWatchToken("dev-token-1234567890abcdef");
  saveSubscriberEmail("player@example.com");
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ ok: true, active: true }),
  }));

  const added = await toggleWatchWithAlerts({
    platform: "steam",
    game: "1145360",
    title: "Hades",
  });
  expect(added).toMatchObject({ ok: true, watched: true });
  expect(globalThis.fetch.mock.calls[0][0]).toBe("/api/alerts/subscribe");

  const removed = await toggleWatchWithAlerts({
    platform: "steam",
    game: "1145360",
    title: "Hades",
  });
  expect(removed).toEqual({ ok: true, watched: false });
  expect(globalThis.fetch.mock.calls[1][0]).toBe("/api/alerts/unsubscribe");
  expect(readLocalWatchlist()).toEqual([]);
});

test("toggleWatchWithAlerts reports the limit without changing the list", async () => {
  seedList(WATCHLIST_LIMIT);
  const result = await toggleWatchWithAlerts({
    platform: "switch",
    game: "one-too-many-switch",
    title: "One too many",
  });
  expect(result).toEqual({
    ok: false,
    error: "watch_limit_reached",
    limit: WATCHLIST_LIMIT,
    watched: false,
  });
  expect(readLocalWatchlist()).toHaveLength(WATCHLIST_LIMIT);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("toggleWatchWithAlerts rejects an entry without platform or game", async () => {
  expect(await toggleWatchWithAlerts({})).toEqual({
    ok: false,
    error: "invalid_game",
    watched: false,
  });
});

test("adding a game without a subscription stays local (no network call)", async () => {
  const result = await enrollLocalWatchInAlerts({
    platform: "switch",
    game: "hades-switch",
    title: "Hades",
  });
  expect(result).toEqual({ ok: true, enrolled: false });
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("adding a game on a subscribed device enrolls it as an alert watch", async () => {
  saveWatchToken("dev-token-1234567890abcdef");
  saveSubscriberEmail("player@example.com");
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ ok: true, active: true }),
  }));

  const result = await enrollLocalWatchInAlerts({
    platform: "switch",
    game: "hades-switch",
    title: "Hades",
  });
  expect(result).toMatchObject({ ok: true, enrolled: true, active: true });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  const [url, init] = globalThis.fetch.mock.calls[0];
  expect(url).toBe("/api/alerts/subscribe");
  expect(JSON.parse(init.body)).toMatchObject({
    email: "player@example.com",
    platform: "switch",
    game: "hades-switch",
  });
});

test("adding a game while a confirmation is pending queues it under the same email", async () => {
  window.sessionStorage.setItem("msb_price_alert_pending_email", "player@example.com");

  const result = await enrollLocalWatchInAlerts({
    platform: "steam",
    game: "1145360",
    title: "Hades",
  });
  expect(result).toMatchObject({ ok: true, enrolled: true });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body).email).toBe("player@example.com");
});

test("removing without a token does not call the server", async () => {
  const result = await unenrollWatchFromAlerts("switch", "hades-switch");
  expect(result).toEqual({ ok: true, removed: false });
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("registering from the watchlist queues pending alerts for every game", async () => {
  seedList(3);
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ ok: true }),
  }));

  const result = await registerWatchlistAlerts("  Player@Example.COM ", readLocalWatchlist());
  expect(result).toEqual({ ok: true, active: false });
  expect(globalThis.fetch).toHaveBeenCalledTimes(3);
  expect(globalThis.fetch.mock.calls.map(([, init]) => JSON.parse(init.body).email)).toEqual([
    "player@example.com",
    "player@example.com",
    "player@example.com",
  ]);

  // Masked pending email is shown on the page; the real one stays in session.
  expect(readAnyPendingAlert()?.email).toBe("p***@example.com");
  expect(readPendingEmail()).toBe("player@example.com");
});

test("registering on a trusted device activates every game immediately", async () => {
  seedList(2);
  saveWatchToken("dev-token-1234567890abcdef");
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ ok: true, active: true }),
  }));

  const result = await registerWatchlistAlerts("player@example.com", readLocalWatchlist());
  expect(result).toEqual({ ok: true, active: true });
  expect(readAnyPendingAlert()).toBeNull();
});

test("registering rejects bad email and an empty list without calling the server", async () => {
  seedList(1);
  expect(await registerWatchlistAlerts("not-an-email", readLocalWatchlist())).toEqual({
    ok: false,
    error: "invalid_email",
  });
  expect(await registerWatchlistAlerts("player@example.com", [])).toEqual({
    ok: false,
    error: "empty_watchlist",
  });
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("legacy server watches are imported into the local list once", async () => {
  saveWatchToken("dev-token-1234567890abcdef");
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      email: "player@example.com",
      limit: 20,
      count: 2,
      watches: [
        { platform: "switch", game: "hades-switch", title: "Hades", image: "https://example.com/hades.jpg", status: "active" },
        { platform: "steam", game: "1145360", title: "Hades", image: null, status: "active" },
      ],
    }),
  }));

  const merged = await initLocalWatchlist();
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(merged).toHaveLength(2);
  expect(merged.map((item) => localWatchKey(item.platform, item.game)).sort()).toEqual([
    "steam:1145360",
    "switch:hades-switch",
  ]);

  // Second visit does not import again.
  await initLocalWatchlist();
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

test("a device without a token skips the legacy import", async () => {
  const merged = await initLocalWatchlist();
  expect(merged).toEqual([]);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test("a device that signs in later still imports the server watchlist", async () => {
  // First visit: no token yet — no import, and the run-once flag stays unset.
  await initLocalWatchlist();
  expect(globalThis.fetch).not.toHaveBeenCalled();

  // Later the magic link signs the device in: now the import runs.
  saveWatchToken("dev-token-1234567890abcdef");
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      email: "player@example.com",
      limit: 20,
      count: 1,
      watches: [
        { platform: "switch", game: "hades-switch", title: "Hades", image: null, status: "active" },
      ],
    }),
  }));

  const merged = await initLocalWatchlist();
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(merged.map((item) => localWatchKey(item.platform, item.game))).toEqual(["switch:hades-switch"]);
});

test("importServerWatchlist merges the server watches with local games", async () => {
  saveWatchToken("dev-token-1234567890abcdef");
  addToLocalWatchlist({ platform: "steam", game: "1145360", title: "Hades" });
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      ok: true,
      email: "player@example.com",
      limit: 20,
      count: 2,
      watches: [
        { platform: "steam", game: "1145360", title: "Hades", image: null, status: "active" },
        { platform: "switch", game: "hades-switch", title: "Hades", image: null, status: "active" },
      ],
    }),
  }));

  const merged = await importServerWatchlist();
  expect(merged.map((item) => localWatchKey(item.platform, item.game))).toEqual([
    "steam:1145360",
    "switch:hades-switch",
  ]);
});

test("importServerWatchlist respects the 20-game limit and ignores missing tokens", async () => {
  const watches = Array.from({ length: 25 }, (_, index) => ({
    platform: "switch",
    game: `game-${index}-switch`,
    title: `Game ${index}`,
    status: "active",
  }));
  saveWatchToken("dev-token-1234567890abcdef");
  globalThis.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ ok: true, email: "player@example.com", limit: 20, count: 25, watches }),
  }));

  const merged = await importServerWatchlist();
  expect(merged).toHaveLength(WATCHLIST_LIMIT);

  clearWatchToken();
  globalThis.fetch = jest.fn();
  await importServerWatchlist();
  expect(globalThis.fetch).not.toHaveBeenCalled();
});
