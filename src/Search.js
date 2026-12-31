import * as React from 'react';
import { styled } from '@mui/material/styles';
import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import IconButton from '@mui/material/IconButton';
import { withRouter } from "react-router-dom";
import { normalizePathname } from "./utils/catalogQuery";
import { prefetchSteamFilterData } from "./utils/steamCatalog";
import { prefetchSwitchFilterData } from "./utils/switchCatalog";
import { prefetchPlaystationFilterData } from "./utils/playstationCatalog";

// Searching always switches the list to the full catalog files, so start
// downloading the ones the destination route needs as soon as the user enters
// the search field. The catalog loaders dedupe repeated calls.
export function prefetchSearchCatalog(pathname) {
  const path = normalizePathname(pathname);
  if (path === "/steam") {
    prefetchSteamFilterData();
  } else if (path === "/playstation") {
    prefetchPlaystationFilterData();
  } else if (path === "/switch" || path === "/switch-2") {
    prefetchSwitchFilterData();
  } else {
    // Submission from the home page or any other route opens /allgames.
    prefetchSwitchFilterData();
    prefetchPlaystationFilterData();
  }
}


const Search = styled('div')(({ theme }) => ({
  position: 'relative',
  borderRadius: 20,
  backgroundColor: 'var(--search-bg)',
  border: '1px',
  // borderStyle: 'solid',
  borderColor: 'var(--search-border)',
  // marginLeft: 10,
   "& :first-of-type": {
    flexGrow: 1
  },
  width: 'auto',
 '.MuiInputBase-root': {
    width: '100%',
    
  }
}));

const SearchIconWrapper = styled('div')(({ theme }) => ({
  padding: 2,
  height: '100%',
  // position: 'absolute',
  // pointerEvents: 'none',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  // backgroundColor: 'black',
  // width: '100%',
}));

const StyledInputBase = styled(InputBase)(({ theme }) => ({
  color: 'var(--search-text)',
  '& .MuiInputBase-input': {
    '&::placeholder': {
  color: 'var(--search-text)',
  opacity: 0.8,
},
    padding: theme.spacing(1, 1, 1, 0),
    // vertical padding + font size from searchIcon
    paddingLeft: `calc(1em + ${theme.spacing(0)})`,
    paddingRight: `calc(1em + ${theme.spacing(0)})`,
    transition: theme.transitions.create('width'),
    width: '100%'
  }
}));

const SearchAppBar = props => {
const {history, onPlatformDrop, onPlatformChange, onPriceRangeDrop, clearPriceRange, searchQuery, setSearchQuery, clearGenre, onDropDownChange, onRegionChange} = props;
const [searchText, setSearchText] = React.useState(searchQuery || "");
return <SearchField searchText={searchText} setSearchText={setSearchText}
  onFocusSearch={() => prefetchSearchCatalog(history.location.pathname)}
  onClear={() => { setSearchText(""); setSearchQuery(""); }}
  onSubmit={(e) => {
  e.preventDefault();

  const value = searchText.trim();
  const path = String(history.location.pathname || "").replace(/\/+$/, "") || "/";

  const params = new URLSearchParams();
  if (value) params.set("s", value);
  params.set("sort", "Popular");

  clearGenre();
  clearPriceRange();
  onPriceRangeDrop("All Price Range");
  onDropDownChange("All Genres");
  onRegionChange?.("");
  setSearchQuery(value);

  if (path === "/steam") {
    history.push(`/steam?${params.toString()}`);
    onPlatformChange("Steam");
    onPlatformDrop("Steam");
  } else if (path === "/playstation") {
    history.push(`/playstation?${params.toString()}`);
    onPlatformChange("Playstation");
    onPlatformDrop("Playstation");
  } else if (path === "/switch") {
    history.push(`/switch?${params.toString()}`);
    onPlatformChange("Switch");
    onPlatformDrop("Switch");
  } else if (path === "/switch-2") {
    history.push(`/switch-2?${params.toString()}`);
    onPlatformChange("Switch 2");
    onPlatformDrop("Switch 2");
  } else {
    history.push(`/allgames?${params.toString()}`);
    onPlatformChange("");
    onPlatformDrop("All Platforms");
  }
}}
/>;
};

export function SearchField({ searchText, setSearchText, onClear, onSubmit, onFocusSearch, placeholder = "May Sale Ba?" }) {
return (
	 <Box sx={{ flexGrow: 1 }}>
	 	<Search sx={{width: {xs: '92vw', md: '50vw', lg: '30vw'}, margin: 'auto', marginBottom: '20px'}}>
      <form style={{ display: "flex" }} onSubmit={onSubmit}>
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
            sx={{ padding: theme => theme.spacing(1) }}
            >
              <SearchIcon style={{color:'var(--search-text)'}} />
              </IconButton>
            </SearchIconWrapper>
            </form>
          </Search>
    	</Box>

  );
}

export default withRouter(SearchAppBar);
