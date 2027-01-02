import React from "react";
import ReactDOM from "react-dom";
import { Helmet } from "react-helmet";
import { Simulate } from "react-dom/test-utils";
import { MemoryRouter, Route, Link } from "react-router-dom";
import { remainingLabel } from "./SteamSaleEnd";
import SteamDetailsPage from "./SteamDetailsPage";
import GameGrid from "./GameGrid";
import { isDefaultSteamPage, steamListSource, toSteamCard, useSteamGame } from "./utils/steamCatalog";
import { createCatalogFilterContext, matchesCatalogFilters } from "./utils/catalogFilters";
import { CATALOG_SORTERS } from "./utils/catalogSorting";

jest.mock("./utils/steamCatalog", () => ({
  ...jest.requireActual("./utils/steamCatalog"),
  useSteamGame: jest.fn(),
}));

const games = [
    { appid: "1", steam_rank: 1, title: "One", MainStory: "12.34", MainExtra: "20.5", Completionist: "35.86", steam_deck_status: "Verified", low_status: "matches_low", original_price: "₱1,300.01", expiration_date: "2099-01-04T18:00:00Z", short_description: "First game", genres: ["RPG"], screenshots: ["screen.1920x1080.jpg", "second.1920x1080.jpg"], image_url: "https://example.com/1/library_600x900_2x.jpg", discount: 70, final_price_php: 90.25, review_count: 3, review_percent: 90 },
    { appid: "2", steam_rank: 4, title: "Two", low_status: "new_low", image_url: "https://example.com/2/cover.jpg", discount: 50, final_price_php: 50, review_count: 5 },
];
const steamCatalog = games.map(toSteamCard);

beforeEach(() => {
  useSteamGame.mockImplementation(appid => ({ item: games.find(game => game.appid === appid) }));
});

function SteamGridFixture() {
  return <GameGrid platformDropDown="Steam" filteredReviews={steamCatalog}
    pageData={() => steamCatalog} setLowFilter={jest.fn()} priceRangeField={99999}
    latestDropDown="Popular" priceRangeDropDown="All Price Range" genreDropDown="All Genres" />;
}

test("Steam uses the shared catalog filters and card links", () => {
  const root = document.createElement("div");
  ReactDOM.render(<MemoryRouter><SteamGridFixture /></MemoryRouter>, root);
  const links = () => Array.from(root.querySelectorAll(".steam-grid a"), a => a.pathname);
  const one = "/steam/games/1";
  const two = "/steam/games/2";
  expect(links()).toEqual([one, two]);
  expect(root.querySelector(".steam-grid.row-cols-2.row-cols-lg-5")).toBeTruthy();
  // Filters are hidden behind the collapsible "Filters" toggle by default.
  const collapseToggle = root.querySelector(".filter-collapse-toggle");
  expect(collapseToggle).toBeTruthy();
  expect(collapseToggle.getAttribute("aria-expanded")).toBe("false");
  expect(root.querySelector(".filter-bar")).toBeNull();
  Simulate.click(collapseToggle);
  for (const id of ["platform", "latest", "deck", "price", "genre", "lows"]) {
    expect(root.querySelector("#dd-" + id)).toBeTruthy();
  }
  expect(root.querySelector("#dd-cheapest")).toBeNull();
  const card = root.querySelector(".steam-grid .card-link .card");
  const cover = card.querySelector(".card-img-foreground");
  expect(cover.src).toBe("https://images.weserv.nl/?url=https%3A%2F%2Fexample.com%2F1%2Flibrary_600x900_2x.jpg&w=240&output=webp&q=70");
  expect(card.querySelector(".card-img-background")).toBeNull();
  expect(card.querySelector(".loading-spinner")).toBeTruthy();
  Simulate.error(cover);
  expect(card.querySelector(".card-img-foreground").src).toBe("https://example.com/1/library_600x900_2x.jpg");
  Simulate.error(card.querySelector(".card-img-foreground"));
  expect(card.querySelector(".card-img-foreground").src).toBe("https://images.weserv.nl/?url=https%3A%2F%2Fexample.com%2F1%2Flibrary_600x900.jpg&w=240&output=webp&q=70");
  Simulate.error(card.querySelector(".card-img-foreground"));
  expect(card.querySelector(".card-img-foreground").src).toBe("https://example.com/1/library_600x900.jpg");
  expect(card.querySelector(".loading-spinner")).toBeTruthy();
  Simulate.load(card.querySelector(".card-img-foreground"));
  expect(card.querySelector(".loading-spinner")).toBeNull();
  expect(card.querySelector(".card-title").textContent).toBe("One");
  expect(card.querySelector(".badge.bg-danger").textContent).toBe("-70%");
  expect(card.querySelector(".phregion-logo").textContent).toBe("₱91");
  expect(card.querySelector(".price-light").textContent).toBe("₱1301");
  expect(card.querySelector(".sale-countdown-badge").textContent).toMatch(/^\d+d left$/);
  expect(card.querySelector(".low-tag-subtle").textContent).toBe("Matches Low");
  expect(root.querySelector('a[href="/steam/games/2"] .low-tag-new').textContent).toBe("New Low");
  expect(card.querySelector(".steam-deck-icon").alt).toBe("Steam Deck: Verified");
  expect(root.querySelector('a[href="/steam/games/2"] .steam-deck-icon').alt).toBe("Steam Deck: Unknown");
  expect(card.querySelector(".metacritic-score")).toBeNull();
  ReactDOM.unmountComponentAtNode(root);
});

