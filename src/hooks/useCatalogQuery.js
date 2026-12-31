import { useEffect, useRef, useState } from "react";
import {
  buildCatalogQuery,
  normalizePathname,
  parseRegionList,
  parsePlatformList,
  parseTypeList,
  readDeckFilter,
  readLowFilter,
  readPriceParam,
  readQueryParam,
  readSaleScope,
  readSortParam,
} from "../utils/catalogQuery";

function readCatalogQuery() {
  const params = new URLSearchParams(window.location.search);
  const regionIn = parseRegionList(params.get("regionIn"));
  const regionLegacy = (params.get("region") || "").trim().toUpperCase();
  const page = parseInt(params.get("page") || "1", 10);

  return {
    search: readQueryParam(params, "s", ""),
    publisher: readQueryParam(params, "publisher", ""),
    genre: readQueryParam(params, "genre", "All Genres"),
    sort: readSortParam(params),
    price: readPriceParam(params),
    region: {
      include: regionIn.length ? regionIn : regionLegacy ? [regionLegacy] : [],
      available: parseRegionList(params.get("regionAv") || params.get("regionTop3")),
      exclude: parseRegionList(params.get("regionEx")),
    },
    deck: normalizePathname(window.location.pathname) === "/steam" ? readDeckFilter(params) : "",
    low: readLowFilter(params),
    saleScope: readSaleScope(params),
    platforms: parsePlatformList(params.get("platforms")),
    types: parseTypeList(params.get("type")),
    page: Number.isFinite(page) ? page : 1,
    hasPageParam: params.has("page"),
  };
}

