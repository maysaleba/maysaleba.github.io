import RouteLoadingFallback from "./components/RouteLoadingFallback";
// App.js
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { prefetchSteamFilterData, useSteamCatalog, useSteamHome, useSteamList } from "./utils/steamCatalog";
import { prefetchSwitchFilterData, useSwitchCatalog, useSwitchHome, useSwitchList } from "./utils/switchCatalog";
import {
  prefetchPlaystationFilterData,
  usePlaystationCatalog,
  usePlaystationHome,
  usePlaystationList,
} from "./utils/playstationCatalog";
import "./App.css";
import { BrowserRouter as Router, Route, useLocation } from "react-router-dom";
import NaviBar from "./NaviBar";
import ScrollToTop from "./components/ScrollToTop";
import styled from "styled-components";
import { Helmet } from "react-helmet";
import { loadSaleStatus, resolveLowStatus } from "./GameCard";
import useExchangeRates from "./hooks/useExchangeRates";
import useCatalogQuery from "./hooks/useCatalogQuery";
import ListPage from "./routes/ListPage";
import { createCatalogRoutes } from "./routes/catalogRoutes";
import { CATALOG_SORTERS, sortCatalog } from "./utils/catalogSorting";
import { createCatalogFilterContext, matchesCatalogFilters } from "./utils/catalogFilters";
import { formatPriceRange, normalizeRegionFilter, parsePriceRange } from "./utils/catalogFilterValues";
import {
  CONTENT_TYPE_VALUES,
  defaultSaleScopeForPath,
  isDefaultTypeFilter,
  parsePlatformList,
  parseRegionList,
  parseTypeList,
  readDeckFilter,
  readLowFilter,
  readPriceParam,
  readQueryParam,
  readSaleScope,
  readSortParam,
} from "./utils/catalogQuery";
import { steamHeroCover } from "./utils/steamCover";
import { observeStaticMetaDuplicates } from "./utils/headMeta";
import { installOutboundTracking, trackPageView } from "./utils/metaPixel";
import {
  getCheapestRegionCode,
  getDeepSaleRegionalPrices,
  getLowestPhpPrice,
  getRankedRegionCodes,
} from "./utils/regionalPrices";

const Flip = lazy(() => import("./Flip"));
const GameDetailsPage = lazy(() => import("./GameDetailsPage"));
const GiftCards = lazy(() => import("./GiftCards"));
const FAQ = lazy(() => import("./FAQ"));
const HomeSystemsPage = lazy(() => import("./HomeSystemsPage"));
const SteamDetailsPage = lazy(() => import("./SteamDetailsPage"));

const Pasabuy = lazy(() => import("./Pasabuy"));
const WatchlistPage = lazy(() => import("./WatchlistPage"));

var today = new Date();
var dd = String(today.getDate()).padStart(2, "0");
var mm = String(today.getMonth() + 1).padStart(2, "0");
var yyyy = today.getFullYear();

today = yyyy + "-" + mm + "-" + dd;

const BackgroundContainer = styled.div`
  --blur-radius: 20px;
  position: absolute;
  width: 100%;
  height: 60vh;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;

  background: var(--hero-bg);

  z-index: -1;

  &:after {
    --color-background--rgb: var(--hero-gradient-rgb);

    content: "";
    position: absolute;
    height: 50%;
    left: 0;
    right: 0;
    bottom: 0;

    background: linear-gradient(
      0deg,
      rgba(var(--color-background--rgb), 1) 0,
      rgba(var(--color-background--rgb), 0.987) 8.1%,
      rgba(var(--color-background--rgb), 0.951) 15.5%,
      rgba(var(--color-background--rgb), 0.896) 22.5%,
      rgba(var(--color-background--rgb), 0.825) 29%,
      rgba(var(--color-background--rgb), 0.741) 35.3%,
      rgba(var(--color-background--rgb), 0.648) 41.2%,
      rgba(var(--color-background--rgb), 0.55) 47.1%,
      rgba(var(--color-background--rgb), 0.45) 52.9%,
      rgba(var(--color-background--rgb), 0.352) 58.8%,
      rgba(var(--color-background--rgb), 0.259) 64.7%,
      rgba(var(--color-background--rgb), 0.175) 71%,
      rgba(var(--color-background--rgb), 0.104) 77.5%,
      rgba(var(--color-background--rgb), 0.049) 84.5%,
      rgba(var(--color-background--rgb), 0.013) 91.9%,
      rgba(var(--color-background--rgb), 0)
    );
  }
`;

const Background = styled.div`
    --blur-radius: 20px;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    margin: calc(var(--blur-radius) * -1) calc(var(--blur-radius) * -1);
    background-size: cover;
    background-position: 50%;
    mix-blend-mode: var(--hero-blend);
    filter: blur(var(--blur-radius));
  `;

function popularCover(games) {
  let best;
  for (const game of games) {
    if (!game.Image || !Number.isFinite(Number(game.Popularity))) continue;
    if (!best || Number(game.Popularity) > Number(best.Popularity)) best = game;
  }
  return best?.Image;
}

function CatalogBackground({ playstationDeals, playstationCover, steamCover, switchCover }) {
  const { pathname } = useLocation();
  const resolvedPlaystationCover = useMemo(
    () => playstationCover || popularCover(playstationDeals),
    [playstationCover, playstationDeals]
  );
  const covers = { "/steam": steamHeroCover(steamCover), "/playstation": resolvedPlaystationCover };
  const image = covers[pathname.replace(/\/$/, "").toLowerCase()] || switchCover;

  return (
    <BackgroundContainer aria-hidden="true">
      <Background
        className="catalog-background"
        style={image ? { backgroundImage: `url("${image}")` } : undefined}
      />
    </BackgroundContainer>
  );
}

export default function Main() {
  return (
    <Router>
      <MetaRouteTracker />
      <CatalogLoader />
    </Router>
  );
}

// The app is a SPA, so the browser never reloads between routes: a Meta
// PageView has to be sent on every pathname change. The outbound-link listener
// is installed once for the lifetime of the page.
function MetaRouteTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    installOutboundTracking();
  }, []);
  useEffect(() => {
    trackPageView();
  }, [pathname]);
  return null;
}