test("clicking a Steam card opens its details and purchase link", () => {
  const root = document.createElement("div");
  ReactDOM.render(
    <MemoryRouter initialEntries={["/steam"]}>
      <Route exact path="/steam"><SteamGridFixture /></Route>
      <Route exact path="/steam/games/:appid"><SteamDetailsPage /></Route>
    </MemoryRouter>, root
  );
  Simulate.click(root.querySelector(".steam-grid .card-link"), { button: 0 });
  expect(root.querySelector("h1").textContent).toBe("ONE");
  expect(root.querySelector("time").textContent).toMatch(/SALE ENDS: .*5.*2099.*PHT/);
  const deadline = root.querySelector("time").textContent;
  expect(deadline).toBe(deadline.toUpperCase());
  expect(root.querySelector(".sale-countdown-badge")).toBeNull();
  expect(root.querySelector("table .gold-medal-logo")).toBeTruthy();
  expect(root.querySelector("table.item-price-table .region-price-action .price").firstChild.textContent).toBe("₱91");
  expect(root.querySelector("table .price > del").textContent).toBe("₱1301");
  expect(root.querySelector("table").textContent).not.toContain("%");
  expect(root.querySelector(".hltb-main").textContent).toBe("MAIN STORY12h");
  expect(root.querySelector(".hltb-extra").textContent).toBe("MS+EXTRA21h");
  expect(root.querySelector(".hltb-complete").textContent).toBe("COMPLETE36h");
  expect(root.textContent).toContain("First game");
  expect(root.querySelector(".platform-pill").textContent).toBe("Steam");
  expect(root.querySelector(".steam-deck-icon").title).toBe("Steam Deck: Verified");
  expect(root.querySelector(".additional-overlay").textContent).toBe("PC");
  expect(root.textContent).toContain("RPG");
  const screenshot = root.querySelector(".carousel img");
  expect(screenshot.src).toBe("https://images.weserv.nl/?url=screen.600x338.jpg&w=600&output=webp&q=75");
  expect(root.querySelector(".steam-previews img").src).toContain("&w=160&");
  const spinner = img => img.parentElement.querySelector(".loading-spinner");
  const thumb = root.querySelector(".steam-previews img");
  expect(spinner(thumb)).toBeTruthy();
  Simulate.load(thumb);
  expect(spinner(thumb)).toBeNull();
  Simulate.error(screenshot);
  expect(spinner(screenshot)).toBeTruthy();
  expect(screenshot.getAttribute("src")).toBe("screen.600x338.jpg");
  Simulate.load(screenshot);
  expect(spinner(screenshot)).toBeNull();
  Simulate.click(root.querySelector(".steam-zoom"));
  expect(document.querySelector(".steam-viewer img").src).toContain("&w=960&");
  const enlarged = document.querySelector(".steam-viewer img");
  expect(spinner(enlarged)).toBeTruthy();
  Simulate.error(enlarged);
  Simulate.error(enlarged);
  expect(document.querySelector(".steam-viewer .steam-screenshot-error")).toBeTruthy();
  Simulate.click(document.querySelector(".steam-viewer-close"));
  const actions = root.querySelector("table td:last-child .btn-secondary");
  expect(actions.querySelector("a + a").hostname).toBe("www.eneba.com");
  expect(actions.querySelector("img[alt='Eneba']")).toBeTruthy();
  expect(root.querySelector("table a").href).toBe("https://store.steampowered.com/app/1/?cc=ph");
  ReactDOM.unmountComponentAtNode(root);
});

