import datablitzPrices from "../../datablitz_prices.json";

export function normalizeDatablitzSlug(slug = "") {
  return String(slug)
    .toLowerCase()
    .replace(/-ps4-ps5(?=-|$)/g, "-ps4")
    .replace(/-?nintendo-switch-2-edition/g, "")
    .replace(/-?standard-edition/g, "")
    .replace(/-?anniversary-edition/g, "")
    .replace(/-?for-nintendo-switch/g, "")
    .replace(/-?plus/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

export function getDatablitzEntry(slug) {
  if (!Array.isArray(datablitzPrices)) return null;
  const target = normalizeDatablitzSlug(slug);
  return datablitzPrices.find(
    (item) => normalizeDatablitzSlug(item.slug) === target
  ) || null;
}

export function getDatablitzAvailabilityTone(availability = "") {
  const value = String(availability).toLowerCase();
  if (value.includes("out") && value.includes("stock")) return "is-out";
  if (value.includes("in") && value.includes("stock")) return "is-in";
  if (value.includes("pre") && value.includes("order")) return "is-pre";
  if (value.includes("low") && value.includes("stock")) return "is-low";
  return "is-unknown";
}
