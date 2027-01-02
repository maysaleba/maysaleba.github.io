# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.\
You will also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn’t feel obligated to use this feature. However we understand that this tool wouldn’t be useful if you couldn’t customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)

## Steam website data

The website consumes compressed JSON from the independent steam-catalog project.
Production defaults to /steam-catalog/steam-data on the website domain. For
a different host set the GitHub Actions repository variable REACT_APP_STEAM_DATA_URL
to the published directory including /steam-data before building. Other origins
must permit cross-origin GET requests. Deploy the React app once after changing
that setting. Subsequent data-only updates are published by steam-catalog.

For local development put steam-catalog next to the website and run its
buildWebsite.py. Restart npm start after installing the new src/setupProxy.js.
The development server serves only the generated files from the sibling
output/steam-data directory. Alternatively set REACT_APP_STEAM_DATA_URL in
.env.local to test a published snapshot. No data files belong in public/steam-data.

The grid reads first.json.gz and catalog.json.gz. Details use App ID modulo
512. Keep the bucket count and preview size in sync with steam-catalog.

## SEO

`scripts/buildSitemap.js` runs in `prebuild`. It fetches the live
`catalog.json.gz` from the switch, playstation, and steam data roots and writes
a generated sitemap index to `public/sitemap.xml`:

- `sitemap-static.xml` — the static routes
- `sitemap-switch.xml` / `sitemap-playstation.xml` — on-sale `/games/:slug`
- `sitemap-steam-1.xml` / `sitemap-steam-2.xml` — on-sale `/steam/games/:appid`

No-deal pages are bucket-only and stay out of the sitemap. The generated files
are gitignored; a failed fetch only drops that platform's URLs and still leaves
a valid sitemap.

Detail pages set `<meta name="robots">` from deal state: on-sale pages are
`index,follow`, no-deal pages are `noindex,follow` so old/shared links keep
working without adding thin pages to the index.

List pagination renders real `<a href>` links (`GameGrid.js` +
`buildCatalogQuery`) that carry the active filters, so crawlers can follow page
2, 3, ... instead of only seeing buttons.

## Meta Pixel + Conversions API

The site fires Meta events from `src/utils/metaPixel.js` and forwards a
server-side copy to the Conversions API through `functions/api/fb-capi.js`
(same `event_id` for both, so Meta deduplicates the pair).

Events:

- `PageView` — browser only, on every route change (`MetaRouteTracker` in
  `App.js`; the app is a SPA so the browser never reloads).
- `ViewContent` — browser + CAPI, once per game on `/games/:slug` and
  `/steam/games/:appid`, with `content_ids`, `content_name`, `platform`,
  `value` (the cheapest PHP price the page shows) and `currency: PHP`.
- `OutboundClick` — browser + CAPI, on purchase links to Eneba, Nintendo,
  PlayStation, Steam, DataBlitz, Shopee, Lazada or SEAGM (a capture-phase
  listener, so it survives the navigation the click starts).
- `Lead` — browser + CAPI, on Eneba/affiliate gift-card clicks.

Configuration:

The dataset id `1481865003572647` is public (it is in the page source), so it
is the production default in both `src/utils/metaPixel.js` and
`functions/api/fb-capi.js`. Local dev (`npm start`) stays silent — the default
only applies to production builds. Both env vars remain as overrides.

| Name | Where | What |
|---|---|---|
| `FB_CAPI_TOKEN` | Cloudflare Pages secret (maysaleba project) | System-user token with `ads_management` (dataset token) for the Conversions API. **Required** for the server-side copy; never put this in the repo or the GitHub workflows. |
| `FB_PIXEL_ID` | Cloudflare Pages env var | Override for the dataset id the CAPI endpoint posts to. Optional — defaults to the public id above. |
| `FB_PIXEL_ID` | GitHub repo variable | Passed to the builds as `REACT_APP_FB_PIXEL_ID` by `deploy-cloudflare.yml`, `deploy-cloudflare-staging.yml` and `deploy.yml`. Optional override for the browser pixel id. |

