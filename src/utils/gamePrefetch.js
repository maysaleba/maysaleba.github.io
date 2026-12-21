import { prefetchDatablitzEntry } from "../features/gameDetails/datablitz";
import { prefetchSwitchGame } from "./switchCatalog";
import { prefetchSteamGame } from "./steamCatalog";
import { prefetchPlaystationGame } from "./playstationCatalog";

// PlayStation slugs always end with their console tags (-ps4, -ps5, -ps4-ps5);
// those pages read the bundled PlayStation catalog and need no bucket fetch.
const PLAYSTATION_SLUG = /-(ps4|ps5)(?:-(?:ps4|ps5))?$/;

const requested = new Set();

function once(key, run) {
  if (requested.has(key)) return;
  requested.add(key);
  run();
}

// Warm the lazy details chunk and the bucket it will read so clicking a card
// does not wait for the chunk download before the data request can even start.
export function prefetchConsoleDetails(slug) {
  if (!slug) return;
  once(`console:${slug}`, () => {
    import("../GameDetailsPage").catch(() => {});
    prefetchDatablitzEntry(slug);
    if (PLAYSTATION_SLUG.test(String(slug))) prefetchPlaystationGame(slug);
    else prefetchSwitchGame(slug);
  });
}

export function prefetchSteamDetails(appid) {
  if (!appid) return;
  once(`steam:${appid}`, () => {
    import("../SteamDetailsPage").catch(() => {});
    prefetchSteamGame(appid);
  });
}

export function prefetchDetailChunks() {
  once("chunk:console", () => import("../GameDetailsPage").catch(() => {}));
  once("chunk:steam", () => import("../SteamDetailsPage").catch(() => {}));
}