test("Steam countdown switches units and stops at expiry", () => {
  expect(remainingLabel(86400000)).toBe("1d left");
  expect(remainingLabel(7200000)).toBe("2 hours left");
  expect(remainingLabel(60000)).toBe("1 minute left");
  expect(remainingLabel(0)).toBe("Sale ended");
});

test("the detail background follows Steam navigation without a reload", () => {
  const root = document.createElement("div");
  ReactDOM.render(
    <MemoryRouter initialEntries={["/steam/games/1"]}>
      <Link id="next-game" to="/steam/games/2">Next game</Link>
      <Route path="/steam/games/:appid"><SteamDetailsPage /></Route>
    </MemoryRouter>, root
  );
  const background = () => root.querySelector(".game-detail-background").style.backgroundImage;
  const cover = () => root.querySelector(".game-cover-card .card-img-foreground");
  expect(cover().src).toBe("https://images.weserv.nl/?url=https%3A%2F%2Fexample.com%2F1%2Flibrary_600x900_2x.jpg&w=240&output=webp&q=70");
  expect(background()).toContain(cover().src);
  Simulate.error(cover());
  expect(cover().src).toBe("https://example.com/1/library_600x900_2x.jpg");
  expect(background()).toContain(cover().src);
  Simulate.error(cover());
  expect(cover().src).toBe("https://images.weserv.nl/?url=https%3A%2F%2Fexample.com%2F1%2Flibrary_600x900.jpg&w=240&output=webp&q=70");
  expect(background()).toContain(cover().src);
  Simulate.error(cover());
  expect(cover().src).toBe("https://example.com/1/library_600x900.jpg");
  expect(background()).toContain(cover().src);
  Simulate.load(cover());
  expect(root.querySelector(".game-cover-art .loading-spinner")).toBeNull();
  Simulate.click(root.querySelector("#next-game"), { button: 0 });
  expect(root.querySelector(".game-cover-art .loading-spinner")).toBeTruthy();
  expect(cover().src).toContain("%2F2%2Fcover.jpg&w=240");
  expect(background()).toContain(cover().src);
  ReactDOM.unmountComponentAtNode(root);
});

test("Steam supports shared filtering and price sorting without exchange rates", () => {
  const context = createCatalogFilterContext({
    filterField: "Role-Playing, RPG", searchQuery: " ONE ", publisherFilter: "",
    routePlatformField: "Steam", regionFilter: { include: ["PH"], available: [], exclude: [] },
    priceRangeField: 100, priceRangeLow: 0, priceRangeDropDown: "Under 100",
  });
  const match = options => steamCatalog.filter(game => matchesCatalogFilters(game, { ...context, ...options }, {}));
  expect(match({})).toEqual([steamCatalog[0]]);
  expect(match({ deckFilter: "Verified" })).toEqual([steamCatalog[0]]);
  expect(match({ deckFilter: "Playable" })).toEqual([]);
  expect(match({ priceRangeField: 80 })).toEqual([]);
  expect(match({ lowFilter: "new_low" })).toEqual([]);
  expect(match({ lowFilter: "not_low" })).toEqual([]);
  expect(matchesCatalogFilters({ ...steamCatalog[0], low_status: null },
    { ...context, lowFilter: "not_low" }, {})).toBe(true);
  expect([...steamCatalog].sort(CATALOG_SORTERS["Price \u2191"]).map(g => g.appid)).toEqual(["2", "1"]);
  expect([...steamCatalog].sort(CATALOG_SORTERS["Price \u2193"]).map(g => g.appid)).toEqual(["1", "2"]);
});

