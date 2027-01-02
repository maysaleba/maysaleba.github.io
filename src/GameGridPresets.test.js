import React from "react";
import ReactDOM from "react-dom";
import { Simulate } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import GameGrid from "./GameGrid";

const EMPTY_REGION = { include: [], available: [], exclude: [] };

function renderGrid(props = {}) {
  const root = document.createElement("div");
  const handlers = {
    onPlatformChange: jest.fn(),
    onPlatformDrop: jest.fn(),
    onRegionChange: jest.fn(),
    onLatestChange: jest.fn(),
    onLatestDrop: jest.fn(),
    setSaleScope: jest.fn(),
    onPriceRangeBoundsChange: jest.fn(),
    setLowFilter: jest.fn(),
  };
  ReactDOM.render(
    <MemoryRouter>
      <GameGrid
        platformField="Switch"
        platformDropDown="Switch"
        regionFilter={EMPTY_REGION}
        effectiveSaleScope="all"
        defaultSaleScope="all"
        latestDropDown="Popular"
        priceRangeDropDown="All Price Range"
        lowFilter=""
        genreDropDown="All Genres"
        searchQuery=""
        filteredReviews={[]}
        pageData={() => []}
        {...handlers}
        {...props}
      />
    </MemoryRouter>,
    root
  );
  const presetLabels = () =>
    Array.from(root.querySelectorAll(".preset-toggle .filter-toggle-text"), (el) => el.textContent);
  const presetButton = (label) =>
    Array.from(root.querySelectorAll(".preset-toggle"))
      .find((button) => button.textContent.includes(label));
  const activeLabels = () =>
    Array.from(root.querySelectorAll(".preset-toggle.is-active .filter-toggle-text"), (el) => el.textContent);
  return { root, handlers, presetLabels, presetButton, activeLabels };
}

test("Best PH Deals applies the Switch Philippines, Popular and sale-only filters", () => {
  const { root, handlers, presetButton } = renderGrid();
  Simulate.click(presetButton("Best PH Deals"));
  expect(handlers.onPlatformChange).toHaveBeenCalledWith("Switch");
  expect(handlers.onPlatformDrop).toHaveBeenCalledWith("Switch");
  expect(handlers.onRegionChange).toHaveBeenCalledWith({ include: ["PH"], available: [], exclude: [] });
  expect(handlers.onLatestChange).toHaveBeenCalledWith("Popular");
  expect(handlers.onLatestDrop).toHaveBeenCalledWith("Popular");
  expect(handlers.setSaleScope).toHaveBeenCalledWith("sale");
  // Other preset-owned filters are reset so only this preset stays applied.
  expect(handlers.onPriceRangeBoundsChange).toHaveBeenCalledWith(0, Number.POSITIVE_INFINITY);
  expect(handlers.setLowFilter).toHaveBeenCalledWith("");
  ReactDOM.unmountComponentAtNode(root);
});

test("Historical Lows clears the filters another preset applied", () => {
  const { root, handlers, presetButton } = renderGrid({
    regionFilter: { include: ["PH"], available: [], exclude: [] },
    effectiveSaleScope: "sale",
    priceRangeDropDown: "P0-1,000",
  });
  Simulate.click(presetButton("Historical Lows"));
  expect(handlers.setLowFilter).toHaveBeenCalledWith("new_low");
  expect(handlers.onRegionChange).toHaveBeenCalledWith(EMPTY_REGION);
  expect(handlers.onLatestChange).toHaveBeenCalledWith("Popular");
  expect(handlers.onLatestDrop).toHaveBeenCalledWith("Popular");
  expect(handlers.setSaleScope).toHaveBeenCalledWith("");
  expect(handlers.onPriceRangeBoundsChange).toHaveBeenCalledWith(0, Number.POSITIVE_INFINITY);
  expect(handlers.onPlatformChange).not.toHaveBeenCalled();
  ReactDOM.unmountComponentAtNode(root);
});

test("Below P1000 sets the price range and resets the other preset filters", () => {
  const { root, handlers, presetButton } = renderGrid({
    regionFilter: { include: ["PH"], available: [], exclude: [] },
    effectiveSaleScope: "sale",
    lowFilter: "new_low",
  });
  Simulate.click(presetButton("Below P1000"));
  expect(handlers.onPriceRangeBoundsChange).toHaveBeenCalledWith(0, 1000);
  expect(handlers.onRegionChange).toHaveBeenCalledWith(EMPTY_REGION);
  expect(handlers.setLowFilter).toHaveBeenCalledWith("");
  expect(handlers.setSaleScope).toHaveBeenCalledWith("");
  expect(handlers.onPlatformChange).not.toHaveBeenCalled();
  ReactDOM.unmountComponentAtNode(root);
});