function CatalogLoader() {
  const { pathname, search } = useLocation();
  const path = pathname.replace(/\/$/, "").toLowerCase();
  // "" = default scope (on-sale lists, every game for searches). Seeded from the
  // URL so landing on ?show=all requests the all-games data on the first render.
  // Lifted here so the /allgames and home Switch catalogs can load every card.
  const [saleScope, setSaleScope] = useState(() =>
    readSaleScope(new URLSearchParams(window.location.search))
  );
  // Navigating to another route resets the scope from its URL so chunk links
  // (?show=all) pick the right file on first request.
  const prevRouteRef = useRef(path);
  const routeChanged = prevRouteRef.current !== path;
  useEffect(() => {
    prevRouteRef.current = path;
  }, [path]);
  const urlSaleScope = readSaleScope(new URLSearchParams(search));
  useEffect(() => {
    if (routeChanged && saleScope !== urlSaleScope) setSaleScope(urlSaleScope);
  }, [routeChanged, urlSaleScope, saleScope, setSaleScope]);
  const active = path === "/steam";
  const steamRoute = active || path.startsWith("/steam/");
  const isSwitchDetail = path.startsWith("/games/");
  const isSwitchList = path === "/switch" || path === "/switch-2";
  const isPlaystationList = path === "/playstation";
  const isHome = path === "";
  // The home page only needs a tiny per-system summary (home.json.gz). The full
  // catalogues (15 MB + 30 MB of JSON) load only on their list routes. If one
  // platform's summary is missing, only that platform falls back to its full
  // catalog so a single failure does not download every catalog.
  const homeSwitch = useSwitchHome(isHome);
  const homeSteam = useSteamHome(isHome);
  const homePlaystation = usePlaystationHome(isHome);
  const switchHomeMissing = isHome && homeSwitch.error;
  const steamHomeMissing = isHome && homeSteam.error;
  const playstationHomeMissing = isHome && homePlaystation.error;
  // /switch, /switch-2, and /playstation load chunked lists inside CatalogApp,
  // so the loader only needs the full catalogs for other routes (and home
  // fallback).
  const switchActive = !steamRoute && !isSwitchDetail && !isSwitchList && !isPlaystationList
    && (!isHome || switchHomeMissing);
  // The /steam list loads its own chunked data inside CatalogApp, so the loader
  // only needs the full Steam catalog when the home summary is unavailable.
  const steam = useSteamCatalog(steamHomeMissing, search);
  const routeSearchQuery = readQueryParam(new URLSearchParams(search), "s", "");
  // Off-sale Switch cards load for the "All games" toggle, for searches
  // (which default to showing every game), and for the home fallback where
  // Trending includes off-sale games.
  const switchIncludeOffSale = saleScope === "all"
    || (saleScope !== "sale" && Boolean(routeSearchQuery))
    || isHome;
  const switchData = useSwitchCatalog(switchActive, search, switchIncludeOffSale);
  const playstationActive = !steamRoute && !isSwitchDetail && !isSwitchList && !isPlaystationList
    && (!isHome || playstationHomeMissing);
  const playstationData = usePlaystationCatalog(playstationActive, search);
  // Keep the last loaded catalog rows while on detail routes so navigating
  // back preserves list pagination and scroll position (empty rows during the
  // detail render collapsed the list data and reset the page).
  const steamRowsRef = useRef(steam.rows);
  const switchRowsRef = useRef(switchData.rows);
  const playstationRowsRef = useRef(playstationData.rows);
  if (steam.rows.length) steamRowsRef.current = steam.rows;
  if (switchData.rows.length) switchRowsRef.current = switchData.rows;
  if (playstationData.rows.length) playstationRowsRef.current = playstationData.rows;
  const steamRows = steam.rows.length ? steam.rows : steamRowsRef.current;
  const switchRows = switchData.rows.length ? switchData.rows : switchRowsRef.current;
  const playstationRows = playstationData.rows.length
    ? playstationData.rows
    : playstationRowsRef.current;
  const homeLoading = isHome
    && (homeSwitch.loading || homeSteam.loading || homePlaystation.loading);
  // A search submitted from the home page opens /allgames and needs the full
  // Switch + PlayStation catalogs. Warm them in idle time once the home page
  // has painted so the first search does not wait on the download.
  useEffect(() => {
    if (!isHome || homeLoading) return undefined;
    const connection = typeof navigator !== "undefined" ? navigator.connection : null;
    if (connection?.saveData) return undefined;
    const run = () => {
      prefetchSwitchFilterData();
      prefetchPlaystationFilterData();
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(run, 1500);
    return () => window.clearTimeout(timer);
  }, [isHome, homeLoading]);
  // On the home page, a missing home.json.gz falls back to the full catalog.
  // Do not hold the whole page for that fallback: healthy panels render right
  // away and the affected panel shows its own loading or error notice.
  const routeCatalogLoading = !isHome && (
    (steam.loading && !steam.error) ||
    (switchActive && switchData.loading) ||
    (playstationActive && playstationData.loading)
  );
  if (homeLoading || routeCatalogLoading) {
    return <RouteLoadingFallback />;
  }
  // Keep the page rendered when a catalog fails: the preview (or whatever rows
  // loaded) stays usable and the notice is shown inside the list container
  // (or inside the platform panel on the home page).
  const catalogIssues = [];
  let homeStatus = null;
  if (isHome) {
    const homePanel = (name, missing, loading, error, retry, rows) => {
      let notice = null;
      if (missing && error) {
        [notice] = buildCatalogNotices([{ name, retry, preview: rows.length > 0 }]);
      }
      return { loading: Boolean(missing && loading && !rows.length), notice };
    };
    homeStatus = {
      switch: homePanel(
        "Switch", switchHomeMissing, switchData.loading, switchData.error,
        switchData.retry, switchRows
      ),
      steam: homePanel(
        "Steam", steamHomeMissing, steam.loading, steam.error,
        steam.retry, steamRows
      ),
      playstation: homePanel(
        "PlayStation", playstationHomeMissing, playstationData.loading, playstationData.error,
        playstationData.retry, playstationRows
      ),
    };
  } else {
    if (switchActive && switchData.error) {
      catalogIssues.push({
        name: "Switch",
        retry: switchData.retry,
        preview: switchData.rows.length > 0,
      });
    }
    if (steam.error) {
      catalogIssues.push({
        name: "Steam",
        retry: steam.retry,
        preview: steam.rows.length > 0,
      });
    }
    if (playstationActive && playstationData.error) {
      catalogIssues.push({
        name: "PlayStation",
        retry: playstationData.retry,
        preview: playstationData.rows.length > 0,
      });
    }
  }
  return (
    <CatalogApp
      steamCatalog={steamRows}
      switchCatalog={switchRows}
      playstationCatalog={playstationRows}
      homeSwitch={homeSwitch.data}
      homeSteam={homeSteam.data}
      homePlaystation={homePlaystation.data}
      partial={steam.partial || switchData.partial || playstationData.partial}
      catalogIssues={catalogIssues}
      homeStatus={homeStatus}
      saleScope={saleScope}
      setSaleScope={setSaleScope}
    />
  );
}

export function buildCatalogNotices(issues = []) {
  return (issues || []).map((issue) => ({
    text: issue.preview
      ? `${issue.name} data could not fully load. Showing a preview of the deals.`
      : `${issue.name} games could not load.`,
    retry: issue.retry,
    blocking: !issue.preview,
  }));
}

// Filter inputs update their control state immediately so the dropdown label
// or toggle paints without waiting on the full catalog re-filter/re-sort. The
// value fed into the data pipeline lags by two frames, giving the browser a
// chance to paint the selection plus the loading state before the heavy work.
function useDeferredCatalogValue(value, resetKey = "") {
  const [hold, setHold] = useState({ key: resetKey, value });
  const latestRef = useRef(value);
  const holdRef = useRef(hold);
  latestRef.current = value;
  holdRef.current = hold;

  // Runs after every commit on purpose: the deferred copy has to catch up with
  // a value that can also change from URL hydration (e.g. the sale scope
  // flipping to "all" when a search drops ?show=sale). A dependency-gated
  // effect could miss that transition and leave the list stuck in its
  // "Applying filters" state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const current = holdRef.current;
    const nextValue = latestRef.current;
    if (current.key !== resetKey) {
      setHold({ key: resetKey, value: nextValue });
      return undefined;
    }
    if (Object.is(current.value, nextValue)) return undefined;
    let cancelled = false;
    let first = 0;
    let second = 0;
    const schedule = typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (fn) => setTimeout(fn, 16);
    const cancel = typeof cancelAnimationFrame === "function"
      ? cancelAnimationFrame
      : clearTimeout;
    first = schedule(() => {
      second = schedule(() => {
        if (!cancelled) setHold({ key: resetKey, value: nextValue });
      });
    });
    return () => {
      cancelled = true;
      cancel(first);
      cancel(second);
    };
  });
  return hold.key !== resetKey ? value : hold.value;
}