Without `FB_CAPI_TOKEN` the endpoint answers `204` and drops the event, so local
`wrangler pages dev` runs keep working unconfigured (the browser pixel still
fires). `public/_routes.json` lists `/api/*` so Pages routes the endpoint to
the Function. `OutboundClick` is a custom event (`trackCustom`); the rest are
standard Meta events.

## Price alerts (D1)

Double opt-in, email-only price-drop alerts. Backend: D1 schema plus the
subscribe/confirm/watches/unsubscribe/stats endpoints (`functions/api/alerts/`),
and the daily on-sale diff + alert email (`POST /api/alerts/run`, triggered by
`.github/workflows/price-alerts.yml`).

The email layer is opt-in: it is enabled in local dev (`npm start`, against the
mocks in `src/setupProxy.js`) and in a production build only when
`REACT_APP_PRICE_ALERTS_ENABLED=true` is set for the build (e.g. in the deploy
workflows). Without the flag the watchlist is fully functional and local — add
and remove games up to 20 in the browser — and the "Get price drop alerts" form
is replaced by a static "Coming soon" box, with no `/api/alerts/*` requests made
(the game pages also skip the watcher count).
Turn the flag on once the D1 database, `SENDER_API_KEY`, migration 0002 and the
daily run are configured.

Frontend watchlist (`src/utils/watchlist.js`): the watchlist is a device-local
collection (`localStorage` `msb_watchlist`, up to 20 games) that anyone can add
to or remove from with no account or email — the game-page "Add to Watchlist"
button is a one-tap toggle (no dialog). `/watchlist` (`src/WatchlistPage.js`,
`noindex`) shows the saved games as the same compact card rows as the home page
(the real `GameCard` / `SteamGameCard` inside `.home-games-list`, hydrated per
game from its detail bucket) in a list-page-width container with Remove at the
right, plus a price-drop alert panel showing the email subscription state:

- **Not registered**: an email form that registers the address for every game
  currently in the list (all queue as pending; one confirmation email activates
  them together; a trusted device activates them immediately).
- **Pending**: the masked address and "Send it again" / "Wrong address?".
- **Active**: the masked address and "Turn off alerts" (`stopAllAlerts` also
  unsubscribes all server watches).

Once subscribed, adding a game on that device also enrolls it as an alert watch,
and removing it stops the alert for that game.

Retrieving a watchlist on another device: only games enrolled as alert watches
exist server-side, so a confirmed subscriber can restore them by signing in —
enter the confirmed email in `/watchlist` (the "Already have a watchlist?" box
when the device is empty, or "Get a sign-in link" below the list), open the
emailed link, and `importServerWatchlist()` merges the subscriber's server
watches into the local list. Devices that had token-based watches before this
change import them once on first visit; a `?t=<token>` link signs the device in
and imports. Local-only games (never registered for alerts) live only on the
device that added them.

Setup:

1. Create a D1 database and apply the schema (both migrations):
   `wrangler d1 execute <database> --file=migrations/0001_price_alerts.sql --remote`
   `wrangler d1 execute <database> --file=migrations/0002_alert_actions.sql --remote`
   (use `--local` for a local dev database).
2. In the Cloudflare Pages project (production `maysaleba`, and staging if
   wanted) add a D1 binding with the variable name `ALERTS_DB`.
3. Add the Sender.net settings (all optional locally — without an API key the
   endpoint still records the pending watch and logs that sending was skipped):

   | Name | Where | What |
   |---|---|---|
   | `SENDER_API_KEY` | Pages secret | Sender.net API token (Bearer) with permission to send transactional messages. |
   | `ALERT_FROM_EMAIL` | Pages env var | From address; defaults to `alerts@maysaleba.com`. |
   | `ALERT_FROM_NAME` | Pages env var | From name; defaults to `May Sale Ba?`. |

