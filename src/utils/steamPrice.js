const wholePesos = new Intl.NumberFormat("en-PH", {
  style: "currency", currency: "PHP", maximumFractionDigits: 0, useGrouping: false,
});

export function formatSteamPrice(value) {
  const amount = typeof value === "string" ? Number(value.replace(/[₱,]/g, "")) : value;
  return Number.isFinite(amount) ? wholePesos.format(Math.ceil(amount)) : "";
}
