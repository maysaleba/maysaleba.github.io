import React, { useEffect, useLayoutEffect, useRef } from "react";
import { Helmet } from "react-helmet";
import { useLocation } from "react-router-dom";
import GameGrid from "../GameGrid";
import Search from "../Search";
import {
  parseRegionList,
  readDeckFilter,
  readLowFilter,
  readQueryParam,
  readSaleScope,
} from "../utils/catalogQuery";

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
    setSaleScope,
    jumpPage,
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
    setSaleScope,
    jumpPage,
  };

  useLayoutEffect(() => {
    if (defaults?.platform !== undefined) {
      setPlatformField(defaults.platform);
      setPlatformDropDown(defaults.platformLabel ?? (defaults.platform || "All Platforms"));
    }
  }, [defaults?.platform, defaults?.platformLabel, location.pathname, setPlatformDropDown, setPlatformField]);

  useEffect(() => {
    const actions = actionsRef.current;
    const params = new URLSearchParams(location.search);
    const search = readQueryParam(params, "s", "");
    const publisher = readQueryParam(params, "publisher", "");
    const genre = readQueryParam(params, "genre", "All Genres");
    const sort = readQueryParam(params, "sort", "Popular");
    const price = readQueryParam(params, "price", "All Price Range");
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
    actions.setSaleScope?.(readSaleScope(params));
    actions.jumpPage(Number.isFinite(page) ? page : 1);
  }, [location.search, defaults.platform]);

  return (
    <>
      <Search {...SearchCmpProps} />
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