// Rows come from cached catalog arrays, so the same object references recur
// across filter/sort changes. Cache their PHP conversions per object; the cache
// resets whenever the exchange-rate object changes.
let derivedPriceByRow = new WeakMap();
let derivedPriceRates = null;

function deriveRowPricing(review, datam) {
  const cached = derivedPriceByRow.get(review);
  if (cached) return cached;
  const rankedRegions = getRankedRegionCodes(review, datam);
  const derived = {
    ...review,
    _lowestPHP: getLowestPhpPrice(review, datam),
    _rankedRegions: rankedRegions,
    _cheapestRegion: rankedRegions[0] || null,
    _deepSalePrices: getDeepSaleRegionalPrices(review, datam),
  };
  derivedPriceByRow.set(review, derived);
  return derived;
}

const LIST_ROUTES = ["/allgames", "/switch", "/switch-2", "/playstation", "/steam"];

function CatalogApp({ steamCatalog, switchCatalog, playstationCatalog = [], homeSwitch = null, homeSteam = null, homePlaystation = null, partial, catalogIssues = [], homeStatus = null, saleScope = "", setSaleScope = () => {} }) {
useEffect(() => {
  if ("scrollRestoration" in window.history) {
    window.history.scrollRestoration = "auto";
  }
}, []);

  // Drop the static index.html meta description/OG fallbacks once react-helmet
  // renders the route-specific versions (watched so lazy pages are covered too).
  useEffect(() => observeStaticMetaDuplicates(), []);

  const currentPath = window.location.pathname.replace(/\/$/, "").toLowerCase();
  const isSteamList = currentPath === "/steam";
  const isSteamRoute = isSteamList || currentPath.startsWith("/steam/");
  const isSwitchList = currentPath === "/switch" || currentPath === "/switch-2";
  const isPlaystationList = currentPath === "/playstation";
  const prevRouteRef = useRef(currentPath);
  const routeChanged = prevRouteRef.current !== currentPath;
  useEffect(() => {
    prevRouteRef.current = currentPath;
  }, [currentPath]);

  // Route changes into a list (for example submitting a search from the home
  // page) can arrive with the full catalog already cached, so the heavy sort
  // and filter would run synchronously before anything paints. Hold the
  // computed rows for two frames so the list shell shows its result-area
  // loading state first, matching the deferred filter behavior.
  const [settledPath, setSettledPath] = useState(() =>
    LIST_ROUTES.includes(currentPath) ? "" : currentPath
  );
  const routePending = LIST_ROUTES.includes(currentPath) && settledPath !== currentPath;
  useEffect(() => {
    if (settledPath === currentPath) return undefined;
    if (!LIST_ROUTES.includes(currentPath)) {
      setSettledPath(currentPath);
      return undefined;
    }
    let cancelled = false;
    let first = 0;
    let second = 0;
    const schedule = typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (fn) => setTimeout(fn, 16);
    const cancel = typeof cancelAnimationFrame === "function"
      ? cancelAnimationFrame
      : clearTimeout;
    first = schedule(() => {
      second = schedule(() => {
        if (!cancelled) setSettledPath(currentPath);
      });
    });
    return () => {
      cancelled = true;
      cancel(first);
      cancel(second);
    };
  }, [currentPath, settledPath]);

  // ---------------- helper to decode '+' → space ----------------

const DEEP_SALE_THRESHOLD = 0.65;

  const { search } = window.location;
  const _params0 = new URLSearchParams(search);
  const query = readQueryParam(_params0, "s", "");


  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("theme") === "dark");
  const { rates: datam, makeswitch } = useExchangeRates();
  const isDeepSale = React.useCallback((review) => {
    const prices = review._deepSalePrices || getDeepSaleRegionalPrices(review, datam);
    if (prices.length < 2) return false;

    const cheapest = prices[0].php;
    return prices.length === 2
      ? cheapest <= prices[1].php * DEEP_SALE_THRESHOLD
      : cheapest <= prices[2].php * DEEP_SALE_THRESHOLD;
  }, [datam]);

