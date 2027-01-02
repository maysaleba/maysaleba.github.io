import * as React from 'react';
import { styled } from '@mui/material/styles';
import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';
import ClearIcon from '@mui/icons-material/Clear';
import SearchIcon from "@mui/icons-material/Search";
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Grow from '@mui/material/Grow';
import { Icon } from "@iconify/react";
import { withRouter } from "react-router-dom";
import { normalizePathname, resolveSearchTarget, searchPlatformKey } from "./utils/catalogQuery";
import { prefetchSteamFilterData } from "./utils/steamCatalog";
import { prefetchSwitchFilterData } from "./utils/switchCatalog";
import { prefetchPlaystationFilterData } from "./utils/playstationCatalog";

// Platform choices shared with the home page (the old platform pills). The
// picker sits at the left of the search field as an icon; the labels show in
// the menu when it is opened.
export const SEARCH_PLATFORM_OPTIONS = [
  { key: "all", label: "All", icon: "mdi:view-grid-outline" },
  { key: "switch", label: "Switch", icon: "mdi:nintendo-switch" },
  { key: "playstation", label: "PlayStation", icon: "bi:playstation" },
  { key: "steam", label: "Steam", icon: "bi:steam" },
];

// Searching always switches the list to the full catalog files, so start
// downloading the ones the destination route needs as soon as the user enters
// the search field. The catalog loaders dedupe repeated calls.
export function prefetchSearchCatalog(pathname, homePlatform, platformChoice = "") {
  const target = resolveSearchTarget({ pathname, homePlatform, platformChoice });
  if (target.pathname === "/steam") {
    prefetchSteamFilterData();
  } else if (target.pathname === "/playstation") {
    prefetchPlaystationFilterData();
  } else if (target.pathname === "/switch" || target.pathname === "/switch-2") {
    prefetchSwitchFilterData();
  } else {
    // A search across every console opens /allgames.
    prefetchSwitchFilterData();
    prefetchPlaystationFilterData();
  }
}


// Matches the live site's search bar style: pill corners, white surface with
// no shadow, 16px text and a 44px-tall field.
const Search = styled('div')(({ theme }) => ({
  position: 'relative',
  borderRadius: 20,
  backgroundColor: 'var(--search-bg)',
  width: 'auto',
 '.MuiInputBase-root': {
    flexGrow: 1,
    width: '100%',
    height: '44px',
  }
}));

const PlatformPicker = styled('div')({
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  // Sits inset inside the pill rather than hugging the rounded edge.
  paddingLeft: '12px',
});

// Square (slightly rounded) icon button in the search field's default text
// color, with the platform icon and caret.
const PlatformToggle = styled('button')({
  appearance: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0px',
  height: '28px',
  padding: '0 3px 0 5px',
  border: 0,
  borderRadius: '8px',
  backgroundColor: 'transparent',
  color: 'var(--search-text)',
  cursor: 'pointer',
  '&:hover': {
    backgroundColor: 'transparent',
  },
  '&:focus-visible': {
    backgroundColor: 'transparent',
    outline: 'none',
  },
  '& svg': {
    flex: 'none',
  },
});

// Caret inside the toggle: rotates 180deg while the menu is open.
const PlatformCaret = styled('span')(({ open }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
  transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  willChange: 'transform',
}));

// Fixed-size centered box for the dropdown row icons so every platform logo
// lines up in the same column regardless of its glyph proportions.
const PlatformMenuIcon = styled('span')({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '20px',
  height: '20px',
  flexShrink: 0,
});

// Subtle vertical separator between the platform badge and the text field.
const PlatformSeparator = styled('span')({
  width: '1px',
  height: '20px',
  marginLeft: '7px',
  marginRight: '0px',
  backgroundColor: 'rgba(128, 128, 128, 0.3)',
  flexShrink: 0,
});

const SearchIconWrapper = styled('div')(({ theme }) => ({
  padding: 0,
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
}));

const StyledInputBase = styled(InputBase)(({ theme }) => ({
  color: 'var(--search-text)',
  fontSize: '0.9rem',
  '& .MuiInputBase-input': {
    '&::placeholder': {
  color: 'var(--search-text)',
  opacity: 0.8,
  // Match the input text size (the global placeholder rule sets 15px).
  fontSize: 'inherit',
},
    padding: theme.spacing(1, 1, 1, 0),
    // vertical padding + font size from searchIcon
    paddingLeft: '9px',
    paddingRight: `calc(1em + ${theme.spacing(0)})`,
    transition: theme.transitions.create('width'),
    width: '100%'
  }
}));

