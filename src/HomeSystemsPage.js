import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@iconify/react";
import GameCard from "./GameCard";
import Search from "./Search";
import SteamGameCard from "./SteamGameCard";
import { useSaleClock } from "./SteamSaleEnd";
import { CATALOG_SORTERS } from "./utils/catalogSorting";
import { prefetchDetailChunks } from "./utils/gamePrefetch";
import "./Cards.css";
import "./HomeSystems.css";

// POC for the new home page: Switch and PlayStation side by side with compact
// horizontal cards (cover left, details right), and Steam below them at full
// width so its taller portrait covers do not stretch the other two panels.
const CONSOLE_PREVIEW_COUNT = 10;
const SWITCH_PREVIEW_COUNT = 5;
const STEAM_PREVIEW_COUNT = 10;

const TRENDING_QUERY = "?sort=Popular";
// Home Switch sections combine Switch 1 + Switch 2 and have dedicated chunk
// families: combined trending/new discounts on /switch with both platforms
// selected, and per-platform latest releases on /switch and /switch-2.
const SWITCH_TRENDING_QUERY = "?platforms=Switch%2CSwitch+2&sort=Popular&show=all";
// New Discounts stays on-sale only so its combined home-new-discounts chunk
// (built from deals) still applies on the all-games /switch route.
const SWITCH_NEW_QUERY = "?platforms=Switch%2CSwitch+2&sort=New+Discounts&show=sale";
const NEW_QUERY = "?sort=New+Discounts";
const LATEST_QUERY = "?sort=New+Releases&show=all";

const PLAYSTATION_SYSTEM = {
  key: "playstation", label: "PlayStation", icon: "bi:playstation", route: "/playstation",
};
const SWITCH_SYSTEM = { key: "switch", label: "Switch", icon: "mdi:nintendo-switch", route: "/switch" };

const STEAM_SYSTEM = { key: "steam", label: "Steam", icon: "bi:steam", route: "/steam" };

function isValidSale(row) {
  const started = row?.SaleStarted;
  if (!started || started === "0000-00-00") return false;
  return !Number.isNaN(new Date(started).getTime());
}

function hasReviewScore(row) {
  const score = Number(row?.SCORE);
  return Number.isFinite(score) && score > 0;
}