4. Wire the daily run:
   - Add a Pages secret `ALERT_RUN_SECRET` (any long random string) to the
     Cloudflare Pages project.
   - Add the same value as the GitHub repository secret `ALERT_RUN_SECRET`.
   - Optionally set the GitHub repository variable `ALERT_RUN_URL` to the
     deployment origin that serves the Functions (defaults to
     `https://maysaleba.com`).
   The workflow runs daily at 01:15 UTC (09:15 Manila) and can be started by
   hand (Actions → "Price alerts daily run") for one platform or all three.
   Until `ALERT_RUN_SECRET` is set the job exits cleanly with a notice.

### Endpoints

- `POST /api/alerts/subscribe` — JSON body
  `{ "email": "you@email.com", "platform": "switch", "game": "hades-switch", "title": "Hades", "image": "https://…" }`.
  `platform` is `switch`, `playstation` or `steam`; `game` is the console slug
  or the Steam appid. Optional `Authorization: Bearer <watchlist token>` (or a
  `token` body field).
  - **Trusted device**: when the token belongs to the same, already-confirmed
    subscriber, the watch is inserted `active` immediately (response
    `{ "ok": true, "active": true }`) and no email is sent.
  - **Otherwise**: the watch is stored `pending` and a 24h confirmation email is
    sent. One confirmation email per address per 10 minutes — further adds
    before confirming queue as pending and are activated by the link already
    sent (confirming any link activates every pending watch of that email).
  - Expired pending watches are deleted before the cap check.
  - Success is `{ "ok": true }` so the response cannot reveal whether an
    address is already subscribed. Validation errors return `400` with
    `{ "ok": false, "error": "invalid_email" | "invalid_platform" |
    "invalid_game" | "invalid_json" }`. At most 20 pending/active watches per
    email; exceeding it returns `409` with
    `{ "ok": false, "error": "watch_limit_reached", "limit": 20 }`. An already
    active watch is a no-op success and sends no email.
- `GET /api/alerts/watches` — lists the caller's pending and active watches.
  Token via `Authorization: Bearer <token>` (or `?t=`). Used by the game-page
  alert button and `/watchlist`.
- `POST /api/alerts/unsubscribe` — removes one watch
  (`{ "platform": "switch", "game": "hades-switch" }`) or all of them
  (`{ "all": true }`). Token via the Bearer header or a `token` body field.
- `GET /api/alerts/stats?platform=switch&game=hades-switch` — public count of
  confirmed (active) watches for a game, shown next to the alert button.
  Cacheable briefly (`s-maxage=120`).
- `POST /api/alerts/login` — magic-link sign-in (there are no passwords).
  Body `{ "email": "…" }`. For a confirmed subscriber, emails a one-time
  15-minute sign-in link (throttled to one per 10 minutes per address); always
  answers `{ "ok": true }` so the response cannot reveal whether an address
  exists. `GET /api/alerts/login?t=<token>` consumes the link, issues a fresh
  watchlist token, and redirects to `/watchlist?t=<token>`.
- `POST /api/alerts/logout` — signs this device out: revokes the watchlist
  token (`Authorization: Bearer <token>`), so its old `/watchlist?t=…` link
  stops working. Other devices are unaffected. Idempotent: repeats answer
  `{ "ok": true, "revoked": 0 }`. The client also clears its stored token.
- `GET /api/alerts/confirm?t=<token>` — consumes the one-time token, marks the
  subscriber confirmed, and activates that pending watch **plus every other
  pending watch of the same email** (one click verifies the address for all
  queued games). Renders the confirm card and issues a new opaque watchlist
  token: stored in `localStorage` as `msb_watch_token` and linked as
  `/watchlist?t=<token>`. Invalid, reused or expired tokens show the "link is
  no longer valid" card (`400`). Responses are `Cache-Control: no-store` with
  `Referrer-Policy: no-referrer` and `noindex`.
