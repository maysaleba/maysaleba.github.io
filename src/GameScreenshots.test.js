import React from "react";
import ReactDOM from "react-dom";
import { Simulate } from "react-dom/test-utils";
import GameScreenshots, {
  nintendoScreenshotSource,
  steamScreenshotSource,
} from "./features/gameDetails/GameScreenshots";

const nintendoBase =
  "https://assets.nintendo.com/image/upload/q_auto/f_auto/dpr_2.0/store/software/switch/70010000000001";

test("screenshot source builders resize Nintendo and Steam images", () => {
  const target = `${nintendoBase}/shot`;
  const encoded = encodeURIComponent(target);
  expect(nintendoScreenshotSource(target, 600)).toEqual({
    proxy: `https://images.weserv.nl/?url=${encoded}&w=600&output=webp&q=75`,
    fallback: target,
  });
  expect(steamScreenshotSource("https://cdn/steam/screen.1920x1080.jpg", 600)).toEqual({
    proxy: "https://images.weserv.nl/?url=https%3A%2F%2Fcdn%2Fsteam%2Fscreen.600x338.jpg&w=600&output=webp&q=75",
    fallback: "https://cdn/steam/screen.600x338.jpg",
  });
});

test("GameScreenshots renders the Switch gallery, previews, and zoom viewer", () => {
  const images = [`${nintendoBase}/one`, `${nintendoBase}/two`];
  const root = document.createElement("div");
  ReactDOM.render(
    <GameScreenshots
      images={images}
      title="Alpha Game"
      prefix="game"
      resolveSrc={nintendoScreenshotSource}
    />,
    root
  );
  const screenshot = root.querySelector(".carousel img");
  expect(screenshot.src).toContain(`url=${encodeURIComponent(images[0])}&w=600&`);
  expect(root.querySelectorAll(".game-previews img")).toHaveLength(2);
  expect(root.querySelector(".game-previews img").src).toContain(`url=${encodeURIComponent(images[0])}&w=160&`);

  // A failed proxy request falls back to the original full-size URL.
  Simulate.error(screenshot);
  expect(screenshot.getAttribute("src")).toBe(images[0]);
  Simulate.load(screenshot);
  expect(screenshot.parentElement.querySelector(".loading-spinner")).toBeNull();

  Simulate.click(root.querySelector(".game-zoom"));
  expect(document.querySelector(".game-viewer img").src).toContain(`url=${encodeURIComponent(images[0])}&w=960&`);
  Simulate.click(document.querySelector(".game-viewer-close"));
  expect(document.querySelector(".game-viewer")).toBeNull();

  ReactDOM.unmountComponentAtNode(root);
});
