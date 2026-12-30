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
