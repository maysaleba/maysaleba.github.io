import { dedupeStaticMeta, observeStaticMetaDuplicates } from "./headMeta";

function meta(attrs) {
  const el = document.createElement("meta");
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  document.head.appendChild(el);
  return el;
}

function resetHead() {
  document.head.innerHTML = "";
}

test("dedupeStaticMeta removes static duplicates once Helmet provides its own tag", () => {
  resetHead();
  const staticDesc = meta({ name: "description", content: "Static default" });
  const staticOgTitle = meta({ property: "og:title", content: "Static OG title" });
  const staticOgImage = meta({ property: "og:image", content: "static.png" });
  // Helmet only provides description and og:title here.
  const helmetDesc = meta({ name: "description", content: "Route description", "data-react-helmet": "true" });
  const helmetOgTitle = meta({ property: "og:title", content: "Route OG title", "data-react-helmet": "true" });

  const removed = dedupeStaticMeta(document);

  expect(removed).toBe(2);
  expect(document.head.contains(staticDesc)).toBe(false);
  expect(document.head.contains(staticOgTitle)).toBe(false);
  // No Helmet equivalent for og:image, so the static fallback stays.
  expect(document.head.contains(staticOgImage)).toBe(true);
  expect(document.head.contains(helmetDesc)).toBe(true);
  expect(document.head.contains(helmetOgTitle)).toBe(true);
});

test("dedupeStaticMeta keeps the static tags when Helmet has not rendered", () => {
  resetHead();
  const staticDesc = meta({ name: "description", content: "Static default" });
  const removed = dedupeStaticMeta(document);
  expect(removed).toBe(0);
  expect(document.head.contains(staticDesc)).toBe(true);
});

test("dedupeStaticMeta also removes duplicate og:type", () => {
  resetHead();
  const staticType = meta({ property: "og:type", content: "website" });
  meta({ property: "og:type", content: "website", "data-react-helmet": "true" });
  expect(dedupeStaticMeta(document)).toBe(1);
  expect(document.head.contains(staticType)).toBe(false);
});

test("observeStaticMetaDuplicates cleans up when Helmet adds tags later", async () => {
  resetHead();
  const staticDesc = meta({ name: "description", content: "Static default" });
  const stop = observeStaticMetaDuplicates(document);
  // Simulate a lazy page whose Helmet tags mount after the initial render.
  meta({ name: "description", content: "Lazy route description", "data-react-helmet": "true" });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(document.head.contains(staticDesc)).toBe(false);
  stop();
});
