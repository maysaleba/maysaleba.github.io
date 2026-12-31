import React from "react";
import ReactDOM from "react-dom";
import { MemoryRouter, Route } from "react-router-dom";
import ListPage from "./ListPage";

jest.mock("../GameGrid", () => () => null);
jest.mock("../Search", () => () => null);

const noop = () => {};

function renderListPage(url, { jumpPage = jest.fn(), restorePage = jest.fn() } = {}) {
  const root = document.createElement("div");
  ReactDOM.render(
    <MemoryRouter initialEntries={[url]}>
      <Route
        path="/switch"
        render={() => (
          <ListPage
            defaults={{ platform: "Switch", platformLabel: "Switch" }}
            SearchCmpProps={{}}
            HelmetProps={null}
            GameGridProps={{
              setPlatformField: noop,
              setPlatformDropDown: noop,
              setRegionFilter: noop,
              setSearchQuery: noop,
              setPublisherFilter: noop,
              onDropDownChange: noop,
              onFilterChange: noop,
              clearGenre: noop,
              onLatestChange: noop,
              onLatestDrop: noop,
              onPriceRangeDrop: noop,
              onPriceRangeChange: noop,
              onRegionChange: noop,
              setDeckFilter: noop,
              setLowFilter: noop,
              setTypeFilter: noop,
              setSaleScope: noop,
              jumpPage,
              restorePage,
            }}
          />
        )}
      />
    </MemoryRouter>,
    root
  );
  return { root, jumpPage, restorePage };
}

test("restores the saved page from the URL without clamping", () => {
  const { root, jumpPage, restorePage } = renderListPage("/switch?sort=Best+Deals&page=3");
  expect(restorePage).toHaveBeenCalledWith(3);
  expect(jumpPage).not.toHaveBeenCalled();
  ReactDOM.unmountComponentAtNode(root);
});
