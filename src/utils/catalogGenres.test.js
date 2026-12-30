import {
  ALL_GENRES_LABEL,
  GENRE_LABELS,
  GENRE_OPTIONS,
  genreFilterTokens,
  genreMatchesFilter,
  genreTokens,
  normalizeGenre,
} from "./catalogGenres";
import { createCatalogFilterContext, matchesCatalogFilters } from "./catalogFilters";

const genreContext = (filterField) => createCatalogFilterContext({
  filterField,
  searchQuery: "",
  publisherFilter: "",
  routePlatformField: "",
  priceRangeDropDown: "All Price Range",
  priceRangeField: 99999,
  priceRangeLow: 0,
  priceRangeLowExclusive: false,
  regionFilter: { include: [], available: [], exclude: [] },
  latestDropDown: "Popular",
  deckFilter: "",
  lowFilter: "",
  typeFilter: undefined,
  rates: {},
  saleStatus: {},
});

const review = (genre, platform = "Nintendo Switch") => ({
  platform,
  Title: "Test Game",
  genre,
  SalePrice: "10",
});

test("genre dropdown uses one clean label per genre", () => {
  expect(GENRE_OPTIONS[0]).toBe(ALL_GENRES_LABEL);
  expect(GENRE_OPTIONS).toEqual([ALL_GENRES_LABEL, ...GENRE_LABELS]);
  expect(GENRE_LABELS).toContain("Role-Playing");
  expect(GENRE_LABELS).not.toContain("Role-Playing, RPG");
  expect(GENRE_LABELS.some((label) => label.includes(","))).toBe(false);
  expect(new Set(GENRE_OPTIONS).size).toBe(GENRE_OPTIONS.length);
});

test("genre aliases normalize to canonical labels across all catalogs", () => {
  expect(normalizeGenre("Role Playing Games")).toBe("role-playing");
  expect(normalizeGenre("RPG")).toBe("role-playing");
  expect(normalizeGenre("Role-playing, Adventure")).toBe("role-playing, adventure");
  expect(normalizeGenre("Sports")).toBe("sports");
  expect(normalizeGenre("Sport")).toBe("sports");
  expect(normalizeGenre("Board game")).toBe("board game");
  expect(normalizeGenre("Tabletop")).toBe("board game");
  expect(normalizeGenre("Party")).toBe("multiplayer");
  expect(normalizeGenre("Massively Multiplayer")).toBe("multiplayer");
  expect(normalizeGenre("Health & Fitness")).toBe("sports");
  expect(normalizeGenre("Driving/Racing")).toBe("racing");
  expect(normalizeGenre("Simulator")).toBe("simulation");
  expect(normalizeGenre("Music/Rhythm")).toBe("music");
  expect(normalizeGenre("First-Person Shooter")).toBe("first-person, shooter");
  expect(normalizeGenre("Brain Training")).toBe("puzzle, education");
  expect(normalizeGenre("Lifestyle")).toBe("casual");
  expect(normalizeGenre("Utility")).toBe("other");
});

test("every source genre token from Switch, Steam, and PlayStation maps to a label", () => {
  const tokens = [
    // Switch / Nintendo eShop
    "Action", "Adventure", "Puzzle", "Arcade", "Simulation", "Strategy",
    "Role-playing", "Platformer", "Other", "Party", "Multiplayer", "Sports",
    "Racing", "Board game", "Board Game", "Education", "Fighting", "Lifestyle",
    "Training", "Shooter", "Study", "Music", "Utility", "First-person",
    "Practical", "RPG", "Video", "Communication", "First-Person Shooter",
    "Health & Fitness", "Indie", "Football",
    // Steam
    "Casual", "Early Access", "Massively Multiplayer", "Free to Play",
    // PlayStation
    "Role Playing Games", "Horror", "Family", "Driving/Racing", "Unique",
    "Sport", "Simulator", "Brain Training", "Music/Rhythm", "Adult",
    "Educational", "Quiz", "Fitness",
  ];
  for (const token of tokens) {
    expect({ token, mapped: genreTokens(token).length > 0 }).toEqual({ token, mapped: true });
  }
});

test("genre filter resolves aliases and legacy combined labels", () => {
  expect(genreFilterTokens("Role-Playing")).toEqual(["role-playing"]);
  expect(genreFilterTokens("Role-Playing, RPG")).toEqual(["role-playing"]);
  expect(genreFilterTokens("Board Game")).toEqual(["board game"]);
  expect(genreFilterTokens("")).toEqual([]);

  const rolePlaying = genreContext("Role-Playing");
  expect(matchesCatalogFilters(review("RPG", "Steam"), rolePlaying, {})).toBe(true);
  expect(matchesCatalogFilters(review("Role Playing Games, Action", "Playstation"), rolePlaying, {})).toBe(true);
  expect(matchesCatalogFilters(review("Role-playing, Adventure"), rolePlaying, {})).toBe(true);
  expect(matchesCatalogFilters(review("Action"), rolePlaying, {})).toBe(false);

  // Old bookmarked URLs with the combined dropdown label still match.
  const legacy = genreContext("Role-Playing, RPG");
  expect(matchesCatalogFilters(review("RPG", "Steam"), legacy, {})).toBe(true);

  const sports = genreContext("Sports");
  expect(matchesCatalogFilters(review("Sport", "Playstation"), sports, {})).toBe(true);
  expect(matchesCatalogFilters(review("Sports"), sports, {})).toBe(true);
  expect(matchesCatalogFilters(review("Health & Fitness"), sports, {})).toBe(true);
  expect(matchesCatalogFilters(review("Action"), sports, {})).toBe(false);
});

test("genreMatchesFilter does not match partial substrings of canonical genres", () => {
  expect(genreMatchesFilter("Mother", genreFilterTokens("Other"))).toBe(false);
  expect(genreMatchesFilter("Action", genreFilterTokens("Action"))).toBe(true);
  expect(genreMatchesFilter("", genreFilterTokens("Action"))).toBe(false);
  expect(genreMatchesFilter("", [])).toBe(true);
});