export default function useCatalogQuery({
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
  totalCount,
  dataReady = true,
  waitForSaleStatus = true,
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
}) {
  const [hydrated, setHydrated] = useState(false);
  const initialPageRef = useRef(1);
  const initialUrlAppliedRef = useRef(false);
  const hadPageParamRef = useRef(false);
  const initialPageConsumedRef = useRef(false);
  const prevFilterSigRef = useRef(null);
  const prevPageRef = useRef(page);
  const skipNextPageScrollRef = useRef(true);
  const isRestoringHistoryRef = useRef(false);
  const actionsRef = useRef({});

  actionsRef.current = {
    jumpPage,
    restorePage,
    dataReady,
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
  };

  useEffect(() => {
    const actions = actionsRef.current;
    const query = readCatalogQuery();
    hadPageParamRef.current = query.hasPageParam;
    initialPageRef.current = query.page;

    actions.setSearchQuery(query.search);
    actions.setPublisherFilter(query.publisher);
    actions.setGenreDropDown(query.genre);
    actions.setFilterField(query.genre === "All Genres" ? "" : query.genre);
    actions.onLatestChange(query.sort);
    actions.setPriceRangeDropDown(query.price);
    actions.onPriceRangeChange(query.price);
    actions.setRegionFilter(query.region);
    actions.setDeckFilter(query.deck);
    actions.setLowFilter(query.low);
    actions.setTypeFilter(query.types);
    actions.setSaleScope(query.saleScope);
    const hydratePath = normalizePathname(window.location.pathname);
    if (hydratePath === "/allgames"
      || ((hydratePath === "/switch" || hydratePath === "/switch-2") && query.platforms.length > 1)) {
      actions.setPlatformField(query.platforms.length > 1
        ? query.platforms
        : query.platforms[0] || "");
    }

    if (query.page > 1 && actions.dataReady) actions.jumpPage(query.page);
    requestAnimationFrame(() => {
      initialUrlAppliedRef.current = true;
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextPageScrollRef.current) {
      skipNextPageScrollRef.current = false;
      prevPageRef.current = page;
      return;
    }
    if (!isRestoringHistoryRef.current && prevPageRef.current !== page) {
      window.scrollTo({ left: 0, top: 0, behavior: "instant" });
    }
    prevPageRef.current = page;
  }, [page, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const signature = [
      searchQuery || "",
      filterField || "",
      latestDropDown || "Popular",
      platformField || "",
      publisherFilter || "",
      regionFilter.include.join(",") || "",
      regionFilter.available.join(",") || "",
      regionFilter.exclude.join(",") || "",
      priceRangeDropDown || "All Price Range",
      deckFilter,
      lowFilter,
      (Array.isArray(typeFilter) ? typeFilter.join(",") : "") || "",
      saleScope || "",
    ].join("|");

    if (prevFilterSigRef.current === null) {
      prevFilterSigRef.current = signature;
      return;
    }
    if (prevFilterSigRef.current !== signature) {
      prevFilterSigRef.current = signature;
      jumpPage(1);
    }
  }, [
    hydrated,
    searchQuery,
    filterField,
    latestDropDown,
    platformField,
    publisherFilter,
    regionFilter,
    priceRangeDropDown,
    priceRangeLow,
    priceRangeField,
    deckFilter,
    lowFilter,
    typeFilter,
    saleScope,
    jumpPage,
  ]);

  const total = Number.isFinite(totalCount) ? totalCount : filteredReviews.length;
  useEffect(() => {
    if (!hydrated || initialPageConsumedRef.current) return;
    if (lowFilter && waitForSaleStatus && !saleStatus) return;
    if (!dataReady) return;
    // Non-chunked lists derive their filtered rows in an effect after the data
    // loads, so the first ready render can still report a 0 total. Wait for
    // the real count before clamping a deep-linked page down to page 1.
    if (total === 0 && page > 1) return;

    const initial = initialPageRef.current || 1;
    const max = Math.max(1, Math.ceil(total / 40));
    const target = Math.min(initial, max);
    if (page !== target) jumpPage(target);

    initialPageConsumedRef.current = true;
    initialPageRef.current = 1;
  }, [hydrated, total, dataReady, page, jumpPage, lowFilter, saleStatus, waitForSaleStatus]);

  useEffect(() => {
    if (!hydrated || !initialUrlAppliedRef.current) return;
    const pathname = normalizePathname(window.location.pathname);
    if (!["/allgames", "/switch", "/switch-2", "/playstation", "/steam"].includes(pathname)) return;

    const queryString = buildCatalogQuery({
      pathname,
      searchQuery,
      publisherFilter,
      genreDropDown,
      latestDropDown,
      priceRangeDropDown,
      deckFilter,
      lowFilter,
      saleScope,
      platformField,
      typeFilter,
      regionFilter,
      page,
      hasPageParam: hadPageParamRef.current,
    });
    const newUrl = `${pathname}${queryString ? `?${queryString}` : ""}`;
    const oldUrl = window.location.pathname + window.location.search;
    const oldPage = new URLSearchParams(window.location.search).get("page") || "1";
    const newPage = new URLSearchParams(queryString).get("page") || "1";

    if (oldPage !== newPage) window.history.pushState({}, "", newUrl);
    else if (oldUrl !== newUrl) window.history.replaceState({}, "", newUrl);
  }, [
    hydrated,
    searchQuery,
    publisherFilter,
    genreDropDown,
    latestDropDown,
    priceRangeDropDown,
    regionFilter,
    deckFilter,
    lowFilter,
    saleScope,
    platformField,
    typeFilter,
    page,
  ]);

  useEffect(() => {
    const onPopState = () => {
      isRestoringHistoryRef.current = true;
      setTimeout(() => {
        isRestoringHistoryRef.current = false;
      }, 1500);

      const actions = actionsRef.current;
      const query = readCatalogQuery();
      actions.setSearchQuery(query.search);
      actions.setPublisherFilter(query.publisher);
      actions.setGenreDropDown(query.genre);
      actions.setFilterField(query.genre === "All Genres" ? "" : query.genre);
      actions.setPriceRangeDropDown(query.price);
      actions.onPriceRangeChange(query.price);
      actions.setRegionFilter(query.region);
      actions.setDeckFilter(query.deck);
      actions.setLowFilter(query.low);
      actions.setTypeFilter(query.types);
      actions.setSaleScope(query.saleScope);
      const popPath = normalizePathname(window.location.pathname);
      if (popPath === "/allgames"
        || ((popPath === "/switch" || popPath === "/switch-2") && query.platforms.length > 1)) {
        actions.setPlatformField(query.platforms.length > 1
          ? query.platforms
          : query.platforms[0] || "");
      }
      actions.onLatestChange(query.sort);
      actions.restorePage(query.page);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return hydrated;
}
