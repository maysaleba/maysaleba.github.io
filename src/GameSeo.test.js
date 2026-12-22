import React from "react";
import ReactDOM from "react-dom";
import { Helmet } from "react-helmet";
import GameSeo from "./features/gameDetails/GameSeo";

const baseGame = {
  Title: "Hollow Knight",
  platform: "Nintendo Switch",
  Slug: "hollow-knight-switch",
  Image: "https://example.com/hollow-knight.jpg",
};

function renderSeo(game) {
  const root = document.createElement("div");
  ReactDOM.render(<GameSeo game={game} />, root);
  const { metaTags } = Helmet.peek();
  const robots = metaTags.find((tag) => tag.name === "robots");
  ReactDOM.unmountComponentAtNode(root);
  return robots;
}

test("on-sale game pages stay indexable", () => {
  const robots = renderSeo({ ...baseGame, SaleStarted: "2026-12-17", SaleEnds: "2027-01-02" });
  expect(robots?.content).toBe("index,follow");
});

test("no-deal game pages are noindex,follow", () => {
  const robots = renderSeo({ ...baseGame, SaleStarted: "0000-00-00", SaleEnds: "" });
  expect(robots?.content).toBe("noindex,follow");
});