test("Steam list loads small page chunks for the default views", () => {
  expect(steamListSource({ sort: "Popular", page: 1 })).toMatchObject({
    kind: "chunk", offset: 0, path: expect.stringContaining("/popular-0.json.gz"),
  });
  expect(steamListSource({ sort: "Popular", page: 11 })).toMatchObject({
    kind: "chunk", offset: 400, path: expect.stringContaining("/popular-1.json.gz"),
  });
  expect(steamListSource({ sort: "New Discounts", page: 1 })).toMatchObject({
    kind: "chunk", offset: 0, path: expect.stringContaining("/new-discounts-0.json.gz"),
  });
  expect(steamListSource({ sort: "Best Deals", page: 1 })).toMatchObject({ kind: "catalog" });
  expect(steamListSource({ sort: "Popular", page: 1, searchQuery: "elden" })).toMatchObject({ kind: "catalog" });
  expect(steamListSource({ sort: "Popular", page: 1, priceRangeDropDown: "Under 100" })).toMatchObject({ kind: "catalog" });
  expect(steamListSource({ lowFilter: "new_low" })).toMatchObject({
    kind: "lows", path: expect.stringContaining("/lows.json.gz"),
  });
  expect(steamListSource({ lowFilter: "new_low", searchQuery: "elden", page: 3 })).toMatchObject({ kind: "lows" });
  expect(steamListSource({ lowFilter: "not_low" })).toMatchObject({ kind: "catalog" });
});

test("chunk cards use the catalog last rank for score math", () => {
  const [card] = [{ steam_rank: 51, discount: 50 }]
    .map((game, index, rows) => toSteamCard(game, index, rows, 101));
  expect(card.bestDealScore).toBeCloseTo(30, 6);
  expect(card.newDiscountScore).toBeCloseTo(30, 6);
});

test("Popular follows ascending Steam rank even when review counts favor another game", () => {
  const sorted = [...steamCatalog].reverse().sort(CATALOG_SORTERS.Popular);
  expect(sorted.map(game => game.appid)).toEqual(["1", "2"]);
  expect(sorted.map(game => game.review_count)).toEqual([3, 5]);
});

test("Steam only previews the default first page", () => {
  expect(isDefaultSteamPage("")).toBe(true);
  expect(isDefaultSteamPage("?sort=Popular&price=All+Price+Range&genre=All+Genres&page=1")).toBe(true);
  for (const query of ["s=Elden", "deck=verified", "low=new_low", "publisher=a", "page=2",
    "genre=RPG", "sort=Top+Rated", "price=Under+100"]) {
    expect(isDefaultSteamPage("?" + query)).toBe(false);
  }
});

test("Steam Top Rated and Popular follow Steam rank regardless of review scores", () => {
  const rows = [
    { steam_rank: 8, review_percent: 99, review_count: 10000 },
    { steam_rank: 1, review_count: 0 },
    { steam_rank: 4, review_percent: 100, review_count: 10 },
  ].map(toSteamCard);
  for (const sort of ["Popular", "Top Rated"]) {
    expect([...rows].sort(CATALOG_SORTERS[sort]).map(g => g.steam_rank)).toEqual([1, 4, 8]);
  }
  expect(rows[2].reviewConfidence).toBeCloseTo(0.72246, 4);
  expect(CATALOG_SORTERS["Top Rated"]({ SCORE: 90 }, { SCORE: 95 })).toBe(5);
});

test("a future popularity override leaves Steam Top Rated in Steam order", () => {
  const rows = [steamCatalog[0], { ...steamCatalog[1], Popularity: 100 }];
  expect([...rows].sort(CATALOG_SORTERS.Popular)[0].appid).toBe("2");
  expect([...rows].sort(CATALOG_SORTERS["Top Rated"])[0].appid).toBe("1");
});

