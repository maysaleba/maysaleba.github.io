const path = require("path");

// Deterministic fake watcher count for the dev server (no Functions / D1 locally).
function mockAlertCount(platform, game) {
  const text = `${platform}:${game}`;
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return 1 + (hash % 47);
}

// Sample watches the dev server pretends the browser already has. Visit these
// game pages with a msb_watch_token in localStorage to preview each state:
//   active  -> green "Watching" button + modal with Remove
//   pending -> "Confirm email" state
//   (any other game -> the "Create Alert" form)
const DEV_WATCHES = [
  {
    platform: "switch",
    game: "super-mario-odyssey-switch",
    title: "Super Mario Odyssey",
    image: "https://images.weserv.nl/?url=https%3A%2F%2Fwww.nintendo.com%2Feu%2Fmedia%2Fimages%2F11_square_images%2Fgames_18%2Fnintendo_switch_5%2FSQ_NSwitch_SuperMarioOdyssey_Alt01_image500w.jpg&w=240",
    status: "active",
  },
  {
    platform: "switch",
    game: "mario-kart-8-deluxe-switch",
    title: "Mario Kart 8 Deluxe",
    image: "https://images.weserv.nl/?url=https%3A%2F%2Fwww.nintendo.com%2Feu%2Fmedia%2Fimages%2F11_square_images%2Fgames_18%2Fnintendo_switch_5%2FSQ_NSwitch_MarioKart8Deluxe_image500w.jpg&w=240",
    status: "active",
  },
  {
    platform: "switch",
    game: "super-mario-bros-wonder-switch",
    title: "Super Mario Bros. Wonder",
    image: "https://images.weserv.nl/?url=https%3A%2F%2Fwww.nintendo.com%2Feu%2Fmedia%2Fimages%2F11_square_images%2Fgames_18%2Fnintendo_switch_5%2F1x1_NSwitch_SuperMarioBrosWonder_image500w.jpg&w=240",
    status: "pending",
  },
  {
    platform: "steam",
    game: "1145360",
    title: "Hades",
    image: "https://images.weserv.nl/?url=https%3A%2F%2Fshared.fastly.steamstatic.com%2Fstore_item_assets%2Fsteam%2Fapps%2F1145360%2Flibrary_600x900_2x.jpg&w=240&output=webp&q=70",
    status: "active",
  },
];

// CRA loads this middleware only for npm start. Never expose the SQLite directory.
module.exports = function setupProxy(app) {
  // Dev-only mock for the public price-alert watcher count (real endpoint:
  // functions/api/alerts/stats.js, served by Cloudflare Pages).
  app.get("/api/alerts/stats", (req, res) => {
    const platform = String(req.query.platform || "");
    const game = String(req.query.game || "");
    if (!platform || !game) {
      res.status(400).json({ ok: false, error: "invalid_request" });
      return;
    }
    res.set("Cache-Control", "no-store");
    res.json({ ok: true, count: mockAlertCount(platform, game), mock: true });
  });

  // Dev-only mock of the alert APIs (real: functions/api/alerts/*).
  app.get("/api/alerts/watches", (req, res) => {
    const auth = String(req.headers.authorization || "");
    if (!/^Bearer\s+\S+/.test(auth)) {
      res.status(401).json({ ok: false, error: "invalid_token" });
      return;
    }
    res.set("Cache-Control", "no-store");
    res.json({
      ok: true,
      email: "you@email.com",
      limit: 20,
      count: DEV_WATCHES.length,
      watches: DEV_WATCHES.map((w) => ({ ...w, createdAt: "2026-12-31T00:00:00.000Z" })),
      mock: true,
    });
  });

  app.post("/api/alerts/subscribe", (req, res) => {
    const auth = String(req.headers.authorization || "");
    if (/^Bearer\s+\S+/.test(auth)) {
      // Trusted-device path: the mock treats any watchlist token as confirmed.
      res.json({ ok: true, active: true, mock: true });
      return;
    }
    res.json({ ok: true, mock: true });
  });

  app.post("/api/alerts/unsubscribe", (req, res) => {
    res.json({ ok: true, removed: 1, mock: true });
  });

  // Magic-link sign-in: POST always answers generically; GET lands straight on
  // the mock watchlist with the dev token.
  app.post("/api/alerts/login", (req, res) => {
    res.json({ ok: true, mock: true });
  });

  app.get("/api/alerts/login", (req, res) => {
    res.redirect("/watchlist?t=dev-token-1234567890abcdef");
  });

  app.post("/api/alerts/logout", (req, res) => {
    res.json({ ok: true, revoked: 1, mock: true });
  });
  const steamRoot = path.resolve(__dirname, "../../steam-catalog/output/steam-data");
  app.get(/\/steam-data\/(first|catalog|home|meta|lows|popular-\d+|new-discounts-\d+|\d{1,3})\.json\.gz$/, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(req.params[0] + ".json.gz", { root: steamRoot });
  });

  const switchRoot = path.resolve(__dirname, "../../switch-catalog/output/switch-data");
  app.get(/\/switch-data\/(first|catalog-all|catalog|home|status|meta|(?:switch2-)?(?:popular(?:-all)?|new-discounts)-\d+|\d{1,3})\.json\.gz$/, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(req.params[0] + ".json.gz", { root: switchRoot });
  });

  const playstationRoot = path.resolve(__dirname, "../../playstation-catalog/output/playstation-data");
  app.get(/\/playstation-data\/(first|catalog|home|status|meta|(?:ps5-)?(?:popular|new-discounts)-\d+|\d{1,3})\.json\.gz$/, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(req.params[0] + ".json.gz", { root: playstationRoot });
  });
};
