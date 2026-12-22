import React from "react";
import ReactDOM from "react-dom";
import { Simulate } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import GameGrid from "./GameGrid";
import { toSteamCard } from "./utils/steamCatalog";

const cards = [
  {
    appid: "1",
    steam_rank: 1,
    title: "One",
    final_price_php: 90.25,
    discount: 70,
    review_count: 3,
    review_percent: 90,
  },
  {
    appid: "2",
    steam_rank: 4,
    title: "Two",
    final_price_php: 50,
    discount: 50,
    review_count: 5,
  },
].map(toSteamCard);

function renderGrid(overrides = {}) {
  const root = document.createElement("div");
  const jumpPage = jest.fn();
  ReactDOM.render(
    <MemoryRouter initialEntries={["/steam"]}>
      <GameGrid
        platformDropDown="Steam"
        filteredReviews={cards}
        pageData={() => cards}
        page={1}
        maxPage={2}
        totalCount={80}
        jumpPage={jumpPage}
        setLowFilter={jest.fn()}
        priceRangeField={99999}
        latestDropDown="Popular"
        priceRangeDropDown="All Price Range"
        genreDropDown="All Genres"
        {...overrides}
      />
    </MemoryRouter>,
    root
  );
  return { root, jumpPage };
}

beforeEach(() => {
  window.history.replaceState({}, "", "/steam");
});

test("pagination renders real links that keep the current filters", () => {
  const { root, jumpPage } = renderGrid();
  const pageTwo = root.querySelector('.pagination a[href*="page=2"]');
  expect(pageTwo).toBeTruthy();
  expect(pageTwo.getAttribute("href")).toBe(
    "/steam?genre=All+Genres&sort=Popular&price=All+Price+Range&page=2"
  );

  const pageOne = root.querySelector('.pagination a[href*="page=1"]') ||
    root.querySelector('.pagination a[aria-current="true"]');
  expect(pageOne.getAttribute("href")).not.toContain("page=");

  Simulate.click(pageTwo, { button: 0 });
  expect(jumpPage).toHaveBeenCalledWith(2);
  ReactDOM.unmountComponentAtNode(root);
});

test("pagination links carry the active search and region filters", () => {
  const { root } = renderGrid({
    searchQuery: "hollow",
    regionFilter: { include: ["US"], available: [], exclude: [] },
  });
  const pageTwo = root.querySelector('.pagination a[href*="page=2"]');
  expect(pageTwo.getAttribute("href")).toBe(
    "/steam?s=hollow&genre=All+Genres&sort=Popular&price=All+Price+Range&regionIn=US&region=US&page=2"
  );
  ReactDOM.unmountComponentAtNode(root);
});