test("Best Deals shows on Steam and PlayStation and sorts by Best Deals", () => {
  const steamGrid = renderGrid({
    platformField: "Steam",
    platformDropDown: "Steam",
    effectiveSaleScope: "sale",
    defaultSaleScope: "sale",
  });
  expect(steamGrid.presetLabels()).toEqual(["Best Deals", "Below P1000", "Historical Lows"]);
  Simulate.click(steamGrid.presetButton("Best Deals"));
  expect(steamGrid.handlers.onLatestChange).toHaveBeenCalledWith("Best Deals");
  expect(steamGrid.handlers.onLatestDrop).toHaveBeenCalledWith("Best Deals");
  expect(steamGrid.handlers.onPlatformChange).toHaveBeenCalledWith("Steam");
  expect(steamGrid.handlers.onRegionChange).toHaveBeenCalledWith(EMPTY_REGION);
  expect(steamGrid.handlers.onPriceRangeBoundsChange).toHaveBeenCalledWith(0, Number.POSITIVE_INFINITY);
  expect(steamGrid.handlers.setLowFilter).toHaveBeenCalledWith("");
  ReactDOM.unmountComponentAtNode(steamGrid.root);

  const playstationGrid = renderGrid({
    platformField: "Playstation",
    platformDropDown: "Playstation",
    effectiveSaleScope: "sale",
    defaultSaleScope: "sale",
  });
  expect(playstationGrid.presetLabels()).toEqual(["Best Deals", "Below P1000", "Historical Lows"]);
  Simulate.click(playstationGrid.presetButton("Best Deals"));
  expect(playstationGrid.handlers.onPlatformChange).toHaveBeenCalledWith("Playstation");
  expect(playstationGrid.handlers.onLatestChange).toHaveBeenCalledWith("Best Deals");
  ReactDOM.unmountComponentAtNode(playstationGrid.root);

  const switchGrid = renderGrid();
  expect(switchGrid.presetLabels()).toEqual(["Best PH Deals", "Below P1000", "Historical Lows"]);
  ReactDOM.unmountComponentAtNode(switchGrid.root);

  // All Platforms lists every console, so the Steam preset is hidden there.
  const allPlatformsGrid = renderGrid({ platformField: "", platformDropDown: "All Platforms" });
  Simulate.click(allPlatformsGrid.presetButton("Best PH Deals"));
  expect(allPlatformsGrid.handlers.onPlatformChange).toHaveBeenCalledWith(["Switch", "Switch 2"]);
  expect(allPlatformsGrid.handlers.onPlatformDrop).toHaveBeenCalledWith("2 Platforms");
  expect(allPlatformsGrid.presetLabels()).toEqual(["Best PH Deals", "Below P1000", "Historical Lows"]);
  ReactDOM.unmountComponentAtNode(allPlatformsGrid.root);
});

test("preset buttons have no icons", () => {
  const { root } = renderGrid();
  expect(root.querySelectorAll(".preset-toggle .filter-toggle-icon")).toHaveLength(0);
  expect(root.querySelectorAll(".preset-toggle")).toHaveLength(3);
  ReactDOM.unmountComponentAtNode(root);
});

test("only one preset is highlighted at a time", () => {
  const { root, activeLabels } = renderGrid({
    regionFilter: { include: ["PH"], available: [], exclude: [] },
    effectiveSaleScope: "sale",
  });
  expect(activeLabels()).toEqual(["Best PH Deals"]);
  ReactDOM.unmountComponentAtNode(root);

  const belowGrid = renderGrid({ priceRangeDropDown: "P0-1,000" });
  expect(belowGrid.activeLabels()).toEqual(["Below P1000"]);
  ReactDOM.unmountComponentAtNode(belowGrid.root);

  const steamGrid = renderGrid({
    platformField: "Steam",
    platformDropDown: "Steam",
    effectiveSaleScope: "sale",
    defaultSaleScope: "sale",
    latestDropDown: "Best Deals",
  });
  expect(steamGrid.activeLabels()).toEqual(["Best Deals"]);
  ReactDOM.unmountComponentAtNode(steamGrid.root);

  // A combination spanning two presets highlights neither.
  const mixedGrid = renderGrid({ priceRangeDropDown: "P0-1,000", lowFilter: "new_low" });
  expect(mixedGrid.activeLabels()).toEqual([]);
  ReactDOM.unmountComponentAtNode(mixedGrid.root);
});
