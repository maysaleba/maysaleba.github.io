// Single source of truth for the genre dropdown and genre filtering across the
// Switch, Steam, and PlayStation catalogs. Source tokens from each catalog
// (Nintendo eShop labels, Steam tags, PlayStation store genres) are grouped
// under one canonical label per genre so the dropdown stays readable and every
// platform matches the same option.
export const ALL_GENRES_LABEL = "All Genres";

export const GENRE_LABELS = [
  "Action",
  "Adventure",
  "Arcade",
  "Board Game",
  "Casual",
  "Education",
  "Fighting",
  "First-Person",
  "Horror",
  "Indie",
  "Multiplayer",
  "Music",
  "Platformer",
  "Puzzle",
  "Racing",
  "Role-Playing",
  "Shooter",
  "Simulation",
  "Sports",
  "Strategy",
  "Other",
];

export const GENRE_OPTIONS = [ALL_GENRES_LABEL, ...GENRE_LABELS];

// Additional source spellings that map onto canonical labels. The canonical
// label itself is always accepted directly, so this table only needs aliases.
const GENRE_SOURCE_ALIASES = {
  "narrative adventure": ["Adventure"],
  pinball: ["Arcade"],
  "board game": ["Board Game"],
  tabletop: ["Board Game"],
  casual: ["Casual"],
  family: ["Casual"],
  lifestyle: ["Casual"],
  unique: ["Casual"],
  education: ["Education"],
  educational: ["Education"],
  study: ["Education"],
  training: ["Education"],
  practical: ["Education"],
  "brain training": ["Puzzle", "Education"],
  quiz: ["Puzzle", "Education"],
  "first-person shooter": ["First-Person", "Shooter"],
  "first person shooter": ["First-Person", "Shooter"],
  "first-person": ["First-Person"],
  "first person": ["First-Person"],
  horror: ["Horror"],
  indie: ["Indie"],
  multiplayer: ["Multiplayer"],
  party: ["Multiplayer"],
  "massively multiplayer": ["Multiplayer"],
  "music/rhythm": ["Music"],
  music: ["Music"],
  other: ["Other"],
  utility: ["Other"],
  application: ["Other"],
  video: ["Other"],
  communication: ["Other"],
  adult: ["Other"],
  "early access": ["Other"],
  "free to play": ["Other"],
  platformer: ["Platformer"],
  puzzle: ["Puzzle"],
  racing: ["Racing"],
  "driving/racing": ["Racing"],
  "role playing": ["Role-Playing"],
  "role playing games": ["Role-Playing"],
  roleplaying: ["Role-Playing"],
  rpg: ["Role-Playing"],
  shooter: ["Shooter"],
  shooting: ["Shooter"],
  simulation: ["Simulation"],
  simulator: ["Simulation"],
  sport: ["Sports"],
  sports: ["Sports"],
  football: ["Sports"],
  golf: ["Sports"],
  tennis: ["Sports"],
  fitness: ["Sports"],
  "health & fitness": ["Sports"],
  "health and fitness": ["Sports"],
  strategy: ["Strategy"],
  fighting: ["Fighting"],
  action: ["Action"],
  adventure: ["Adventure"],
  arcade: ["Arcade"],
};

function normalizeKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[/-]+/g, " ")
    .replace(/\s+/g, " ");
}

const GENRE_ALIASES = new Map();

function registerAlias(token, labels) {
  const key = normalizeKey(token);
  if (!key) return;
  const current = GENRE_ALIASES.get(key) || [];
  for (const label of labels) {
    if (!current.includes(label)) current.push(label);
  }
  GENRE_ALIASES.set(key, current);
}

for (const label of GENRE_LABELS) registerAlias(label, [label]);
for (const [token, labels] of Object.entries(GENRE_SOURCE_ALIASES)) {
  registerAlias(token, labels);
}

const CANONICAL_KEYS = new Set(GENRE_LABELS.map((label) => label.toLowerCase()));

function aliasesFor(token) {
  return GENRE_ALIASES.get(normalizeKey(token)) || [];
}

// Canonical genre labels present in a comma-separated or array genre value.
// Filtering checks every card on each filter change, so the parsed source
// string is cached: catalog genre strings repeat heavily across rows.
const GENRE_INFO_CACHE = new Map();
const MAX_GENRE_INFO_CACHE = 8192;
const EMPTY_GENRE_INFO = {
  labels: [],
  canonical: new Set(),
  raw: new Set(),
  rawList: [],
};

function buildGenreInfo(source) {
  const labels = [];
  const seen = new Set();
  const rawList = [];
  for (const part of source.split(",")) {
    const normalized = part.trim().toLowerCase();
    if (normalized) rawList.push(normalized);
    for (const label of aliasesFor(part)) {
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      labels.push(label);
    }
  }
  return {
    labels,
    canonical: new Set(labels.map((label) => label.toLowerCase())),
    raw: new Set(rawList),
    rawList,
  };
}

function genreInfo(genre) {
  if (genre == null || genre === "") return EMPTY_GENRE_INFO;
  const source = typeof genre === "string"
    ? genre
    : Array.isArray(genre) ? genre.join(",") : String(genre);
  let info = GENRE_INFO_CACHE.get(source);
  if (!info) {
    if (GENRE_INFO_CACHE.size >= MAX_GENRE_INFO_CACHE) GENRE_INFO_CACHE.clear();
    info = buildGenreInfo(source);
    GENRE_INFO_CACHE.set(source, info);
  }
  return info;
}

export function genreTokens(genre) {
  return genreInfo(genre).labels;
}

export function normalizeGenre(genre = "") {
  return genreInfo(genre).labels
    .map((label) => label.toLowerCase())
    .join(", ");
}

// Selected genre filter values are resolved to canonical labels too, so old
// combined URLs (e.g. "Role-Playing, RPG") keep working.
const GENRE_FILTER_CACHE = new Map();

export function genreFilterTokens(filterField = "") {
  const source = String(filterField ?? "");
  if (!source.trim()) return [];
  const cached = GENRE_FILTER_CACHE.get(source);
  if (cached) return cached;
  const out = [];
  const seen = new Set();
  const add = (token) => {
    const key = String(token).trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(key);
  };
  for (const part of source.split(",")) {
    const labels = aliasesFor(part);
    if (labels.length) {
      for (const label of labels) add(label);
    } else {
      const cleaned = String(part)
        .replace(/[^a-zA-Z0-9 -]/g, "")
        .replace(/\s/g, "")
        .toLowerCase();
      if (cleaned) add(cleaned);
    }
  }
  if (GENRE_FILTER_CACHE.size >= 256) GENRE_FILTER_CACHE.clear();
  GENRE_FILTER_CACHE.set(source, out);
  return out;
}

export function genreMatchesFilter(genre, filterGenres) {
  if (!Array.isArray(filterGenres) || filterGenres.length === 0) return true;
  const info = genreInfo(genre);
  for (const token of filterGenres) {
    if (info.canonical.has(token) || info.raw.has(token)) return true;
    // Unknown/custom filter values keep the old substring behavior.
    if (!CANONICAL_KEYS.has(token) && info.rawList.some((value) => value.includes(token))) {
      return true;
    }
  }
  return false;
}
