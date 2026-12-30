export const PRICE_MAP = {
  "All Price Range": [0, Number.POSITIVE_INFINITY, false],
  // Free titles have their own button; valued ranges only match paid games.
  "Free": [0, 0, false],
  "P0-100": [0, 100, false],
  "P101-250": [100, 250, true],
  "P251-500": [250, 500, true],
  "P501-750": [500, 750, true],
  "P751-1,000": [750, 1000, true],
  "P1,001-1,500": [1000, 1500, true],
  "P1,501-2,000": [1500, 2000, true],
  "P2,001-2,500": [2000, 2500, true],
  "P2,501+": [2500, Number.POSITIVE_INFINITY, true],
  "≤ P100": [0, 100, false],
  "≤ P250": [0, 250, false],
  "≤ P500": [0, 500, false],
  "≤ P750": [0, 750, false],
  "≤ P1,000": [0, 1000, false],
  "≤ P1,500": [0, 1500, false],
  "≤ P2,000": [0, 2000, false],
  "≤ P2,500": [0, 2500, false],
  "≤ P2,500+": [0, Number.POSITIVE_INFINITY, false],
};

export function normalizeRegionFilter(input) {
  if (typeof input === "string") {
    const code = input.trim().toUpperCase();
    return { include: code ? [code] : [], available: [], exclude: [] };
  }

  const normalize = (values) => [
    ...new Set(
      (Array.isArray(values) ? values : [])
        .map((value) => String(value || "").trim().toUpperCase())
        .filter(Boolean)
    ),
  ];

  const include = normalize(input?.include);
  const available = normalize(input?.available ?? input?.top3).filter(
    (code) => !include.includes(code)
  );
  const exclude = normalize(input?.exclude).filter(
    (code) => !include.includes(code) && !available.includes(code)
  );

  return { include, available, exclude };
}

export function parsePriceRange(label) {
  const compactRange = label.replace(/,/g, "").match(/^P(\d+)-(\d+)$/);
  const compactUpper = label.replace(/,/g, "").match(/^P(\d+)\+$/);

  return compactRange
    ? [
        compactRange[1] === "0" ? 0 : Number(compactRange[1]) - 1,
        Number(compactRange[2]),
        compactRange[1] !== "0",
      ]
    : compactUpper
    ? [Number(compactUpper[1]) - 1, Number.POSITIVE_INFINITY, true]
    : PRICE_MAP[label] ?? PRICE_MAP["All Price Range"];
}

export function formatPriceRange(min, max) {
  if (max === 0) return "Free";
  const lowerLabel = min === 0 ? "P0" : `P${min + 1}`;
  return Number.isFinite(max)
    ? `${lowerLabel}-${max.toLocaleString()}`
    : `${lowerLabel}+`;
}