// Keep only the first row per title so PS4/PS5 or bundle editions do not
// repeat inside a compact preview grid.
function uniqueByTitle(rows) {
  const seen = new Set();
  return rows.filter((row) => {
    const key = String(row?.Title || row?.title || "").trim().toLowerCase();
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// "Trending" matches the catalog Popular sort across every priced game when
// includeOffSale is set (Switch); "New" keeps the legacy home page quality
// filter (rated games only) and newest SaleStarted first.
function buildPreviewLists(rows, count, includeOffSale = false, includeRow = () => true) {
  const trendingRows = (includeOffSale ? rows : rows.filter(isValidSale)).filter(includeRow);
  const trending = uniqueByTitle(
    [...trendingRows].sort(CATALOG_SORTERS.Popular)
  ).slice(0, count);
  const fresh = uniqueByTitle(
    [...rows.filter(isValidSale)].filter(hasReviewScore).filter(includeRow)
      .sort(CATALOG_SORTERS["New Discounts"])
  ).slice(0, count);
  return { trending, fresh };
}

function isExcludedSwitchHomeCard(row) {
  const type = String(row?.ESRBRating || row?.dlcType || "").trim().toUpperCase();
  return ["INDIVIDUAL", "DLC"].includes(type);
}

function buildLatestReleaseLists(rows, count) {
  const released = rows.filter((row) => {
    const time = new Date(row?.ReleaseDate).getTime();
    return !isExcludedSwitchHomeCard(row) && Number.isFinite(time) && time <= Date.now();
  });
  const latest = (platform) => uniqueByTitle(
    released
      .filter((row) => row.platform === platform)
      .sort((a, b) => new Date(b.ReleaseDate) - new Date(a.ReleaseDate))
  ).slice(0, count);
  return {
    switch1: latest("Nintendo Switch"),
    switch2: latest("Nintendo Switch 2"),
  };
}

// On-sale rows including platform variants (Switch vs Switch 2, PS4 vs PS5).
// This matches the route totals so the home page and /switch, /playstation,
// /steam, /allgames all report the same deal counts.
function countDeals(rows) {
  return rows.filter(isValidSale).length;
}

// Prefer the compact home.json.gz summary ({ count, total, trending, new })
// exported by the data repos; fall back to the full catalog rows when it is
// unavailable. `total` is the raw row count matching the route stats; older
// exports only have the deduplicated `count`, which is kept as a fallback.
function resolvePreview(home, rows, count, includeOffSale = false, includeRow = () => true) {
  if (home && Array.isArray(home.trending) && Array.isArray(home.new)) {
    const rawTotal = Number(home.total);
    const total = Number.isFinite(rawTotal) && rawTotal > 0
      ? rawTotal
      : Number(home.count) || 0;
    return {
      count: total,
      // The exported summary is capped at its own preview count; honour the
      // page's requested count so changing it never relies on the export size.
      trending: home.trending.filter(includeRow).slice(0, count),
      fresh: home.new.filter(includeRow).slice(0, count),
    };
  }
  const { trending, fresh } = buildPreviewLists(rows, count, includeOffSale, includeRow);
  // Switch counts every priced game (on sale + off sale) like the exported
  // home.totalAll; other systems keep counting active deals.
  return { count: includeOffSale ? rows.length : countDeals(rows), trending, fresh };
}

function ConsoleCard({ review, datam }) {
  return (
    <GameCard
      {...review}
      datam={datam}
      Score={review.SCORE}
      Discount={review.PercentOff}
      Genre={review.genre}
      Platform={review.platform}
      hideBundleBadge
      compactTags
    />
  );
}

function Block({ label, route, query, emptyLabel, children }) {
  return (
    <div className="home-system-block">
      <div className="home-system-subhead">
        <span>{label}</span>
        {/* react-router v5 only reads navigation state from the `to` object;
            a separate `state` prop (v6 API) is ignored and would skip ScrollToTop. */}
        <Link
          to={{ pathname: route, search: query, state: { scrollToTop: true } }}
          className="home-system-link"
        >
          See all →
        </Link>
      </div>
      {children || <p className="home-system-empty">{emptyLabel}</p>}
    </div>
  );
}

function PanelNotice({ notice }) {
  if (!notice) return null;
  return (
    <div role="status" className="catalog-notice home-system-notice">
      <span className="catalog-notice-item">
        {notice.text}
        {notice.retry && (
          <button type="button" onClick={notice.retry}>Retry</button>
        )}
      </span>
    </div>
  );
}

function PanelLoading() {
  return <p className="home-system-empty">Loading deals&hellip;</p>;
}

function ConsolePanel({ system, rows, home, datam, status = {} }) {
  const { loading = false, notice = null } = status || {};
  const includeOffSale = system.key === "switch";
  const trendingQuery = includeOffSale ? SWITCH_TRENDING_QUERY : TRENDING_QUERY;
  const { trending, fresh } = resolvePreview(
    home, rows, CONSOLE_PREVIEW_COUNT, includeOffSale
  );
  const blocking = Boolean(notice?.blocking);

  const render = (games) =>
    games.map((review, index) => (
      <ConsoleCard
        key={`${review.Slug || review.Title}-${index}`}
        review={review}
        datam={datam}
      />
    ));

  return (
    <section className="home-system-panel" aria-label={`${system.label} deals`}>
      <PanelNotice notice={notice} />
      {loading ? (
        <PanelLoading />
      ) : blocking ? null : (
        <div className="home-playstation-columns">
          <Block
            label="Trending Games"
            route={system.route}
            query={trendingQuery}
            emptyLabel="No active deals."
          >
            {trending.length ? <div className="home-games-list">{render(trending)}</div> : null}
          </Block>
          <Block
            label="New Discounts"
            route={system.route}
            query={NEW_QUERY}
            emptyLabel="No new deals."
          >
            {fresh.length ? <div className="home-games-list">{render(fresh)}</div> : null}
          </Block>
        </div>
      )}
    </section>
  );
}

function SwitchPanel({ rows, home, datam, status = {} }) {
  const { loading = false, notice = null } = status || {};
  const { trending, fresh } = resolvePreview(
    home, rows, SWITCH_PREVIEW_COUNT, true, (row) => !isExcludedSwitchHomeCard(row)
  );
  const latest = Array.isArray(home?.latestSwitch) && Array.isArray(home?.latestSwitch2)
    ? {
        switch1: home.latestSwitch.filter((row) => !isExcludedSwitchHomeCard(row)).slice(0, SWITCH_PREVIEW_COUNT),
        switch2: home.latestSwitch2.filter((row) => !isExcludedSwitchHomeCard(row)).slice(0, SWITCH_PREVIEW_COUNT),
      }
    : buildLatestReleaseLists(rows, SWITCH_PREVIEW_COUNT);
  const switchTrending = trending.slice(0, SWITCH_PREVIEW_COUNT);
  const switchFresh = fresh.slice(0, SWITCH_PREVIEW_COUNT);
  const blocking = Boolean(notice?.blocking);
  const render = (games) => games.map((review, index) => (
    <ConsoleCard
      key={`${review.Slug || review.Title}-${index}`}
      review={review}
      datam={datam}
    />
  ));

  return (
    <section className="home-system-panel home-switch-panel" aria-label="Nintendo Switch games">
      <PanelNotice notice={notice} />
      {loading ? <PanelLoading /> : blocking ? null : (
        <div className="home-switch-sections">
          <Block
            label="Trending Games"
            route={SWITCH_SYSTEM.route}
            query={SWITCH_TRENDING_QUERY}
            emptyLabel="No trending games."
          >
            {switchTrending.length ? <div className="home-games-list">{render(switchTrending)}</div> : null}
          </Block>
          <Block
            label="New Discounts"
            route={SWITCH_SYSTEM.route}
            query={SWITCH_NEW_QUERY}
            emptyLabel="No new discounts."
          >
            {switchFresh.length ? <div className="home-games-list">{render(switchFresh)}</div> : null}
          </Block>
          <Block
            label="New Switch Games"
            route={SWITCH_SYSTEM.route}
            query={LATEST_QUERY}
            emptyLabel="No recent Switch releases."
          >
            {latest.switch1.length ? <div className="home-games-list">{render(latest.switch1)}</div> : null}
          </Block>
          <Block
            label="New Switch 2 Games"
            route="/switch-2"
            query={LATEST_QUERY}
            emptyLabel="No recent Switch 2 releases."
          >
            {latest.switch2.length ? <div className="home-games-list">{render(latest.switch2)}</div> : null}
          </Block>
        </div>
      )}
    </section>
  );
}

function SteamPanel({ rows, home, now, status = {} }) {
  const { loading = false, notice = null } = status || {};
  const { trending, fresh } = resolvePreview(home, rows, STEAM_PREVIEW_COUNT);
  const blocking = Boolean(notice?.blocking);

  const render = (games) =>
    games.map((review, index) => (
      <SteamGameCard
        key={review.appid}
        game={review}
        now={now}
        lazy={index >= 2}
        landscape
        compactTags
      />
    ));

  return (
    <section
      className="home-system-panel home-steam-panel"
      aria-label={`${STEAM_SYSTEM.label} deals`}
    >
      <PanelNotice notice={notice} />
      {loading ? (
        <PanelLoading />
      ) : blocking ? null : (
        <div className="home-steam-columns">
          <Block
            label="Trending Games"
            route={STEAM_SYSTEM.route}
            query={TRENDING_QUERY}
            emptyLabel="No active deals."
          >
            {trending.length ? (
              <div className="home-games-list home-steam-list">{render(trending)}</div>
            ) : null}
          </Block>
          <Block
            label="New Discounts"
            route={STEAM_SYSTEM.route}
            query={NEW_QUERY}
            emptyLabel="No new deals."
          >
            {fresh.length ? (
              <div className="home-games-list home-steam-list">{render(fresh)}</div>
            ) : null}
          </Block>
        </div>
      )}
    </section>
  );
}

const PLATFORM_TABS = [
  { key: "all", label: "All", icon: "mdi:view-grid-outline" },
  { key: "switch", label: "Switch", icon: SWITCH_SYSTEM.icon },
  { key: "playstation", label: "PlayStation", icon: PLAYSTATION_SYSTEM.icon },
  { key: "steam", label: "Steam", icon: STEAM_SYSTEM.icon },
];

// The selected platform tab survives navigation (e.g. opening a "See all"
// list and coming back) by being kept in sessionStorage.
const PLATFORM_TAB_STORAGE_KEY = "home-platform-tab";

function readStoredPlatform() {
  try {
    const stored = window.sessionStorage.getItem(PLATFORM_TAB_STORAGE_KEY);
    return PLATFORM_TABS.some((tab) => tab.key === stored) ? stored : "all";
  } catch {
    return "all";
  }
}

function storePlatform(key) {
  try {
    window.sessionStorage.setItem(PLATFORM_TAB_STORAGE_KEY, key);
  } catch {
    // Storage unavailable (private mode / quota); selection just won't persist.
  }
}

const HomeSystemsPage = ({
  reviewssw = [],
  reviewsps = [],
  steamCatalog = [],
  switchHome = null,
  steamHome = null,
  playstationHome = null,
  homeStatus = null,
  datam,
  ...searchProps
}) => {
  const now = useSaleClock(true);
  const [platform, setPlatform] = useState(readStoredPlatform);
  const selectPlatform = (key) => {
    setPlatform(key);
    storePlatform(key);
  };
  useEffect(() => {
    // Warm the lazy details chunks once the home page is idle so the first
    // card click does not wait for the chunk download.
    if (typeof window === "undefined") return undefined;
    if (window.requestIdleCallback) {
      const idle = window.requestIdleCallback(() => prefetchDetailChunks(), { timeout: 4000 });
      return () => window.cancelIdleCallback(idle);
    }
    const timer = window.setTimeout(prefetchDetailChunks, 2500);
    return () => window.clearTimeout(timer);
  }, []);
  const showSwitch = platform === "all" || platform === "switch";
  const showPlaystation = platform === "all" || platform === "playstation";
  const showSteam = platform === "all" || platform === "steam";
  return (
    <div className="home-systems-wrap">
      <div className="home-search">
        <Search {...searchProps} />
      </div>
      <div className="home-platform-tabs" role="tablist" aria-label="Filter by platform">
        {PLATFORM_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={platform === tab.key}
            aria-label={tab.label}
            title={tab.label}
            className={`home-platform-tab${platform === tab.key ? " is-active" : ""}`}
            onClick={() => selectPlatform(tab.key)}
          >
            {tab.icon && <Icon icon={tab.icon} width="16" aria-hidden="true" />}
            <span className="home-platform-tab-label">{tab.label}</span>
          </button>
        ))}
      </div>
      <div className="home-systems-top">
        {showSwitch && (
          <SwitchPanel
            rows={reviewssw}
            home={switchHome}
            status={homeStatus?.switch}
            datam={datam}
          />
        )}
        {showPlaystation && (
          <ConsolePanel
            system={PLAYSTATION_SYSTEM}
            rows={reviewsps}
            home={playstationHome}
            status={homeStatus?.playstation}
            datam={datam}
          />
        )}
      </div>
      {showSteam && (
        <SteamPanel
          rows={steamCatalog}
          home={steamHome}
          now={now}
          status={homeStatus?.steam}
        />
      )}
    </div>
  );
};

export default HomeSystemsPage;
