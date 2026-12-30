import {
  currentGameContent,
  isMetaPixelEnabled,
  storeForHost,
  trackOutboundClick,
  trackPageView,
  trackViewContent,
} from "./metaPixel";

test("storeForHost recognises the purchase destinations and ignores others", () => {
  expect(storeForHost("www.eneba.com")).toMatchObject({ store: "eneba", affiliate: true });
  expect(storeForHost("ecommerce.datablitz.com.ph")).toMatchObject({ store: "datablitz" });
  expect(storeForHost("www.nintendo.com")).toMatchObject({ store: "nintendo" });
  expect(storeForHost("store.playstation.com")).toMatchObject({ store: "playstation" });
  expect(storeForHost("store.steampowered.com")).toMatchObject({ store: "steam" });
  expect(storeForHost("www.metacritic.com")).toBeNull();
  expect(storeForHost("howlongtobeat.com")).toBeNull();
  expect(storeForHost("")).toBeNull();
});

test("currentGameContent reads the game slug or Steam appid from the path", () => {
  window.history.pushState({}, "", "/games/hades-switch");
  expect(currentGameContent()).toEqual({ contentId: "hades-switch" });

  window.history.pushState({}, "", "/steam/games/1145360");
  expect(currentGameContent()).toEqual({ contentId: "steam-1145360", platform: "Steam" });

  window.history.pushState({}, "", "/switch");
  expect(currentGameContent()).toEqual({});
});

test("tracking is a no-op when no pixel id is configured", () => {
  expect(isMetaPixelEnabled()).toBe(false);
  // Nothing to throw and no fbq stub created for the unconfigured build.
  trackPageView();
  trackViewContent({ contentId: "hades-switch", contentName: "Hades", value: 166 });
  trackOutboundClick({ store: "eneba", affiliate: true, contentId: "hades-switch" });
  expect(window.fbq).toBeUndefined();
});