const SearchAppBar = props => {
const {
  history,
  location,
  onPlatformDrop,
  onPlatformChange,
  onPriceRangeDrop,
  clearPriceRange,
  searchQuery,
  setSearchQuery,
  clearGenre,
  onDropDownChange,
  onRegionChange,
  homePlatform,
  onHomePlatformChange,
  platformField,
} = props;
const [searchText, setSearchText] = React.useState(searchQuery || "");
const currentLocation = location || history.location;
const pathname = currentLocation.pathname;
const isHome = normalizePathname(pathname) === "/";
// The home page picker follows the selected home platform; list pages show
// the list's current platform and keep a picker change pending until the
// search is submitted (so the current cards stay as they are).
const basePlatformKey = searchPlatformKey(isHome ? homePlatform : platformField);
const [draftPlatformKey, setDraftPlatformKey] = React.useState(null);
React.useEffect(() => {
  setDraftPlatformKey(null);
}, [basePlatformKey, pathname]);
const activePlatformKey = draftPlatformKey ?? basePlatformKey;
const changedPlatformKey = !isHome && activePlatformKey !== basePlatformKey
  ? activePlatformKey
  : "";
const searchTarget = () => resolveSearchTarget({
  pathname,
  homePlatform: isHome ? activePlatformKey : "",
  platformChoice: changedPlatformKey,
  platforms: new URLSearchParams(currentLocation.search || "").get("platforms") || "",
});

return <SearchField searchText={searchText} setSearchText={setSearchText}
  platformKey={activePlatformKey}
  onPlatformSelect={(key) => {
    setDraftPlatformKey(key);
    if (isHome) onHomePlatformChange?.(key);
  }}
  onFocusSearch={() => prefetchSearchCatalog(
    pathname,
    isHome ? activePlatformKey : "",
    changedPlatformKey
  )}
  onClear={() => { setSearchText(""); setSearchQuery(""); }}
  onSubmit={(e) => {
  e.preventDefault();

  const value = searchText.trim();
  const target = searchTarget();

  const params = new URLSearchParams();
  if (value) params.set("s", value);
  params.set("sort", "Popular");
  if (target.platforms.length) params.set("platforms", target.platforms.join(","));

  clearGenre();
  clearPriceRange();
  onPriceRangeDrop("All Price Range");
  onDropDownChange("All Genres");
  onRegionChange?.("");
  setSearchQuery(value);

  history.push(`${target.pathname}?${params.toString()}`);
  onPlatformChange(target.platformField);
  onPlatformDrop(target.platformLabel);
}}
/>;
};

export function SearchField({
  searchText,
  setSearchText,
  onClear,
  onSubmit,
  onFocusSearch,
  placeholder = "May Sale Ba?",
  platformKey = "all",
  onPlatformSelect,
}) {
const [menuOpen, setMenuOpen] = React.useState(false);
const pickerRef = React.useRef(null);
const currentPlatform =
  SEARCH_PLATFORM_OPTIONS.find((option) => option.key === platformKey) || SEARCH_PLATFORM_OPTIONS[0];
return (
	 <Box sx={{ width: "100%", minWidth: 0, display: "flex", alignItems: "center" }}>
	 	<Search sx={{ width: "100%", maxWidth: 640, margin: "0 auto" }}>
      <form style={{ display: "flex", alignItems: "center" }} onSubmit={onSubmit}>
            <PlatformPicker ref={pickerRef}>
              <PlatformToggle
                type="button"
                aria-label={`Platform: ${currentPlatform.label}`}
                title={currentPlatform.label}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <Icon icon={currentPlatform.icon} width="18" aria-hidden="true" />
                <PlatformCaret open={menuOpen} aria-hidden="true">
                  <Icon icon="mdi:chevron-down" width="16" aria-hidden="true" />
                </PlatformCaret>
              </PlatformToggle>
              <PlatformSeparator aria-hidden="true" />
              <Menu
                anchorEl={pickerRef.current}
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                // Small dropdown: don't lock body scrolling, which otherwise
                // hides the page scrollbar while the menu is open.
                disableScrollLock
                TransitionComponent={Grow}
                transitionDuration={{ enter: 200, exit: 150 }}
                TransitionProps={{
                  easing: {
                    enter: "cubic-bezier(0.22, 1, 0.36, 1)",
                    exit: "cubic-bezier(0.4, 0, 1, 1)",
                  },
                }}
                MenuListProps={{
                  "aria-label": "Search platform",
                  dense: true,
                  sx: { padding: "6px 0", backgroundColor: "transparent" },
                }}
                PaperProps={{
                  sx: {
                    minWidth: 0,
                    borderRadius: "4px",
                    marginTop: "4px",
                    willChange: "transform, opacity",
                    backgroundColor: "var(--surface-bg, #ffffff)",
                    color: "var(--text-main, #171717)",
                    border: "1px solid var(--section-border, rgba(90, 51, 255, 0.14))",
                  },
                }}
              >
                {SEARCH_PLATFORM_OPTIONS.map((option) => (
                  <MenuItem
                    key={option.key}
                    dense
                    onClick={() => {
                      setMenuOpen(false);
                      onPlatformSelect?.(option.key);
                    }}
                    sx={{
                      minHeight: 0,
                      padding: "8px 14px",
                      gap: "10px",
                      fontSize: "0.85rem",
                      lineHeight: 1.35,
                      fontFamily: "Cairo, sans-serif",
                      color: "inherit",
                      "&:hover, &.Mui-focusVisible, &[aria-selected='true']": {
                        backgroundColor: "var(--surface-soft-bg, rgba(0, 0, 0, 0.06))",
                      },
                    }}
                  >
                    <PlatformMenuIcon aria-hidden="true">
                      <Icon icon={option.icon} width="18" />
                    </PlatformMenuIcon>
                    <span>{option.label}</span>
                  </MenuItem>
                ))}
              </Menu>
            </PlatformPicker>
            <StyledInputBase
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onFocus={onFocusSearch}
              onTouchStart={onFocusSearch}
              autoComplete="off"
              placeholder={placeholder}
              id="s"
            />

{searchText && (
  <IconButton
    type="button"
    aria-label="Clear search"
    onClick={onClear}
    sx={{
      position: "absolute",
      right: "42px",
      top: "50%",
      transform: "translateY(-50%)",
      width: "28px",
      height: "28px",
      padding: 0,
      color: "var(--search-text)",
    }}
  >
    <ClearIcon fontSize="small" />
  </IconButton>
)}


            
            <SearchIconWrapper>
            <IconButton type="submit"
            sx={{ padding: theme => theme.spacing(1), marginRight: "2px" }}
            >
              <SearchIcon style={{ color: 'var(--search-text)' }} />
              </IconButton>
            </SearchIconWrapper>
            </form>
          </Search>
    	</Box>

  );
}

export default withRouter(SearchAppBar);