- `POST /api/alerts/run` — the daily price-drop diff (`Authorization: Bearer
  <ALERT_RUN_SECRET>`; optional `?platform=switch|playstation|steam`, all three
  when omitted). For each platform it downloads the published `catalog.json.gz`
  (the current on-sale set), diffs it against the `game_state` rows that were
  on sale on the last run, emails active watches for every off→on transition
  (or changed `SaleStarted`) and then persists the transitions. `alert_log`'s
  unique `(watch_id, sale_started)` makes retries idempotent. A failed send
  releases its claim and leaves that game's `game_state` unchanged, so the next
  run detects the transition again and retries only the watches that failed.
  A watch created after the sale began (or on the same day, for date-only
  console `SaleStarted`) is skipped: the alert dialog promises the *next* sale
  once the current one ends. The first run of a platform only seeds
  `game_state` (no backlog emails).
  Responds `{ "ok": true, "platforms": [ … counts … ] }`; `500` with
  `{ "ok": false }` if a platform failed.
- `GET/POST /api/alerts/action?t=<token>` — one-time action links from the
  alert email (tokens live in `action_tokens`, 30-day expiry, single use).
  `GET` with a `manage` token issues a fresh watchlist token and redirects to
  `/watchlist?t=<token>`. Unsubscribe tokens (`unsubscribe_watch`,
  `unsubscribe_all`) show a one-click confirmation page on `GET` (email
  scanners prefetch links, so `GET` does not mutate) and perform the removal on
  `POST` (browser form or RFC 8058 `List-Unsubscribe-Post` one-click). Invalid,
  reused or expired tokens show the "link is no longer valid" page (`400`).

### Alert email

`functions/_shared/priceDrop.js` builds the per-game email sent when a watched
game goes on sale: subject `"<Game> is ₱<price> — <new all-time low | matches
its all-time low | on sale> on <platform>"`, price box (cover, platform, `was
₱X · −N%`, current lowest PHP price), a `View <Game>` button carrying
`utm_source=price-alert`, and footer links `Manage my watchlist`,
`Unsubscribe from this game` and `Unsubscribe from all alerts` (each backed by
its own `action_tokens` link). `List-Unsubscribe` /
`List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers point at the
per-game unsubscribe link. Price and all-time-low data come from the same
catalog export and helpers the site renders (`catalog.json.gz`,
`status.json.gz`, `src/utils/regionalPrices.js`,
`src/utils/switchPrices.js`); if currency rates cannot be fetched the email is
still sent without price figures.

### Tables

- `subscribers` — one row per lowercased email address; `last_confirm_sent_at`
  and `last_login_sent_at` throttle confirmation and sign-in emails to one per
  10 minutes per address.
- `login_tokens` — one-time magic-link sign-in tokens (hashed, 15-minute
  expiry, single use).
- `identity_tokens` — hashed watchlist tokens issued on confirmation or
  sign-in (multiple devices allowed; raw token is never stored). A valid token
  lets that device add watches directly as active; `revoked_at` is set by
  logout.
- `action_tokens` — one-time tokens for the alert email's manage /
  unsubscribe links (hashed, 30-day expiry, single use, purpose + optional
  platform/game scope).
- `watches` — pending/active/removed title watches; confirm token hash and
  24h expiry; partial unique index prevents duplicate live watches. Expired
  pending watches are deleted on the next subscribe for that address.
- `game_state` — last seen on-sale flag / `sale_started` per `(platform, game)`
  for the daily off→on sale transition diff. Only transitions are written
  after the one-time baseline seed.
- `alert_log` — one row per `(watch_id, sale_started)` so each sale sends at
  most one email; a failed send deletes its row so the next run retries.

Tokens are 32 random bytes (base64url); only their SHA-256 hashes are stored.
Email addresses never appear in URLs.
