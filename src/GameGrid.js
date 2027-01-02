import RouteLoadingFallback from "./components/RouteLoadingFallback";
import React, { useEffect } from "react";
import { PRICE_ALERTS_ENABLED } from "./utils/priceAlerts";
import { initLocalWatchlist } from "./utils/watchlist";
  import SteamGameCard from "./SteamGameCard";
  import { useSaleClock } from "./SteamSaleEnd";
  import GameCard from "./GameCard";
  import { Row } from "react-bootstrap";
  import "./Cards.css";
  import FilterDropDown from "./FilterDropDown";
  import AdBanner from "./AdSense";
  import Pagination from '@mui/material/Pagination';
  import PaginationItem from '@mui/material/PaginationItem';
  import useMediaQuery from '@mui/material/useMediaQuery';
  import { Link } from 'react-router-dom';
  import { buildCatalogQuery, catalogListHeading, isDefaultTypeFilter, normalizePathname } from './utils/catalogQuery';
  import {
    defaultPresetFilters,
    isCatalogPresetActive,
    presetPlatformLabel,
    presetPriceBounds,
    resolvePresetFilters,
    resolvePresetPlatforms,
    visibleCatalogPresets,
  } from './utils/catalogPresets';

  const GameGrid = ({  
    clearPriceRange,
    priceRangeDropDown,
    onPriceRangeDrop,
    onPriceRangeChange,
    onPriceRangeBoundsChange,
    priceRangeLow,
    priceRangeField,
    clearGenre,
    onPlatformDrop,
    onPlatformChange,
    platformDropDown,
    platformField,
    latestDropDown,
    onLatestChange,
    onLatestDrop,
    searchQuery, 
    page, 
    setSearchQuery, 
    filtered, 
    waitingForSteam,
    filteredReviews, 
    pageData, 
    maxPage, 
    totalCount,
    jumpPage,
    clearFilter,
    clearSearchChange,
    onFilterChange,
    genreDropDown,
    onDropDownChange,
    onRegionChange,     // <-- add
    regionFilter,       // <-- add
    publisherFilter,
    datam,
    deckFilter,
    lowFilter,
    setDeckFilter,
    setLowFilter,
    typeFilter,
    setTypeFilter,
    saleScope,
    effectiveSaleScope,
    defaultSaleScope,
    setSaleScope,
    steamError,
    onSteamRetry,
    waitingForSwitch,
    switchError,
    onSwitchRetry,
    waitingForPlaystation,
    playstationError,
    onPlaystationRetry,
    filterPending = false,
    catalogNotices = [],
  }) => {
    const isSteam = platformDropDown === "Steam";
    useEffect(() => {
      if (PRICE_ALERTS_ENABLED) initLocalWatchlist().catch(() => {});
    }, []);
    const now = useSaleClock(isSteam);
    const isMobilePagination = useMediaQuery('(max-width:575.98px)');
    // Heading follows the active filters (combined Switch 1 + Switch 2 view).
    const listTitle = catalogListHeading({ platformField, latestDropDown, searchQuery });

    const presets = visibleCatalogPresets(platformField, platformDropDown);
    const presetState = {
      platformField,
      platformDropDown,
      regionFilter,
      latestDropDown,
      effectiveSaleScope,
      defaultSaleScope,
      searchQuery,
      priceRangeDropDown,
      lowFilter,
    };
    const applyPreset = (preset) => {
      // Clicking the active preset again clears its filters back to the
      // defaults (the platform selection stays as it is); otherwise reset
      // every preset-owned filter first so presets stay mutually exclusive:
      // clicking one clears the combination of the previous one.
      const active = isCatalogPresetActive(preset, presetState);
      const filters = active ? defaultPresetFilters() : resolvePresetFilters(preset);
      const platforms = active ? null : resolvePresetPlatforms(preset, platformField, platformDropDown);
      if (platforms) {
        onPlatformChange?.(platforms.length > 1 ? platforms : platforms[0] || "");
        onPlatformDrop?.(presetPlatformLabel(platforms));
      }
      onRegionChange?.(filters.region);
      onLatestChange?.(filters.sort);
      onLatestDrop?.(filters.sort);
      setSaleScope?.(filters.saleScope);
      const [priceMin, priceMax] = active
        ? [0, Number.POSITIVE_INFINITY]
        : presetPriceBounds(preset);
      onPriceRangeBoundsChange?.(priceMin, priceMax);
      setLowFilter?.(filters.low);
    };

    const hasActiveRegionFilter =
      (Array.isArray(regionFilter?.include) && regionFilter.include.length > 0) ||
      (Array.isArray(regionFilter?.available) && regionFilter.available.length > 0) ||
      (Array.isArray(regionFilter?.exclude) && regionFilter.exclude.length > 0) ||
      typeof regionFilter === "string";

    const hasActiveFilters = Boolean(
      searchQuery ||
        genreDropDown !== "All Genres" ||
        latestDropDown !== "Popular" ||
        priceRangeDropDown !== "All Price Range" ||
        platformDropDown !== "All Platforms" ||
        deckFilter ||
        lowFilter ||
        !isDefaultTypeFilter(typeFilter) ||
        publisherFilter ||
        hasActiveRegionFilter
    );

    const listError = steamError
      ? { name: "Steam", retry: onSteamRetry }
      : switchError
      ? { name: "Switch", retry: onSwitchRetry }
      : playstationError
      ? { name: "PlayStation", retry: onPlaystationRetry }
      : null;
    const notices = listError
      ? [
          ...(catalogNotices || []),
          { text: `${listError.name} games could not load.`, retry: listError.retry, blocking: true },
        ]
      : catalogNotices || [];
    const hasBlockingNotice = notices.some((notice) => notice.blocking);

    const resultsLoading =
      waitingForSteam || waitingForSwitch || waitingForPlaystation || filterPending;
    const resultsTotal = Number.isFinite(totalCount)
      ? totalCount
      : filteredReviews.length;
    const shownCount = resultsLoading ? 0 : Math.min(pageData().length, filteredReviews.length);
    const rangeStart = shownCount ? (Math.max(1, page) - 1) * 40 + 1 : 0;
    const rangeEnd = shownCount ? rangeStart + shownCount - 1 : 0;
    const formatNumber = (value) => Number(value).toLocaleString("en-PH");

    return (
      <div>

       {/*     <SearchBox search={search} setSearch={setSearch}/>*/}

          <div className="custom-container">
            <div className="game-cards-paper">
            {listTitle && <h1 className="game-list-heading">{listTitle}</h1>}
            {presets.length > 0 && (
              <div className="preset-panel" role="group" aria-label="Filter presets">
                <span className="filter-field-label">Presets</span>
                <div className="preset-bar">
                  {presets.map((preset) => {
                    const active = isCatalogPresetActive(preset, presetState);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`btn filter-toggle preset-toggle${active ? " is-active" : ""}`}
                        title={preset.description}
                        aria-label={`${preset.label}: ${preset.description}`}
                        aria-pressed={active}
                        onClick={() => applyPreset(preset)}
                      >
                        <span className="filter-toggle-content">
                          <span className="filter-toggle-text">{preset.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="card-header-custom">

            <FilterDropDown
              clearPriceRange={clearPriceRange}
              priceRangeDropDown={priceRangeDropDown}
              onPriceRangeDrop={onPriceRangeDrop}
              onPriceRangeChange={onPriceRangeChange}
              onPriceRangeBoundsChange={onPriceRangeBoundsChange}
              priceRangeLow={priceRangeLow}
              priceRangeField={priceRangeField}
              clearGenre={clearGenre}
              onPlatformDrop={onPlatformDrop}
              onPlatformChange={onPlatformChange}
              platformDropDown={platformDropDown}
              platformField={platformField}
              latestDropDown={latestDropDown}
              onLatestChange={onLatestChange}
              onLatestDrop={onLatestDrop}
              clearSearchChange={clearSearchChange}
              onFilterChange={onFilterChange}
              genreDropDown={genreDropDown}
              onDropDownChange={onDropDownChange}
              onRegionChange={onRegionChange}    // <-- add
              regionFilter={regionFilter}        // <-- add
              deckFilter={deckFilter}
              setDeckFilter={setDeckFilter}
              lowFilter={lowFilter}
              setLowFilter={setLowFilter}
              typeFilter={typeFilter}
              setTypeFilter={setTypeFilter}
              saleScope={effectiveSaleScope}
              defaultSaleScope={defaultSaleScope}
              searchQuery={searchQuery}
              setSaleScope={setSaleScope}
            />
          </div>

          {notices.length > 0 && (
            <div role="status" className="catalog-notice">
              {notices.map((notice, index) => (
                <span key={index} className="catalog-notice-item">
                  {notice.text}
                  {notice.retry && (
                    <button type="button" onClick={notice.retry}>Retry</button>
                  )}
                </span>
              ))}
            </div>
          )}

          {platformDropDown === "All Platforms" && searchQuery && (
            <p className="steam-search-hint">
              Looking for Steam games?{" "}
              <Link to={`/steam?${new URLSearchParams({ s: searchQuery }).toString()}`}>
                Search &ldquo;{searchQuery}&rdquo; on Steam &rarr;
              </Link>
            </p>
          )}

       
              {filterPending ? (
                <RouteLoadingFallback label="Applying filters" />
              ) : waitingForSteam ? (
                <RouteLoadingFallback label="Loading all Steam games" />
              ) : waitingForSwitch ? (
                <RouteLoadingFallback label="Loading Switch games" />
              ) : waitingForPlaystation ? (
                <RouteLoadingFallback label="Loading PlayStation games" />
              ) : filteredReviews.length > 0 ? (
                <>
                  {!resultsLoading && resultsTotal > 0 && shownCount > 0 && (
                    <p className="results-stats">
                      Showing <strong>{formatNumber(rangeStart)}–{formatNumber(rangeEnd)}</strong> of{" "}
                      <strong>{formatNumber(resultsTotal)}</strong>{" "}
                      {resultsTotal === 1 ? "game" : "games"}
                    </p>
                  )}
                  <hr className="filter-divider" aria-hidden="true" />
                  {!hasBlockingNotice && <AdBanner />}
                  <Row xs={2} sm={3} md={4} lg={isSteam ? 5 : 4} className={isSteam ? "g-3 steam-grid" : "g-3"}>
                    {pageData().map((review, key) => review.platform === "Steam" ? (
                      <div key={review.appid || key}>
                        <div className="game-card-cell">
                          <SteamGameCard game={review} now={now} lazy={key >= 5} showWatchToggle listLayout />
                        </div>
                      </div>
                    ) : (
                      <div key={review.Slug || key}>
                        <GameCard
                          showWatchToggle
                          listLayout
                          datam={datam}
                          LowStatuses={review.LowStatuses}
                          Score={review.SCORE}
                          Title={review.Title}
                          SaleEnds={review.SaleEnds}
                          Genre={review.genre}
                          Slug={review.Slug}
                          Image={review.Image}
                          SalePrice={review.SalePrice}
                          CanadaPrice={review.CanadaPrice}
                          SwitzerlandPrice={review.SwitzerlandPrice}
                          PeruPrice={review.PeruPrice}
                          ArgentinaPrice={review.ArgentinaPrice}
                          AustraliaPrice={review.AustraliaPrice}
                          ColombiaPrice={review.ColombiaPrice}
                          SouthafricaPrice={review.SouthafricaPrice}
                          BrazilPrice={review.BrazilPrice}
                          NorwayPrice={review.NorwayPrice}
                          PolandPrice={review.PolandPrice}
                          NewZealandPrice={review.NewZealandPrice}
                          MexicoPrice={review.MexicoPrice}
                          Discount={review.PercentOff}
                          URL={review.URL}
                          Platform={review.platform}
                          PlusPrice={review.PlusPrice}
                          Price={review.Price}
                          Currency={review.Currency}
                          RegularPrices={review.RegularPrices}
                          idPrice={review.idPrice}
                          idSalePrice={review.idSalePrice}
                          inPrice={review.inPrice}
                          inSalePrice={review.inSalePrice}
                          sgPrice={review.sgPrice}
                          sgSalePrice={review.sgSalePrice}
                          trPrice={review.trPrice}
                          trSalePrice={review.trSalePrice}
                          usPrice={review.usPrice}
                          usSalePrice={review.usSalePrice}
                          hkPrice={review.hkPrice}
                          hkSalePrice={review.hkSalePrice}
                          ESRBRating={review.ESRBRating}
                          IsPS4={review.IsPS4}
                          IsPS5={review.IsPS5}
                          HongKongPrice={review.HongKongPrice}
                          KoreaPrice={review.KoreaPrice}
                          JapanPrice={review.JapanPrice}
                          SingaporePrice={review.SingaporePrice}
                          MalaysiaPrice={review.MalaysiaPrice}
                          ThailandPrice={review.ThailandPrice}
                          PhilippinesPrice={review.PhilippinesPrice}
                        />
                      </div>
                    ))}
                  </Row>
                </>
              ) : hasBlockingNotice ? null : (
                <div className="empty-state">
                  <h4>No games match your current filters.</h4>
                  <p>Try widening your search or clearing the active filters to see more games.</p>
                  {hasActiveFilters && (
                    <button type="button" className="empty-state-action" onClick={clearFilter}>
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            <p />
            {filteredReviews.length > 0 && maxPage > 1 && (
              <div className="pagination-block">
                <div className="pagination-status">
                  Page {page} of {maxPage}
                </div>
                <Pagination
                  className="pagination"
                  color="secondary"
                  size="small"
                  count={maxPage}
                  page={page}
                  siblingCount={isMobilePagination ? 1 : 4}
                  boundaryCount={0}
                  showFirstButton
                  showLastButton
                  onChange={(e, p) => jumpPage(p)}
                  renderItem={(item) => {
                    if (item.type === 'start-ellipsis' || item.type === 'end-ellipsis') {
                      return null;
                    }

                    const targetPage = Number(item.page);
                    const isLink = !item.disabled && Number.isFinite(targetPage) && targetPage > 0;
                    const queryString = isLink
                      ? buildCatalogQuery({
                          pathname: normalizePathname(window.location.pathname),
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
                          page: targetPage,
                        })
                      : '';
                    const href = isLink
                      ? `${normalizePathname(window.location.pathname)}${queryString ? `?${queryString}` : ''}`
                      : undefined;

                    return (
                      <PaginationItem
                        {...item}
                        component={isLink ? 'a' : undefined}
                        href={href}
                        onClick={(event) => {
                          if (!isLink) return;
                          // Let modified clicks (new tab, etc.) follow the real href.
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
                            return;
                          }
                          event.preventDefault();
                          jumpPage(targetPage);
                        }}
                      />
                    );
                  }}
                />
              </div>
            )}
            </div>

                    </div>

                  </div>

      )
  };

  export default GameGrid;