test("Steam Best Deals combines discount, Wilson score, rank and historical lows", () => {
  const rows = [
    { steam_rank: 1, discount: 80, review_count: 10000, review_percent: 98, low_status: "new_low" },
    { steam_rank: 51, discount: 90, low_status: "matches_low" },
    { steam_rank: 101, discount: 95 },
  ].map(toSteamCard);
  expect(rows[0].bestDealScore).toBeCloseTo(32 + 30 * rows[0].reviewConfidence + 20 + 10);
  expect(rows[1].bestDealScore).toBe(36 + 10 + 5);
  expect(rows[2].bestDealScore).toBe(38);
  expect(rows.reverse().sort(CATALOG_SORTERS["Best Deals"]).map(g => g.discount)).toEqual([80, 90, 95]);
  expect(CATALOG_SORTERS["Best Deals"]({ Popularity: 10 }, { Popularity: 20 })).toBe(10);
});

test("Steam New Discounts ranks by detection time before weighting games in the same batch", () => {
  const older = "2026-12-17T08:00:00Z";
  const newer = "2026-12-18T08:00:00Z";
  const rows = [
    { steam_rank: 1, sale_started: older, discount: 95, review_count: 5000, review_percent: 99 },
    { steam_rank: 51, sale_started: newer, discount: 50, review_count: 500, review_percent: 95, low_status: "matches_low" },
    { steam_rank: 80, discount: 90, low_status: "new_low" },
    { steam_rank: 101, sale_started: newer, discount: 90, review_count: 2, review_percent: 100 },
  ].map(toSteamCard);
  const sort = CATALOG_SORTERS["New Discounts"];
  expect(rows[1].newDiscountScore).toBeCloseTo(20 + 30 * rows[1].reviewConfidence + 10 + 5);
  expect(rows.sort(sort).map(g => g.steam_rank)).toEqual([51, 101, 1, 80]);
  expect(sort({ SaleStarted: older, SCORE: 90 }, { SaleStarted: older, SCORE: 95 })).toBe(5);
});

test("Steam details show an accessible spinner without visible loading text", () => {
  useSteamGame.mockReturnValue({ loading: true });
  const root = document.createElement("div");
  ReactDOM.render(
    <MemoryRouter initialEntries={["/steam/games/1"]}>
      <Route path="/steam/games/:appid"><SteamDetailsPage /></Route>
    </MemoryRouter>, root
  );
  expect(root.querySelector('[role="status"][aria-label="Loading game"] .loading-spinner')).toBeTruthy();
  expect(root.textContent).toBe("");
  ReactDOM.unmountComponentAtNode(root);
});

test("Steam details mark no-deal pages noindex,follow", () => {
  useSteamGame.mockReturnValue({
    item: { appid: "9", title: "Gone", final_price_php: null, expiration_date: null, onSale: false },
  });
  const root = document.createElement("div");
  ReactDOM.render(
    <MemoryRouter initialEntries={["/steam/games/9"]}>
      <Route path="/steam/games/:appid"><SteamDetailsPage /></Route>
    </MemoryRouter>, root
  );
  const robots = Helmet.peek().metaTags.find((tag) => tag.name === "robots");
  expect(robots?.content).toBe("noindex,follow");
  ReactDOM.unmountComponentAtNode(root);

  useSteamGame.mockReturnValue({
    item: { appid: "1", title: "One", final_price_php: 90.25, expiration_date: "2099-01-04T18:00:00Z", onSale: true },
  });
  ReactDOM.render(
    <MemoryRouter initialEntries={["/steam/games/1"]}>
      <Route path="/steam/games/:appid"><SteamDetailsPage /></Route>
    </MemoryRouter>, root
  );
  const onSaleRobots = Helmet.peek().metaTags.find((tag) => tag.name === "robots");
  expect(onSaleRobots?.content).toBe("index,follow");
  ReactDOM.unmountComponentAtNode(root);
});
