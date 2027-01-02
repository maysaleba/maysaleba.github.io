import React, { useLayoutEffect, useRef } from "react";
import { Helmet } from "react-helmet";
import { useLocation } from "react-router-dom";
import GameGrid from "../GameGrid";
import Search from "../Search";
import {
  parsePlatformList,
  parseRegionList,
  parseTypeList,
  readDeckFilter,
  readLowFilter,
  readPriceParam,
  readQueryParam,
  readSaleScope,
  readSortParam,
} from "../utils/catalogQuery";

function normalizePlatformSelection(queryPlatforms, routePlatform) {
  if (queryPlatforms.length) return queryPlatforms;
  return routePlatform ? [routePlatform] : [];
}

function platformSelectionLabel(selected, fallback = "All Platforms") {
  if (!selected.length) return fallback || "All Platforms";
  if (selected.length === 1) return selected[0];
  return `${selected.length} Platforms`;
}

export default function ListPage({ defaults, SearchCmpProps, GameGridProps, HelmetProps }) {
  const location = useLocation();
  const {
    setPlatformField,
    setPlatformDropDown,
    setRegionFilter,
    setSearchQuery,
    setPublisherFilter,
    onDropDownChange,
    onFilterChange,
    clearGenre,
    onLatestChange,
    onLatestDrop,
    onPriceRangeDrop,
    onPriceRangeChange,
    onRegionChange,
    setDeckFilter,
    setLowFilter,
    setTypeFilter,
    setSaleScope,
    jumpPage,
    restorePage,
  } = GameGridProps;

  const actionsRef = useRef({});
  actionsRef.current = {
    setSearchQuery,
    setPublisherFilter,
    onDropDownChange,
    onFilterChange,
    clearGenre,
    onLatestChange,
    onLatestDrop,
    onPriceRangeDrop,
    onPriceRangeChange,
    onRegionChange,
    setRegionFilter,
    setDeckFilter,
    setLowFilter,
    setTypeFilter,
    setSaleScope,
    jumpPage,
    restorePage,
  };

  useLayoutEffect(() => {
    if (defaults?.platform === undefined) return;
    const params = new URLSearchParams(location.search);
    const selected = normalizePlatformSelection(
      parsePlatformList(params.get("platforms")),
      defaults.platform
    );
    setPlatformField(selected.length > 1 ? selected : selected[0] || "");
    setPlatformDropDown(platformSelectionLabel(selected, defaults.platformLabel));
  }, [defaults?.platform, defaults?.platformLabel, location.pathname, location.search, setPlatformDropDown, setPlatformField]);

  // Hydrate filters before paint so the first data request uses the URL's
  // sort/platform selection (e.g. the home section "See all" chunk links).
  useLayoutEffect(() => {
    const actions = actionsRef.current;
    const params = new URLSearchParams(location.search);
    const search = readQueryParam(params, "s", "");
    const publisher = readQueryParam(params, "publisher", "");
    const genre = readQueryParam(params, "genre", "All Genres");
    const sort = readSortParam(params);
    const price = readPriceParam(params);
    const regionIn = parseRegionList(params.get("regionIn"));
    const regionEx = parseRegionList(params.get("regionEx"));
    const regionLegacy = (params.get("region") || "").trim().toUpperCase();
    const regionAv = parseRegionList(params.get("regionAv") || params.get("regionTop3"));
    const page = parseInt(params.get("page") || "1", 10);

    actions.setSearchQuery(search);
    actions.setPublisherFilter(publisher);
    actions.onDropDownChange(genre);
    if (genre === "All Genres") actions.clearGenre();
    else actions.onFilterChange(genre);

    actions.onLatestChange(sort);
    actions.onLatestDrop(sort);
    actions.onPriceRangeDrop(price);
    actions.onPriceRangeChange(price);

    const isSteam = defaults.platform === "Steam";
    actions.setDeckFilter(isSteam ? readDeckFilter(params) : "");
    const region = isSteam ? { include: [], available: [], exclude: [] } : {
      include: regionIn.length ? regionIn : regionLegacy ? [regionLegacy] : [],
      available: regionAv,
      exclude: regionEx,
    };
    actions.onRegionChange(region);
    actions.setRegionFilter(region);
    actions.setLowFilter(readLowFilter(params));
    actions.setTypeFilter?.(parseTypeList(params.get("type")));
    actions.setSaleScope?.(readSaleScope(params));
    // Restore the URL's page without clamping: the list total can still be 0
    // while the route settles, which would otherwise reset to page 1.
    (actions.restorePage || actions.jumpPage)(Number.isFinite(page) ? page : 1);
  }, [location.search, defaults.platform]);

  return (
    <>
      <div className="page-search">
        <Search {...SearchCmpProps} />
      </div>
      <GameGrid {...GameGridProps} />
      {HelmetProps && (
        <Helmet>
          <meta charSet="utf-8" />
          <title>{HelmetProps.title}</title>
          <meta name="description" content={HelmetProps.description} />
          <link rel="canonical" href={HelmetProps.canonical} />
          <meta name="robots" content="index,follow" />
          <meta property="og:title" content={HelmetProps.title} />
          <meta property="og:description" content={HelmetProps.description} />
          <meta property="og:url" content={HelmetProps.canonical} />
          <meta property="og:type" content="website" />
        </Helmet>
      )}
    </>
  );
}
