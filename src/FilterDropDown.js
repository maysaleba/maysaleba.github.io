import { Switch2Icon } from "./features/gameDetails/Switch2Badge";
import React, { useEffect, useMemo, useState } from "react";
import { Dropdown } from "react-bootstrap";
import { deckIcons } from "./SteamBadges";
import { CONTENT_TYPE_VALUES, DECK_RATINGS } from "./utils/catalogQuery";
import { GENRE_OPTIONS } from "./utils/catalogGenres";
import Slider from "@mui/material/Slider";
import { withRouter } from "react-router-dom";
import "./Cards.css";
import { Icon } from "@iconify/react";

function DeckFilter({ value, onChange }) {
  const label = `Steam Deck compatibility: ${value || "All games"}`;
  const icon = rating => rating
    ? <img src={deckIcons[rating]} width="16" height="16" alt="" />
    : <Icon icon="simple-icons:steamdeck" width="16" aria-hidden="true" />;

  return (
    <Dropdown className="filter-pill">
      <Dropdown.Toggle size="sm" id="dd-deck"
        className={`filter-toggle ${value ? "is-active" : ""}`}
        title={label} aria-label={label}>
        <span className="filter-toggle-content">
          <span className="filter-toggle-icon">{icon(value)}</span>
          <span className="filter-toggle-text">{value || "Deck"}</span>
        </span>
      </Dropdown.Toggle>
      <Dropdown.Menu align="end" className="filter-menu" style={{ zIndex: 2000 }}>
        {["", ...DECK_RATINGS].map(rating => (
          <Dropdown.Item as="button" key={rating} active={value === rating}
            onClick={() => onChange(rating)}>
            <span className="d-inline-flex align-items-center gap-2">
              {icon(rating)}{rating || "All games"}
            </span>
          </Dropdown.Item>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  );
}

const PLATFORM_OPTIONS = [
  { label: "Switch", value: "Switch" },
  { label: "Switch 2", value: "Switch 2" },
  { label: "Playstation", value: "Playstation" },
];
const CONSOLE_PLATFORM_VALUES = PLATFORM_OPTIONS
  .filter((option) => option.value)
  .map((option) => option.value);
const STEAM_PLATFORM_OPTION = { label: "Steam", value: "Steam" };

const TYPE_OPTIONS = [
  { label: "Base Game", value: "Base" },
  { label: "DLC", value: "DLC" },
  { label: "Bundle", value: "Bundle" },
];

const FilterDropDown = (props) => {
  const {
    history,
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
    onLatestDrop,
    onLatestChange,
    latestDropDown,
    onFilterChange,
    genreDropDown,
    onDropDownChange,
    onRegionChange,
    regionFilter,
    deckFilter = "",
    lowFilter,
    setDeckFilter,
    setLowFilter,
    typeFilter,
    setTypeFilter,
    saleScope = "sale",
    defaultSaleScope = "sale",
    searchQuery = "",
    setSaleScope,
  } = props;

  // The filter controls are hidden behind a collapsible "Filters" toggle.
  const [filtersOpen, setFiltersOpen] = useState(false);

  const rawPlatformSelection = Array.isArray(platformField)
    ? platformField
    : platformField ? [platformField] : [];
  const explicitPlatformSelection = rawPlatformSelection.includes("Steam")
    ? ["Steam"]
    : PLATFORM_OPTIONS
      .filter((option) => option.value && rawPlatformSelection.includes(option.value))
      .map((option) => option.value);
  // An empty selection means the unfiltered console catalog. Show that as
  // every console checkbox checked, matching the All Platforms master option.
  const selectedPlatforms = explicitPlatformSelection.length
    ? explicitPlatformSelection
    : platformDropDown === "All Platforms" ? CONSOLE_PLATFORM_VALUES : [];
  const allConsolePlatformsSelected = CONSOLE_PLATFORM_VALUES.every((platform) =>
    selectedPlatforms.includes(platform)
  );
  const platformLabel = selectedPlatforms.length === 0 || allConsolePlatformsSelected
    ? "All Platforms"
    : selectedPlatforms.length === 1
    ? selectedPlatforms[0]
    : `${selectedPlatforms.length} Platforms`;
  const isSteam = selectedPlatforms.length === 1 && selectedPlatforms[0] === "Steam";
  const isPS = (platformDropDown || "").toLowerCase() === "playstation";
  // Content types (Base / DLC / Bundle) only exist for the Switch catalogs;
  // PlayStation and Steam lists don't show the Type filter.
  const showTypeFilter = !isSteam
    && (selectedPlatforms.length === 0
      || selectedPlatforms.some((platform) => platform === "Switch" || platform === "Switch 2"));

  // Content type checkboxes default to all three (Base, DLC, Bundle).
  const selectedTypes = Array.isArray(typeFilter)
    ? TYPE_OPTIONS.map((option) => option.value)
        .filter((value) => typeFilter.some(
          (selected) => String(selected).toLowerCase() === value.toLowerCase()
        ))
    : CONTENT_TYPE_VALUES;
  const allTypesSelected = TYPE_OPTIONS.every((option) =>
    selectedTypes.some((value) => value.toLowerCase() === option.value.toLowerCase())
  );
  const typeLabel = selectedTypes.length === 0
    ? "No types"
    : allTypesSelected
    ? "All types"
    : TYPE_OPTIONS
        .filter((option) => selectedTypes.includes(option.value))
        .map((option) => option.label)
        .join(", ");
  const toggleType = (value) => {
    const has = selectedTypes.some((selected) => selected.toLowerCase() === value.toLowerCase());
    const next = has
      ? selectedTypes.filter((selected) => selected.toLowerCase() !== value.toLowerCase())
      : [...selectedTypes, value];
    // Keep the canonical option order.
    setTypeFilter?.(TYPE_OPTIONS
      .filter((option) => next.includes(option.value))
      .map((option) => option.value));
  };

  // Only the Switch catalogs carry off-sale titles. "Sale only" ON limits the
  // list to discounted games; OFF includes off-sale titles too.
  const showAllGames = (saleScope || "sale") === "all";
  const saleOnly = !showAllGames;
  const showScopeToggle = Boolean(setSaleScope)
    && !isSteam
    && (selectedPlatforms.length === 0 || selectedPlatforms.some((platform) =>
      platform === "Switch" || platform === "Switch 2"
    ));
  const scopeToggleLabel = saleOnly
    ? "Sale only is ON: showing on-sale Switch games only. Turn off to include all games."
    : "Sale only is OFF: showing all Switch games. Turn on to show on-sale games only.";

  const LOW_OPTIONS = [
    { label: "All deals", short: "All deals", value: "", icon: "mdi:trending-down" },
    { label: "New historical low", short: "New low", value: "new_low", icon: "mdi:arrow-down-bold-circle" },
    { label: "Matches all-time low", short: "Matches low", value: "matches_low", icon: "mdi:equal-box" },
    { label: "Not an all-time low", short: "Not a low", value: "not_low", icon: "mdi:minus-circle-outline" },
  ];
  const currentLow = LOW_OPTIONS.find((o) => o.value === (lowFilter || "")) || LOW_OPTIONS[0];

  // ---------- helpers ----------

const platformIcon = (platform) => {
  const iconStyle = {
    width: 22,
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
  };

  switch (platform) {
    case "Switch":
      return (
        <span style={iconStyle}>
          <Icon icon="mdi:nintendo-switch" width="18" />
        </span>
      );

    case "Switch 2":
      return (
        <span style={iconStyle}>
          <Switch2Icon compact />
        </span>
      );

    case "Steam":
      return <span style={iconStyle}><Icon icon="bi:steam" width="18" /></span>;
    case "Playstation":
      return (
        <span style={iconStyle}>
          <Icon icon="bi:playstation" width="18" />
        </span>
      );

    default:
      return (
        <span style={iconStyle}>
          <Icon icon="mdi:gamepad-variant" width="18" />
        </span>
      );
  }
};

  const selectPlatform = (value) => {
    let next;
    if (!value) {
      next = CONSOLE_PLATFORM_VALUES;
    } else if (value === "Steam" || selectedPlatforms.includes("Steam")) {
      // Steam has its own data source, so selecting it clears every console;
      // selecting a console while Steam is active switches to that console.
      next = value === "Steam" ? ["Steam"] : [value];
    } else if (selectedPlatforms.includes(value)) {
      // Checkbox semantics: clicking a checked console unchecks just that one.
      // This also covers the implicit "All Platforms" default, where every
      // console is shown checked (e.g. /allgames after a search).
      next = selectedPlatforms.filter((platform) => platform !== value);
    } else {
      next = [...selectedPlatforms, value];
    }

    const route = next.includes("Steam")
      ? "/steam"
      : "/allgames";
    const params = new URLSearchParams(history.location.search);
    params.delete("page");
    params.delete("platforms");
    if (route === "/allgames" && next.length) params.set("platforms", next.join(","));
    if (route === "/steam" || isSteam) {
      ["deck", "region", "regionIn", "regionAv", "regionEx", "regionTop3"].forEach((key) => params.delete(key));
    }
    const query = params.toString();
    history.push(query ? `${route}?${query}` : route);

    const label = next.length === 0
      ? "All Platforms"
      : next.length === 1 ? next[0] : `${next.length} Platforms`;
    onPlatformChange?.(next.length > 1 ? next : next[0] || "");
    onPlatformDrop?.(label);
  };

  const selectLatest = (label) => () => {
    onLatestChange?.(label);
    onLatestDrop?.(label);
  };

  const selectGenre = (label) => () => {
    if (label === "All Genres") {
      clearGenre?.();
    } else {
      onFilterChange?.(label);
    }
    onDropDownChange?.(label);
  };

  const selectPrice = (label) => () => {
    onPriceRangeDrop?.(label);
    onPriceRangeChange?.(label);
  };

  const [priceMenuOpen, setPriceMenuOpen] = useState(false);
  // Slider sentinel for "no upper bound"; anything >= PRICE_SLIDER_MAX renders as 5K+.
  const PRICE_SLIDER_MAX = 5001;
  const isFreePrice = priceRangeDropDown === "Free";
  // Free is its own toggle, not a slider range; keep the slider at full range
  // while free games are selected.
  const sliderUpperValue = isFreePrice || !Number.isFinite(priceRangeField)
    ? PRICE_SLIDER_MAX
    : Math.min(priceRangeField, PRICE_SLIDER_MAX);
  const committedSliderValue = useMemo(
    () => [Math.min(priceRangeLow || 0, sliderUpperValue), sliderUpperValue],
    [priceRangeLow, sliderUpperValue]
  );
  const [draftSliderValue, setDraftSliderValue] = useState(committedSliderValue);
  const [draftMinInput, setDraftMinInput] = useState(String(committedSliderValue[0]));
  const [draftMaxInput, setDraftMaxInput] = useState(
    committedSliderValue[1] === PRICE_SLIDER_MAX ? "" : String(committedSliderValue[1])
  );

  useEffect(() => {
    setDraftSliderValue(committedSliderValue);
    setDraftMinInput(String(committedSliderValue[0]));
    setDraftMaxInput(committedSliderValue[1] === PRICE_SLIDER_MAX ? "" : String(committedSliderValue[1]));
  }, [committedSliderValue]);

  const sliderValue = draftSliderValue;
  const commitSliderValue = (nextValue) => {
    const min = Math.max(0, Math.min(nextValue[0], PRICE_SLIDER_MAX - 1));
    const max = Math.max(min + 1, Math.min(nextValue[1], PRICE_SLIDER_MAX));
    const committedMax = max === PRICE_SLIDER_MAX ? Number.POSITIVE_INFINITY : max;
    setDraftSliderValue([min, max]);
    onPriceRangeBoundsChange?.(min, committedMax);
  };

  const commitInputValues = () => {
    const min = Number(draftMinInput);
    const max = draftMaxInput.trim() === "" ? PRICE_SLIDER_MAX : Number(draftMaxInput);

    if (!Number.isFinite(min) || !Number.isFinite(max)) return;

    commitSliderValue([min, max]);
  };
  const sliderLabel = sliderValue[1] === PRICE_SLIDER_MAX
    ? sliderValue[0] === 0 ? "Any price" : `P${sliderValue[0] + 1}+`
    : sliderValue[0] === 0
    ? `P0-${sliderValue[1].toLocaleString()}`
    : `P${(sliderValue[0] + 1).toLocaleString()}-${sliderValue[1].toLocaleString()}`;
  const priceToggleLabel = isFreePrice
    ? "Free"
    : priceRangeDropDown === "All Price Range" ? "Any price" : sliderLabel;

  // ---------- data sources (easy to extend) ----------
// Sort options. New Discounts, New Releases, Best Deals and Coming Soon keep
// their list-sort behavior (the home sections and links link with sort=...).
const LATEST_OPTIONS = useMemo(
  () => ["Popular", "Top Rated", "New Discounts", "New Releases", "Best Deals", "Coming Soon", "Price ↑", "Price ↓"],
  []
);

const REGION_LABEL = {
  "": "Any",
  ID: "Indonesia",
  IN: "India",
  TR: "Turkey",
  AR: "Argentina",
  AU: "Australia",
  BR: "Brazil",
  CA: "Canada",
  CH: "Switzerland",
  CO: "Colombia",
  HK: "Hong Kong",
  JP: "Japan",
  MY: "Malaysia",
  MX: "Mexico",
  NO: "Norway",
  NZ: "New Zealand",
  PE: "Peru",
  PH: "Philippines",
  PL: "Poland",
  SG: "Singapore",
  TH: "Thailand",
  ZA: "South Africa",
  US: "United States",
};

const CHEAPEST_OPTIONS = useMemo(
  () =>
    isPS
      ? ["HK", "ID", "IN", "TR", "US"]
      : ["AR", "AU", "BR", "CA", "CH", "HK", "JP", "MX", "NO", "PH", "PL", "US"],
  [isPS]
);

const sortedCheapestOptions = [...CHEAPEST_OPTIONS].sort((a, b) =>
  (REGION_LABEL[a] ?? a).localeCompare(REGION_LABEL[b] ?? b)
);

const regionState = {
  include: Array.isArray(regionFilter?.include)
    ? regionFilter.include.map((x) => String(x || "").trim().toUpperCase()).filter(Boolean)
    : typeof regionFilter === "string" && regionFilter
    ? [regionFilter.trim().toUpperCase()]
    : [],
  available: Array.isArray(regionFilter?.available)
    ? regionFilter.available.map((x) => String(x || "").trim().toUpperCase()).filter(Boolean)
    : [],
  exclude: Array.isArray(regionFilter?.exclude)
    ? regionFilter.exclude.map((x) => String(x || "").trim().toUpperCase()).filter(Boolean)
    : [],
};

const includeSet = new Set(regionState.include);
const availableSet = new Set(regionState.available);
const excludeSet = new Set(regionState.exclude);

const applyRegionFilter = (include, available, exclude) => {
  const uniqueInclude = [...new Set(include)];
  const uniqueAvailable = [...new Set(available)].filter((code) => !uniqueInclude.includes(code));
  onRegionChange?.({
    include: uniqueInclude,
    available: uniqueAvailable,
    exclude: [...new Set(exclude)].filter(
      (code) => !uniqueInclude.includes(code) && !uniqueAvailable.includes(code)
    ),
  });
};

const cycleRegionState = (code) => {
  const included = includeSet.has(code);
  const available = availableSet.has(code);
  const excluded = excludeSet.has(code);

  if (!included && !available && !excluded) {
    applyRegionFilter([...regionState.include, code], regionState.available, regionState.exclude);
    return;
  }

  if (included) {
    applyRegionFilter(
      regionState.include.filter((x) => x !== code),
      [...regionState.available, code],
      regionState.exclude
    );
    return;
  }

  if (available) {
    applyRegionFilter(
      regionState.include,
      regionState.available.filter((x) => x !== code),
      [...regionState.exclude, code]
    );
    return;
  }

  applyRegionFilter(regionState.include, regionState.available, regionState.exclude.filter((x) => x !== code));
};

const clearRegions = () => applyRegionFilter([], [], []);

const selectedRegionCount = new Set([
  ...regionState.include,
  ...regionState.available,
  ...regionState.exclude,
]).size;

const regionRowClass = (code) => {
  if (includeSet.has(code)) return "is-include";
  if (availableSet.has(code)) return "is-top3";
  if (excludeSet.has(code)) return "is-exclude";
  return "";
};

// "HK" -> "hkregion-logo"
const regionIconClass = (code) =>
  code ? `${String(code).toLowerCase()}region-logo` : "";

const AnyGlyph = () => (
  <span className="region-any-glyph" aria-hidden>
    <Icon icon="mdi:web" width="11" />
  </span>
);

// small globe icon with same box as flags (so it lines up nicely)
const AnyIcon = () => (
  <span
    aria-hidden
    className="me-2 align-middle"
    style={{ display: "inline-block", width: 15, height: 15, lineHeight: "15px", textAlign: "center" }}
  >
    <AnyGlyph />
  </span>
);

  // Count filters that differ from the page's defaults, so the collapsed
  // "Filters" toggle can show a badge with how many are applied.
  const routePath = String(history?.location?.pathname || "/").replace(/\/+$/, "").toLowerCase() || "/";
  const routePlatformDefault =
    routePath === "/switch" ? "Switch"
    : routePath === "/switch-2" ? "Switch 2"
    : routePath === "/playstation" ? "Playstation"
    : routePath === "/steam" ? "Steam"
    : "All Platforms";
  const expectedSaleScope = searchQuery ? "all" : defaultSaleScope;
  const filterState = {
    platform: platformLabel !== routePlatformDefault,
    sort: Boolean(latestDropDown) && latestDropDown !== "Popular",
    region: selectedRegionCount > 0,
    price: Boolean(priceRangeDropDown) && priceRangeDropDown !== "All Price Range",
    genre: Boolean(genreDropDown) && genreDropDown !== "All Genres",
    type: showTypeFilter && !allTypesSelected,
    low: Boolean(lowFilter),
    deck: Boolean(deckFilter),
    saleOnly: Boolean(showScopeToggle) && saleScope !== expectedSaleScope,
  };
  const appliedFilterCount = Object.values(filterState).filter(Boolean).length;

  return (
    <div className={`filter-panel ${filtersOpen ? "is-open" : ""}`}>
      <button
        type="button"
        className="filter-collapse-toggle"
        aria-expanded={filtersOpen}
        aria-controls="filter-bar"
        aria-label={filtersOpen ? "Hide filters" : `Show filters${appliedFilterCount ? ` (${appliedFilterCount} applied)` : ""}`}
        title={filtersOpen ? "Hide filters" : "Show filters"}
        onClick={() => setFiltersOpen((open) => !open)}
      >
        <Icon icon="mdi:filter-variant" width="16" aria-hidden="true" />
        <span className="filter-collapse-text">Filters</span>
        {!filtersOpen && appliedFilterCount > 0 && (
          <span className="filter-count-badge">{appliedFilterCount}</span>
        )}
        <Icon icon={filtersOpen ? "mdi:chevron-up" : "mdi:chevron-down"} width="18" aria-hidden="true" />
      </button>
      {filtersOpen && (
    <div className="filter-bar" id="filter-bar">
      {/* Platform */}
      <div className="filter-field">
        <span className="filter-field-label">Platform</span>
        <Dropdown className="filter-pill" autoClose="outside">
          <Dropdown.Toggle
            size="sm"
            id="dd-platform"
            className={`filter-toggle ${selectedPlatforms.length ? "is-active" : ""}`}
            title={platformLabel}
            aria-label={`Platform filter: ${platformLabel}`}
          >
            <span className="filter-toggle-content">
              <span className="filter-toggle-icon">{platformIcon(selectedPlatforms.length === 1 ? selectedPlatforms[0] : "")}</span>
              <span className="filter-toggle-text">{platformLabel}</span>
            </span>
          </Dropdown.Toggle>
          <Dropdown.Menu className="filter-menu" style={{ zIndex: 2000 }}>
            <Dropdown.Item
              as="button"
              type="button"
              className={`platform-all-option ${allConsolePlatformsSelected ? "active" : ""}`}
              onClick={() => selectPlatform("")}
            >
              <span className="platform-checkbox-icon" aria-hidden="true">
                {platformIcon("")}
              </span>
              <span>All Platforms</span>
            </Dropdown.Item>
            {PLATFORM_OPTIONS.map((opt) => (
              <label
                key={opt.label}
                className={`dropdown-item platform-checkbox-item ${opt.value === "Steam" ? "is-steam-option" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selectedPlatforms.includes(opt.value)}
                  onChange={() => selectPlatform(opt.value)}
                  aria-label={opt.value === "Steam" ? "Steam (select alone)" : opt.label}
                />
                <span className="platform-checkbox-icon" aria-hidden="true">
                  {platformIcon(opt.value)}
                </span>
                <span>{opt.label}</span>
              </label>
            ))}
            <Dropdown.Item
              as="button"
              type="button"
              className={`platform-steam-option ${isSteam ? "active" : ""}`}
              onClick={() => selectPlatform(STEAM_PLATFORM_OPTION.value)}
            >
              <span className="platform-checkbox-icon" aria-hidden="true">
                {platformIcon(STEAM_PLATFORM_OPTION.value)}
              </span>
              <span>{STEAM_PLATFORM_OPTION.label}</span>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </div>

      {/* Latest */}
      <div className="filter-field">
        <span className="filter-field-label">Sort</span>
        <Dropdown className="filter-pill">
          <Dropdown.Toggle
            size="sm"
            id="dd-latest"
            className={`filter-toggle ${latestDropDown !== "Popular" ? "is-active" : ""}`}
            title={`Sort: ${latestDropDown}`}
          >
            <span className="filter-toggle-content">
              <span className="filter-toggle-text">{latestDropDown}</span>
            </span>
          </Dropdown.Toggle>
          <Dropdown.Menu className="filter-menu" style={{ zIndex: 2000 }}>
            {LATEST_OPTIONS.map((label) => (
              <Dropdown.Item
                as="button"
                key={label}
                active={latestDropDown === label}
                onClick={selectLatest(label)}
              >
                {label}
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
        </Dropdown>
      </div>

      {/* Steam Deck compatibility or region */}
      {isSteam ? (
        <div className="filter-field">
          <span className="filter-field-label">Deck</span>
          <DeckFilter value={deckFilter} onChange={setDeckFilter} />
        </div>
      ) : (
        <div className="filter-field">
          <span className="filter-field-label">Region</span>
          <Dropdown className="filter-pill" autoClose="outside">
            <Dropdown.Toggle
              size="sm"
              id="dd-cheapest"
              className={`filter-toggle ${selectedRegionCount > 0 ? "is-active" : ""}`}
              title="Region"
            >
              <span className="filter-toggle-content">
                <span className="region-toggle-icon-wrap" aria-hidden>
                  {regionState.include.length + regionState.available.length === 1 && !regionState.exclude.length ? (
                    <span
                      className={`${regionIconClass(regionState.include[0] || regionState.available[0])} align-middle`}
                      style={{ display: "inline-block", width: 15, height: 15 }}
                    />
                  ) : (
                    <span className="region-toggle-any-icon">
                      <AnyGlyph />
                    </span>
                  )}

                  {selectedRegionCount > 0 && (
                    <span
                      className={`region-icon-badge ${
                        regionState.include.length && !regionState.available.length && !regionState.exclude.length
                          ? "is-include"
                          : regionState.available.length && !regionState.include.length && !regionState.exclude.length
                          ? "is-top3"
                          : regionState.exclude.length && !regionState.include.length && !regionState.available.length
                          ? "is-exclude"
                          : ""
                      }`}
                    >
                      {selectedRegionCount}
                    </span>
                  )}
                </span>
                <span className="filter-toggle-text">Region</span>
              </span>
            </Dropdown.Toggle>

            <Dropdown.Menu className="filter-menu" style={{ zIndex: 2000 }}>
              <Dropdown.Item as="button" className="region-filter-item" onClick={clearRegions}>
                <span className="d-inline-flex align-items-center">
                  <AnyIcon />
                  <span className="align-middle">Any</span>
                </span>
              </Dropdown.Item>

              {sortedCheapestOptions.map((code) => {
                const stateTitle = includeSet.has(code)
                  ? "Cheapest region only — click for available region"
                  : availableSet.has(code)
                  ? "Available in this region — click to exclude"
                  : excludeSet.has(code)
                  ? "Excluded — click to clear"
                  : "Click for cheapest only";

                return (
                  <Dropdown.Item
                    as="button"
                    className={`region-filter-item ${regionRowClass(code)}`}
                    key={code}
                    onClick={() => cycleRegionState(code)}
                    title={stateTitle}
                    aria-label={`${REGION_LABEL[code] ?? code}: ${stateTitle}`}
                  >
                    <span className="d-inline-flex align-items-center">
                      <span
                        className={`${regionIconClass(code)} align-middle me-2`}
                        style={{ display: "inline-block", width: 15, height: 15 }}
                        aria-hidden
                      />
                      <span className="align-middle">{REGION_LABEL[code] ?? code}</span>
                    </span>
                  </Dropdown.Item>
                );
              })}
            </Dropdown.Menu>
          </Dropdown>
        </div>
      )}

      {/* Price */}
      <div className="filter-field">
        <span className="filter-field-label">Price</span>
        <Dropdown
          className="filter-pill"
          autoClose={false}
          show={priceMenuOpen}
          onToggle={setPriceMenuOpen}
        >
          <Dropdown.Toggle
            size="sm"
            id="dd-price"
            className={`filter-toggle ${priceRangeDropDown !== "All Price Range" ? "is-active" : ""}`}
            title={priceToggleLabel}
          >
            <span className="filter-toggle-content">
              <span className="filter-toggle-text">{priceToggleLabel}</span>
            </span>
          </Dropdown.Toggle>
          <Dropdown.Menu className="filter-menu price-slider-menu" style={{ zIndex: 2000 }}>
            <div className="price-slider-content">
              <div className="price-slider-inputs">
                <label>
                  <span>Min</span>
                  <input
                    type="number"
                    min="0"
                    max="5000"
                    value={draftMinInput}
                    onChange={(event) => setDraftMinInput(event.target.value)}
                    onBlur={commitInputValues}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    aria-label="Minimum price"
                  />
                </label>
                <label>
                  <span>Max</span>
                  <input
                    type="number"
                    min="1"
                    max="5001"
                    value={draftMaxInput}
                    placeholder="5K+"
                    onChange={(event) => setDraftMaxInput(event.target.value)}
                    onBlur={commitInputValues}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    aria-label="Maximum price"
                  />
                </label>
              </div>
              <Slider
                value={sliderValue}
                min={0}
                max={PRICE_SLIDER_MAX}
                step={1}
                minDistance={1}
                onChange={(_, value) => setDraftSliderValue(value)}
                onChangeCommitted={(_, value) => commitSliderValue(value)}
                valueLabelDisplay="auto"
                valueLabelFormat={(value) => value === PRICE_SLIDER_MAX ? "5K+" : `P${value.toLocaleString()}`}
                getAriaLabel={index => index === 0 ? "Minimum price" : "Maximum price"}
              />
              <div className="price-slider-scale" aria-hidden="true">
                <span>P0</span>
                <span>P5K+</span>
              </div>
              <div className="price-slider-actions">
                <button
                  type="button"
                  className={`price-slider-free ${isFreePrice ? "is-active" : ""}`}
                  aria-pressed={isFreePrice}
                  title={isFreePrice ? "Showing free games only. Click for any price." : "Show free games only"}
                  onClick={selectPrice(isFreePrice ? "All Price Range" : "Free")}
                >
                  <Icon icon="mdi:gift" width="14" aria-hidden="true" />
                  <span>Free</span>
                </button>
                <button
                  type="button"
                  className="price-slider-reset"
                  onClick={selectPrice("All Price Range")}
                >
                  <Icon icon="mdi:restart" width="14" aria-hidden="true" />
                  <span>Reset price</span>
                </button>
              </div>
            </div>
          </Dropdown.Menu>
        </Dropdown>
      </div>

      {/* Genre */}
      <div className="filter-field">
        <span className="filter-field-label">Genre</span>
        <Dropdown className="filter-pill">
          <Dropdown.Toggle
            size="sm"
            id="dd-genre"
            className={`filter-toggle ${genreDropDown !== "All Genres" ? "is-active" : ""}`}
            title={genreDropDown}
          >
            <span className="filter-toggle-content">
              <span className="filter-toggle-text">{genreDropDown}</span>
            </span>
          </Dropdown.Toggle>
          <Dropdown.Menu className="filter-menu genre-menu" style={{ zIndex: 2000 }}>
            {GENRE_OPTIONS.map((label) => (
              <Dropdown.Item
                as="button"
                key={label}
                active={genreDropDown === label}
                onClick={selectGenre(label)}
              >
                {label}
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
        </Dropdown>
      </div>

      {/* Content type (Base / DLC / Bundle): Switch catalogs only */}
      {showTypeFilter && (
        <div className="filter-field">
          <span className="filter-field-label">Type</span>
          <Dropdown className="filter-pill" autoClose="outside">
            <Dropdown.Toggle
              size="sm"
              id="dd-type"
              className={`filter-toggle ${allTypesSelected ? "" : "is-active"}`}
              title={typeLabel}
              aria-label={`Content type filter: ${typeLabel}`}
            >
              <span className="filter-toggle-content">
                <span className="filter-toggle-text">{typeLabel}</span>
              </span>
            </Dropdown.Toggle>
            <Dropdown.Menu className="filter-menu" style={{ zIndex: 2000 }}>
              {TYPE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="dropdown-item platform-checkbox-item type-checkbox-item"
                >
                  <input
                    type="checkbox"
                    checked={selectedTypes.includes(option.value)}
                    onChange={() => toggleType(option.value)}
                    aria-label={option.label}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </Dropdown.Menu>
          </Dropdown>
        </div>
      )}

      {/* All-time low status */}
      {setLowFilter && (
        <div className="filter-field">
          <span className="filter-field-label">All-time low</span>
          <Dropdown className="filter-pill">
            <Dropdown.Toggle
              size="sm"
              id="dd-lows"
              className={`filter-toggle ${lowFilter ? `is-active low-active low-${lowFilter}` : ""}`}
              title={currentLow.label}
            >
              <span className="filter-toggle-content">
                <span className="filter-toggle-icon">
                  <Icon icon={currentLow.icon} width="16" aria-hidden="true" />
                </span>
                <span className="filter-toggle-text">{currentLow.short}</span>
              </span>
            </Dropdown.Toggle>
            <Dropdown.Menu align="end" className="filter-menu" style={{ zIndex: 2000 }}>
              {LOW_OPTIONS.map((opt) => (
                <Dropdown.Item
                  as="button"
                  key={opt.label}
                  active={(lowFilter || "") === opt.value}
                  onClick={() => setLowFilter(opt.value)}
                >
                  <span className="d-inline-flex align-items-center">
                    <Icon icon={opt.icon} width="16" className={`me-2 low-icon-${opt.value}`} aria-hidden="true" />
                    {opt.label}
                  </span>
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown>
        </div>
      )}

      {/* Sale only ON/OFF switch (Switch lists can include off-sale titles) */}
      {showScopeToggle && (
        <div className="filter-field filter-field-scope">
          <span className="filter-field-label">Sale only</span>
          <button
            type="button"
            id="scope-switch"
            role="switch"
            aria-checked={saleOnly}
            aria-label={scopeToggleLabel}
            title={scopeToggleLabel}
            className={`scope-switch ${saleOnly ? "is-active" : ""}`}
            onClick={() => setSaleScope(saleOnly ? "all" : "sale")}
          >
            <span className="scope-switch-track" aria-hidden="true">
              <span className="scope-switch-knob" />
            </span>
            <span className="scope-switch-label">{saleOnly ? "ON" : "OFF"}</span>
          </button>
        </div>
      )}
    </div>
      )}
    </div>
  );
};

export default withRouter(FilterDropDown);