useEffect(() => {
  document.documentElement.classList.toggle("dark-mode", darkMode);
  localStorage.setItem("theme", darkMode ? "dark" : "light");
}, [darkMode]);
  const [priceRangeField, setPriceRangeField] = useState(99999);
  const [priceRangeLow, setPriceRangeLow] = useState(0);
  const [priceRangeLowExclusive, setPriceRangeLowExclusive] = useState(false);
  const [priceRangeDropDown, setPriceRangeDropDown] = useState("All Price Range");
  const [platformField, setPlatformField] = useState(() => {
    const selected = parsePlatformList(new URLSearchParams(window.location.search).get("platforms"));
    return selected.length > 1 ? selected : selected[0] || "";
  });
  const [filterField, setFilterField] = useState("");
  const [regionFilter, _setRegionFilter] = useState({ include: [], available: [], exclude: [] });
  const setRegionFilter = React.useCallback((next) => {
    _setRegionFilter(normalizeRegionFilter(next));
  }, []);
  const [genreDropDown, setGenreDropDown] = useState("All Genres");
  const [platformDropDown, setPlatformDropDown] = useState("All Platforms");
  // Seed the sort from the URL so chunk-backed links (home section "See all"
  // pages) request the right chunk on the very first render.
  const [latestDropDown, setLatestDropDown] = useState(() =>
    readSortParam(new URLSearchParams(window.location.search))
  );

  const [deckFilter, setDeckFilter] = useState("");
  const [lowFilter, setLowFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState(() => [...CONTENT_TYPE_VALUES]);
  const [searchQuery, setSearchQuery] = useState(query || "");
  const [publisherFilter, setPublisherFilter] = useState("");
  // /switch and /switch-2 default to all games; searches default to all games
  // too, other routes stay on-sale only. The scope toggle overrides any
  // default. Read the URL scope as a fallback so an SPA navigation carrying
  // ?show=... requests the right data on the very first render.
  const urlSaleScope = readSaleScope(new URLSearchParams(window.location.search));
  const routeDefaultSaleScope = defaultSaleScopeForPath(currentPath);
  const effectiveSaleScope = routeChanged
    ? (urlSaleScope || (query ? "all" : routeDefaultSaleScope))
    : (saleScope || urlSaleScope || (searchQuery ? "all" : routeDefaultSaleScope));
  // Pipeline inputs are deferred so a filter click registers instantly and the
  // loading state paints before the catalog is re-filtered/re-sorted.
  const deferredFilterField = useDeferredCatalogValue(filterField, currentPath);
  const deferredLatestDropDown = useDeferredCatalogValue(latestDropDown, currentPath);
  const deferredPriceRangeDropDown = useDeferredCatalogValue(priceRangeDropDown, currentPath);
  const deferredPriceRangeField = useDeferredCatalogValue(priceRangeField, currentPath);
  const deferredPriceRangeLow = useDeferredCatalogValue(priceRangeLow, currentPath);
  const deferredPriceRangeLowExclusive = useDeferredCatalogValue(priceRangeLowExclusive, currentPath);
  const deferredRegionFilter = useDeferredCatalogValue(regionFilter, currentPath);
  const deferredDeckFilter = useDeferredCatalogValue(deckFilter, currentPath);
  const deferredLowFilter = useDeferredCatalogValue(lowFilter, currentPath);
  const deferredTypeFilter = useDeferredCatalogValue(typeFilter, currentPath);
  const deferredSearchQuery = useDeferredCatalogValue(searchQuery, currentPath);
  const deferredPublisherFilter = useDeferredCatalogValue(publisherFilter, currentPath);
  const deferredSaleScope = useDeferredCatalogValue(effectiveSaleScope, currentPath);
  const showAllSwitchGames = deferredSaleScope === "all";
  const filterPending = (
    !Object.is(deferredFilterField, filterField)
    || !Object.is(deferredLatestDropDown, latestDropDown)
    || !Object.is(deferredPriceRangeDropDown, priceRangeDropDown)
    || !Object.is(deferredPriceRangeField, priceRangeField)
    || !Object.is(deferredPriceRangeLow, priceRangeLow)
    || !Object.is(deferredPriceRangeLowExclusive, priceRangeLowExclusive)
    || !Object.is(deferredRegionFilter, regionFilter)
    || !Object.is(deferredDeckFilter, deckFilter)
    || !Object.is(deferredLowFilter, lowFilter)
    || !Object.is(deferredTypeFilter, typeFilter)
    || !Object.is(deferredSearchQuery, searchQuery)
    || !Object.is(deferredPublisherFilter, publisherFilter)
    || !Object.is(deferredSaleScope, effectiveSaleScope)
  );
  // Pagination state lives here so the Steam/Switch data hooks can pick the page chunk.
  const [page, setPage] = useState(() => {
    const value = parseInt(new URLSearchParams(window.location.search).get("page") || "1", 10);
    return Number.isFinite(value) && value > 0 ? value : 1;
  });
  const [saleStatus, setSaleStatus] = useState(null);

  const routeParams = new URLSearchParams(window.location.search);

  // Effective list filters for this render: on a route change the URL is the
  // source of truth until the state updates settle (the hydrate block lives at
  // the end of the component, after every hook, to keep hook order stable).
  const urlSortParam = readSortParam(routeParams);
  const urlSearchParam = readQueryParam(routeParams, "s", "");
  const urlPublisherParam = readQueryParam(routeParams, "publisher", "");
  const urlGenreParam = readQueryParam(routeParams, "genre", "All Genres");
  const urlPriceParam = readPriceParam(routeParams);
  const urlPageRaw = parseInt(routeParams.get("page") || "1", 10);
  const urlPageParam = Number.isFinite(urlPageRaw) && urlPageRaw > 0 ? urlPageRaw : 1;
  const urlTypeParam = parseTypeList(routeParams.get("type"));
  const urlLowParam = readLowFilter(routeParams);
  const urlDeckParam = currentPath === "/steam" ? readDeckFilter(routeParams) : "";
  const urlRegionIn = parseRegionList(routeParams.get("regionIn"));
  const urlRegionLegacy = (routeParams.get("region") || "").trim().toUpperCase();
  const urlRegionParam = currentPath === "/steam"
    ? { include: [], available: [], exclude: [] }
    : {
        include: urlRegionIn.length ? urlRegionIn : urlRegionLegacy ? [urlRegionLegacy] : [],
        available: parseRegionList(routeParams.get("regionAv") || routeParams.get("regionTop3")),
        exclude: parseRegionList(routeParams.get("regionEx")),
      };
  const listSort = routeChanged ? urlSortParam : deferredLatestDropDown;
  const listSearch = routeChanged ? urlSearchParam : deferredSearchQuery;
  const listPublisher = routeChanged ? urlPublisherParam : deferredPublisherFilter;
  const listFilterField = routeChanged
    ? (urlGenreParam === "All Genres" ? "" : urlGenreParam)
    : deferredFilterField;
  const listPrice = routeChanged ? urlPriceParam : deferredPriceRangeDropDown;
  const listType = routeChanged ? urlTypeParam : deferredTypeFilter;
  const listLow = routeChanged ? urlLowParam : deferredLowFilter;
  const listDeck = routeChanged ? urlDeckParam : deferredDeckFilter;
  const listRegion = routeChanged ? urlRegionParam : deferredRegionFilter;
  const listPage = routeChanged ? urlPageParam : page;

  const urlSwitchPlatforms = parsePlatformList(routeParams.get("platforms"))
    .filter((platform) => platform === "Switch" || platform === "Switch 2");
  const stateSwitchPlatforms = (Array.isArray(platformField)
    ? platformField
    : platformField ? [platformField] : [])
    .filter((platform) => platform === "Switch" || platform === "Switch 2");
  // /switch and /switch-2 are single-platform pages by default, but the home
  // combined sections open them with ?platforms=Switch,Switch+2 so they can use
  // the combined home chunks. Prefer the URL selection on route changes.
  const switchPlatformField = routeChanged
    ? (urlSwitchPlatforms.length > 1 ? urlSwitchPlatforms : urlSwitchPlatforms[0] || "")
    : urlSwitchPlatforms.length > 1
    ? urlSwitchPlatforms
    : stateSwitchPlatforms.length
    ? (stateSwitchPlatforms.length > 1 ? stateSwitchPlatforms : stateSwitchPlatforms[0])
    : urlSwitchPlatforms[0] || "";

  const routePlatformField =
    currentPath === "/steam"
      ? "Steam"
      : currentPath === "/switch"
      ? switchPlatformField || "Switch"
      : currentPath === "/switch-2"
      ? switchPlatformField || "Switch 2"
      : currentPath === "/playstation"
      ? "Playstation"
      : platformField;

  // Sale status is only needed for console low filters; the Steam route and
  // chunked Switch/PlayStation views carry their own status data.
  const needsSaleStatus = !isSteamRoute
    && (!isSwitchList || Boolean(lowFilter))
    && (!isPlaystationList || Boolean(lowFilter));
  useEffect(() => {
    if (!needsSaleStatus) return;
    loadSaleStatus().then(setSaleStatus);
  }, [needsSaleStatus]);

  // ---------- SWITCH DATA (chunked list views) ----------
  // Coming Soon needs the off-sale catalog on /allgames (its default scope is
  // on-sale only), so load the all-games file while that sort is active.
  const comingSoonAllGames = currentPath === "/allgames"
    && deferredLatestDropDown === "Coming Soon";
  const comingSoonSwitch = useSwitchCatalog(
    comingSoonAllGames,
    window.location.search,
    true
  );
  const switchList = useSwitchList(isSwitchList, {
    route: currentPath,
    sort: listSort,
    page: listPage,
    lowFilter: listLow,
    searchQuery: listSearch,
    showAll: showAllSwitchGames,
    platforms: switchPlatformField,
    publisherFilter: listPublisher,
    filterField: listFilterField,
    deckFilter: listDeck,
    priceRangeDropDown: listPrice,
    regionFilter: listRegion,
    typeNarrowed: !isDefaultTypeFilter(listType),
  });
  const lastSwitchRowsRef = useRef(switchCatalog);
  if (isSwitchList && switchList.rows.length) lastSwitchRowsRef.current = switchList.rows;
  const switchRows = isSwitchList
    ? switchList.rows
    : comingSoonAllGames && comingSoonSwitch.rows.length
    ? comingSoonSwitch.rows
    : switchCatalog.length ? switchCatalog : lastSwitchRowsRef.current;
  const switchCover = useMemo(
    () => switchList.cover || popularCover(switchRows) || switchRows[0]?.Image
      || popularCover(homeSwitch?.trending || []) || homeSwitch?.trending?.[0]?.Image,
    [switchList.cover, switchRows, homeSwitch]
  );
  // "All games" shows off-sale Switch cards (catalog-all.json.gz); the default
  // deals views keep filtering them out.
  const switchDeals = useMemo(
    () => routePending ? [] : switchRows.filter(
      (review) => showAllSwitchGames || review.SaleStarted !== "0000-00-00"
    ),
    [switchRows, showAllSwitchGames, routePending]
  );

  // ---------- PLAYSTATION DATA (chunked list view) ----------
  const playstationList = usePlaystationList(isPlaystationList, {
    route: currentPath,
    sort: deferredLatestDropDown,
    page,
    lowFilter: deferredLowFilter,
    searchQuery: deferredSearchQuery,
    publisherFilter: deferredPublisherFilter,
    filterField: deferredFilterField,
    priceRangeDropDown: deferredPriceRangeDropDown,
    regionFilter: deferredRegionFilter,
    typeNarrowed: !isDefaultTypeFilter(deferredTypeFilter),
  });
  const lastPlaystationRowsRef = useRef(playstationCatalog);
  if (isPlaystationList && playstationList.rows.length) {
    lastPlaystationRowsRef.current = playstationList.rows;
  }
  const playstationRows = isPlaystationList
    ? playstationList.rows
    : playstationCatalog.length
    ? playstationCatalog
    : lastPlaystationRowsRef.current;
  const playstationDeals = useMemo(() => routePending ? [] : playstationRows
    .map((review) => ({
      ...review,

      platform: "Playstation",

      IsPS4: Number(review.IsPS4),
      IsPS5: Number(review.IsPS5),

      platforms: [
        Number(review.IsPS4) === 1 ? "PS4" : null,
        Number(review.IsPS5) === 1 ? "PS5" : null,
      ].filter(Boolean),

      Image: review.Image || review.img,
      URL: review.URL || review.url,
      genre: review.genre || review.Genre,
      description: review.description || "",

      Price: review.trPrice || review.usPrice || "",
      SalePrice: review.trSalePrice || review.usSalePrice || "",
    }))
    .filter(
      (review) =>
        review.ReleaseDate !== undefined &&
        review.SaleEnds !== undefined &&
        review.SaleStarted !== undefined &&
        review.Publisher !== undefined &&
        review.genre !== undefined
    ), [playstationRows, routePending]);
  const playstationCover = useMemo(
    () => playstationList.cover || popularCover(playstationDeals)
      || popularCover(homePlaystation?.trending || []) || homePlaystation?.trending?.[0]?.Image,
    [playstationList.cover, playstationDeals, homePlaystation]
  );

  const originalData = useMemo(() => {
    const sortedSwitch = sortCatalog(switchDeals, "Popularity", "int", false);
    const sortedPlaystation = sortCatalog(playstationDeals, "Popularity", "int", false);
    return sortedPlaystation.concat(sortedSwitch);
  }, [playstationDeals, switchDeals]);

  // PHP pricing is only needed by price/region/low filters and price sorts;
  // plain searches and the default sort skip the per-row conversion entirely.
  const needsRowPricing = deferredPriceRangeDropDown !== "All Price Range"
    || Boolean(deferredLowFilter)
    || deferredLatestDropDown === "Price ↑"
    || deferredLatestDropDown === "Price ↓"
    || deferredLatestDropDown === "Best Deals"
    || deferredRegionFilter.include.length > 0
    || deferredRegionFilter.available.length > 0
    || deferredRegionFilter.exclude.length > 0;

  const pricedRows = useMemo(() => {
    if (!needsRowPricing) return originalData;
    if (derivedPriceRates !== datam) {
      derivedPriceByRow = new WeakMap();
      derivedPriceRates = datam;
    }
    return originalData.map((review) => deriveRowPricing(review, datam));
  }, [originalData, needsRowPricing, datam]);

  // The home page previews PlayStation rows in the current sort order.
  const homePlaystationRows = useMemo(() => {
    if (currentPath !== "" || !pricedRows.length) return [];
    const sortFn = CATALOG_SORTERS[deferredLatestDropDown] || CATALOG_SORTERS["Popular"];
    return pricedRows
      .filter((review) => review.platform === "Playstation")
      .sort(sortFn);
  }, [currentPath, pricedRows, deferredLatestDropDown]);

  const onPriceRangeDrop = (dropDownValue) => setPriceRangeDropDown(dropDownValue);
  const onPlatformDrop = (dropDownValue) => setPlatformDropDown(dropDownValue);
  const onLatestDrop = (dropDownValue) => setLatestDropDown(dropDownValue);
  const onDropDownChange = (dropDownValue) => setGenreDropDown(dropDownValue);

  const clearPriceRange = () => {
    setPriceRangeLow(0);
    setPriceRangeLowExclusive(false);
    setPriceRangeField(99999);
  };

  const getRoutePlatformDefaults = (pathname = window.location.pathname) => {
    const path = String(pathname || "").replace(/\/$/, "").toLowerCase();
    if (path === "/steam") return { field: "Steam", label: "Steam" };
    if (path === "/switch") return { field: "Switch", label: "Switch" };
    if (path === "/switch-2") return { field: "Switch 2", label: "Switch 2" };
    if (path === "/playstation") return { field: "Playstation", label: "Playstation" };
    return { field: "", label: "All Platforms" };
  };

  const clearFilter = () => {
    clearPriceRange();
    clearSearchChange();
    onDropDownChange("All Genres");
    onPriceRangeDrop("All Price Range");
    // Reset the platform to this route's default (e.g. /playstation stays
    // Playstation) instead of always falling back to All Platforms.
    const routeDefaults = getRoutePlatformDefaults();
    onPlatformChange(routeDefaults.field);
    onPlatformDrop(routeDefaults.label);
    onFilterChange("");
    onLatestChange("Popular");
    onLatestDrop("Popular");
    setRegionFilter({ include: [], available: [], exclude: [] });
    setPublisherFilter("");
    setDeckFilter("");
    setLowFilter("");
    setTypeFilter([...CONTENT_TYPE_VALUES]);
    setSaleScope("");
  };

  const clearGenre = () => setFilterField("");

  // Price parsing is provided by utils/catalogFilterValues.js.
  const onPriceRangeChange = (label) => {
    const [min, max, exclusive] = parsePriceRange(label);
    setPriceRangeLow(min);
    setPriceRangeLowExclusive(exclusive);
    setPriceRangeField(max);
  };

  const onPriceRangeBoundsChange = (min, max) => {
    const label = formatPriceRange(min, max);
    setPriceRangeLow(min);
    setPriceRangeLowExclusive(min > 0);
    setPriceRangeField(max);
    setPriceRangeDropDown(min === 0 && !Number.isFinite(max) ? "All Price Range" : label);
  };

  // Sorting
  const onLatestChange = (label) => setLatestDropDown(label);

  const onPlatformChange = (filterPlatform) => setPlatformField(filterPlatform);
  const onRegionChange = (region) => setRegionFilter(region);
  const onFilterChange = (filterGenre) => setFilterField(filterGenre);

  const clearSearchChange = () => setSearchQuery("");

  // ---------- STEAM DATA + FILTERING + PAGINATION ----------
  const steamList = useSteamList(isSteamList, {
    sort: deferredLatestDropDown,
    page,
    lowFilter: deferredLowFilter,
    searchQuery: deferredSearchQuery,
    publisherFilter: deferredPublisherFilter,
    filterField: deferredFilterField,
    deckFilter: deferredDeckFilter,
    priceRangeDropDown: deferredPriceRangeDropDown,
    typeNarrowed: !isDefaultTypeFilter(deferredTypeFilter),
  });
  // Keep the last loaded Steam rows while on detail routes so returning to
  // /steam preserves list pagination and scroll position.
  const lastSteamRowsRef = useRef(steamCatalog);
  if (isSteamList && steamList.rows.length) lastSteamRowsRef.current = steamList.rows;
  const steamRows = isSteamList
    ? steamList.rows
    : steamCatalog.length ? steamCatalog : lastSteamRowsRef.current;
  const steamCover = useMemo(
    () => steamList.cover || popularCover(steamRows)
      || popularCover(homeSteam?.trending || []) || homeSteam?.trending?.[0]?.Image,
    [steamList.cover, steamRows, homeSteam]
  );
  const switchChunkRows = isSwitchList && switchList.chunked ? switchList.rows : null;
  const playstationChunkRows = isPlaystationList && playstationList.chunked
    ? playstationDeals
    : null;
  let filteredReviews = useMemo(() => {
    if (routePending) return [];
    if (switchChunkRows) return switchChunkRows;
    if (playstationChunkRows) return playstationChunkRows;
    const filterContext = createCatalogFilterContext({
      filterField: deferredFilterField,
      searchQuery: deferredSearchQuery,
      publisherFilter: deferredPublisherFilter,
      routePlatformField,
      priceRangeDropDown: deferredPriceRangeDropDown,
      priceRangeField: deferredPriceRangeField,
      priceRangeLow: deferredPriceRangeLow,
      priceRangeLowExclusive: deferredPriceRangeLowExclusive,
      regionFilter: deferredRegionFilter,
      latestDropDown: deferredLatestDropDown,
      deckFilter: deferredDeckFilter,
      lowFilter: deferredLowFilter,
      typeFilter: deferredTypeFilter,
      rates: datam,
      saleStatus,
    });
    const filterHelpers = {
      getLowestPhpPrice,
      getRankedRegionCodes,
      getCheapestRegionCode,
      resolveLowStatus,
      isDeepSale,
    };

    // Filter before sorting: a search usually matches a small subset, so the
    // sorter only has to touch the matches instead of the whole catalog.
    const catalog = routePlatformField === "Steam" ? steamRows : pricedRows;
    const sortFn = CATALOG_SORTERS[deferredLatestDropDown] || CATALOG_SORTERS["Popular"];
    return catalog
      .filter((review) => matchesCatalogFilters(review, filterContext, filterHelpers))
      .sort(sortFn);
  }, [
      switchChunkRows,
      playstationChunkRows,
      steamRows,
      pricedRows,
      deferredFilterField,
      deferredSearchQuery,
      routePlatformField,
      deferredPublisherFilter,
      deferredPriceRangeField,
      deferredPriceRangeLow,
      deferredPriceRangeLowExclusive,
      deferredPriceRangeDropDown,
      datam,
      deferredRegionFilter,
      deferredDeckFilter,
      deferredLowFilter,
      deferredTypeFilter,
      saleStatus,
      deferredLatestDropDown,
      isDeepSale,
      routePending,
    ]);

  // Chunked Steam/Switch/PlayStation pages carry the full catalog total in
  // meta.json.gz; other sources paginate over their own filtered rows.
  const filteredTotal = steamList.total ?? switchList.total ?? playstationList.total ?? filteredReviews.length;
  const maxPage = Math.max(1, Math.ceil(filteredTotal / 40));
  const listReady = (!isSteamList || !steamList.loading)
    && (!isSwitchList || !switchList.loading)
    && (!isPlaystationList || !playstationList.loading);
  // Once the initial chunked view has painted, warm the full catalog and sale
  // statuses in idle time so the first filter/search change does not wait for
  // the download. Wait for listReady so the prefetch never competes with the
  // first-page chunk request.
  useEffect(() => {
    if (!listReady || (!isSwitchList && !isPlaystationList && !isSteamList)) return undefined;
    const connection = typeof navigator !== "undefined" ? navigator.connection : null;
    if (connection?.saveData) return undefined;
    const run = () => {
      // Cards rebuilt from the full catalog without embedded LowStatuses read
      // the shared sale-status cache, so warm both platform status files too.
      loadSaleStatus().catch(() => ({}));
      if (isSwitchList) prefetchSwitchFilterData();
      else if (isPlaystationList) prefetchPlaystationFilterData();
      else if (isSteamList) prefetchSteamFilterData();
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(run, 1200);
    return () => window.clearTimeout(timer);
  }, [listReady, isSwitchList, isPlaystationList, isSteamList]);
  const jumpPage = React.useCallback((next) => {
    const target = Math.max(1, Number(next) || 1);
    // While chunked data is loading the total is unknown; keep the requested
    // page so the loader fetches that page's chunk directly.
    setPage(listReady ? Math.min(target, maxPage) : target);
  }, [maxPage, listReady]);
  // History restores (browser back/forward) and URL hydration need the page
  // as-is: while the route settles the filtered total is 0, so clamping via
  // jumpPage would squash a restored page down to 1.
  const restorePage = React.useCallback((next) => {
    const target = Math.max(1, Number(next) || 1);
    setPage(target);
  }, []);
  const pageOffset = isSwitchList
    ? switchList.offset
    : isPlaystationList
    ? playstationList.offset
    : steamList.offset;
  const pageData = () => {
    const start = (page - 1) * 40 - pageOffset;
    return filteredReviews.slice(Math.max(0, start), Math.max(0, start) + 40);
  };

  useCatalogQuery({
    searchQuery,
    publisherFilter,
    genreDropDown,
    filterField,
    latestDropDown,
    platformField,
    priceRangeDropDown,
    priceRangeField,
    priceRangeLow,
    regionFilter,
    deckFilter,
    lowFilter,
    typeFilter,
    saleScope,
    saleStatus,
    filteredReviews,
    totalCount: filteredTotal,
    dataReady: listReady,
    waitForSaleStatus: needsSaleStatus,
    page,
    jumpPage,
    restorePage,
    setSearchQuery,
    setPublisherFilter,
    setGenreDropDown,
    setFilterField,
    setPriceRangeDropDown,
    setRegionFilter,
    setDeckFilter,
    setLowFilter,
    setTypeFilter,
    setSaleScope,
    setPlatformField,
    onLatestChange,
    onPriceRangeChange,
  });

  const catalogNotices = buildCatalogNotices(catalogIssues);
  const hasGameGridRoute = ["/allgames", "/switch", "/switch-2", "/playstation", "/steam"]
    .includes(currentPath);

  // ---- props for child components (Search + CardGroup) ----
  const SearchCmpProps = {
    onPlatformChange,
    onPlatformDrop,
    platformField,
    clearPriceRange,
    onPriceRangeDrop,
    searchQuery,
    setSearchQuery,
    clearGenre,
    onDropDownChange,
    onRegionChange,
  };

  const GameGridProps = {
    waitingForSteam: ((isSteamList && steamList.loading && !steamList.error) || (partial && Boolean(searchQuery || publisherFilter || deckFilter || lowFilter ||
      filterField || latestDropDown !== "Popular" || priceRangeDropDown !== "All Price Range"))),
    waitingForSwitch: (isSwitchList && switchList.loading && !switchList.error)
      || (comingSoonAllGames && comingSoonSwitch.loading && !comingSoonSwitch.error),
    steamError: isSteamList && steamList.error,
    onSteamRetry: steamList.retry,
    switchError: (isSwitchList && switchList.error)
      || (comingSoonAllGames && comingSoonSwitch.error),
    onSwitchRetry: isSwitchList ? switchList.retry : comingSoonSwitch.retry,
    waitingForPlaystation: isPlaystationList && playstationList.loading && !playstationList.error,
    playstationError: isPlaystationList && playstationList.error,
    onPlaystationRetry: playstationList.retry,
    filterPending: filterPending || routePending,
    catalogNotices,
    clearPriceRange,
    priceRangeDropDown,
    priceRangeLow,
    priceRangeField,
    onPriceRangeDrop,
    onPriceRangeChange,
    onPriceRangeBoundsChange,
    clearGenre,
    onPlatformDrop,
    onPlatformChange,
    platformDropDown,
    onLatestDrop,
    onLatestChange,
    latestDropDown,
    clearFilter,
    genreDropDown,
    onDropDownChange,
    onFilterChange,
    clearSearchChange,
    onRegionChange,
    regionFilter,
    searchQuery,
    publisherFilter,
    page,
    setSearchQuery,
    setPublisherFilter,
    jumpPage,
    restorePage,
    filteredReviews,
    pageData,
    maxPage,
    totalCount: filteredTotal,
    datam,
    deckFilter,
    lowFilter,
    setDeckFilter,
    setLowFilter,
    typeFilter,
    setTypeFilter,
    platformField,
    saleScope,
    effectiveSaleScope,
    defaultSaleScope: routeDefaultSaleScope,
    setSaleScope,
    // for ListPage init defaults
    setPlatformField,
    setPlatformDropDown,
    setRegionFilter,
  };

  // ---- route table (defaults + Helmet text per route) ----
  const ROUTES = createCatalogRoutes({
    switchGameCount: switchList.total ?? (isSwitchList ? switchRows.length : switchCatalog.length),
    playstationGameCount: playstationList.total ?? playstationDeals.length,
  });

  return (
    <>
      <ScrollToTop />
      <NaviBar darkMode={darkMode} setDarkMode={setDarkMode} />
      {!hasGameGridRoute && catalogNotices.length > 0 && (
        <div role="status" className="catalog-notice catalog-notice-page">
          {catalogNotices.map((notice, index) => (
            <span key={index}>
              {notice.text}{" "}
              {notice.retry && (
                <button type="button" onClick={notice.retry}>Retry</button>
              )}
            </span>
          ))}
        </div>
      )}

      <CatalogBackground
        steamCover={steamCover}
        switchCover={switchCover}
        playstationDeals={playstationDeals}
        playstationCover={playstationCover}
      />

      <Route exact path="/steam/games/:appid">
        <Suspense fallback={<RouteLoadingFallback />}>
          <SteamDetailsPage />
        </Suspense>
      </Route>

      {/* Home */}
      <Route
        path="/"
        exact
        render={() => (
          <div>
            <Suspense fallback={<RouteLoadingFallback />}>
              <HomeSystemsPage
                reviewssw={switchCatalog}
                reviewsps={homePlaystationRows}
                steamCatalog={steamRows}
                switchHome={homeSwitch}
                steamHome={homeSteam}
                playstationHome={homePlaystation}
                homeStatus={homeStatus}
                datam={datam}
                {...SearchCmpProps}
              />
            </Suspense>
            <Helmet>
              <meta charSet="utf-8" />
              <title>{`May Sale Ba? - Nintendo Switch, PlayStation, and Steam deals in the Philippines`}</title>
              <meta
                name="description"
                content="Track the latest Nintendo Switch, PlayStation, and Steam deals in the Philippines with price comparisons in PHP."
              />
              <meta
                name="keywords"
                content="Nintendo Switch deals Philippines, PlayStation deals Philippines, Steam deals Philippines, game deals Philippines, Nintendo sale PHP, PlayStation discounts PHP, Steam sale PHP"
              />
              <link rel="canonical" href="https://maysaleba.com/" />
              <meta name="robots" content="index,follow" />
              <meta property="og:title" content="May Sale Ba? - Nintendo Switch, PlayStation, and Steam deals in the Philippines" />
              <meta
                property="og:description"
                content="Track the latest Nintendo Switch, PlayStation, and Steam deals in the Philippines with price comparisons in PHP."
              />
              <meta property="og:url" content="https://maysaleba.com/" />
              <meta property="og:type" content="website" />
            </Helmet>
          </div>
        )}
      />

      {/* List routes */}
      {ROUTES.map((r) => (
        <Route
          key={r.path}
          path={r.path}
          exact
          render={() => (
            <ListPage
              defaults={r.defaults}
              SearchCmpProps={SearchCmpProps}
              GameGridProps={GameGridProps}
              HelmetProps={r.helmet}
            />
          )}
        />
      ))}

      {/* Detail page */}
      <Route
        path="/games/:games"
        exact
        render={({ match }) => (
          <div>
            <Suspense fallback={<RouteLoadingFallback />}>
              <GameDetailsPage makeswitch={makeswitch} datam={datam} match={match} />
            </Suspense>
          </div>
        )}
      />

      {/* Gift Cards */}
      <Route
        path="/giftcards"
        render={() => (
          <div>
            <Suspense fallback={<RouteLoadingFallback />}>
              <GiftCards searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
            </Suspense>
            <Helmet>
              <meta charSet="utf-8" />
              <title>Gift Cards and Digital Store Help | May Sale Ba?</title>
              <meta
                name="description"
                content="Learn about gift card options and digital purchase guidance for Nintendo Switch, PlayStation, and Steam deals in the Philippines."
              />
              <link rel="canonical" href="https://maysaleba.com/giftcards" />
              <meta name="robots" content="index,follow" />
              <meta property="og:title" content="Gift Cards and Digital Store Help | May Sale Ba?" />
              <meta
                property="og:description"
                content="Learn about gift card options and digital purchase guidance for Nintendo Switch, PlayStation, and Steam deals in the Philippines."
              />
              <meta property="og:url" content="https://maysaleba.com/giftcards" />
              <meta property="og:type" content="website" />
            </Helmet>
          </div>
        )}
      />

      {/* FAQ */}
      <Route
        path="/faq"
        render={() => (
          <div>
            <Suspense fallback={<RouteLoadingFallback />}>
              <FAQ searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
            </Suspense>
            <Helmet>
              <meta charSet="utf-8" />
              <meta property="og:title" content="FAQ - Nintendo, PlayStation, and Steam Deal Questions | May Sale Ba?" />
              <meta
                property="og:description"
                content="Find answers about Nintendo Switch, PlayStation, and Steam deals, buying tips, and regional pricing in the Philippines."
              />
              <meta property="og:url" content="https://maysaleba.com/faq" />
              <meta property="og:type" content="website" />
              <title>FAQ - Nintendo, PlayStation, and Steam Deal Questions | May Sale Ba?</title>
              <meta
                name="description"
                content="Find answers about Nintendo Switch, PlayStation, and Steam deals, buying tips, and regional pricing in the Philippines."
              />
              <link rel="canonical" href="https://maysaleba.com/faq" />
              <meta name="robots" content="index,follow" />
            </Helmet>
          </div>
        )}
      />

      {/* Pasabuy */}
      <Route
        path="/pasabuy"
        render={() => (
          <div>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Pasabuy searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
            </Suspense>
            <Helmet>
              <meta charSet="utf-8" />
              <meta property="og:title" content="Pasabuy Guide for Nintendo, PlayStation, and Steam Purchases | May Sale Ba?" />
              <meta
                property="og:description"
                content="Learn how Pasabuy works for Nintendo Switch, PlayStation, and Steam purchases in the Philippines and other regions."
              />
              <meta property="og:url" content="https://maysaleba.com/pasabuy" />
              <meta property="og:type" content="website" />
              <title>Pasabuy Guide for Nintendo, PlayStation, and Steam Purchases | May Sale Ba?</title>
              <meta
                name="description"
                content="Learn how Pasabuy works for Nintendo Switch, PlayStation, and Steam purchases in the Philippines and other regions."
              />
              <link rel="canonical" href="https://maysaleba.com/pasabuy" />
              <meta name="robots" content="index,follow" />
            </Helmet>
          </div>
        )}
      />
<Route
  path="/flip"
  exact
  render={() => (
    <div>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Flip />
      </Suspense>
      <Helmet>
        <meta property="og:title" content="Coin Flip Game | May Sale Ba?" />
        <meta
          property="og:description"
          content="Try a simple coin flip game while browsing Nintendo, PlayStation, and Steam deals in the Philippines."
        />
        <meta property="og:url" content="https://maysaleba.com/flip" />
        <meta property="og:type" content="website" />
        <title>Coin Flip Game | May Sale Ba?</title>
        <meta
          name="description"
          content="Try a simple coin flip game while browsing Nintendo, PlayStation, and Steam deals in the Philippines."
        />
        <link rel="canonical" href="https://maysaleba.com/flip" />
        <meta name="robots" content="index,follow" />
      </Helmet>
    </div>
  )}
/>

      {/* Price alert watchlist (token link, never indexed) */}
      <Route
        path="/watchlist"
        exact
        render={() => (
          <div>
            <Suspense fallback={<RouteLoadingFallback />}>
              <WatchlistPage />
            </Suspense>
            <Helmet>
              <title>My Watchlist - May Sale Ba?</title>
              <meta name="robots" content="noindex,nofollow" />
              <meta name="referrer" content="no-referrer" />
            </Helmet>
          </div>
        )}
      />

    </>


  );
}
