import React from "react";
import ReactDOM from "react-dom";
import { Simulate } from "react-dom/test-utils";
import CoverImage from "./CoverImage";
import noimage from "./noimage.jpg";

test("console covers keep the spinner until the fallback loads and reset on navigation", () => {
  const root = document.createElement("div");
  const render = image => ReactDOM.render(<CoverImage image={image} />, root);
  const cover = () => root.querySelector(".card-img-foreground");
  const spinner = () => root.querySelector(".loading-spinner");
  render("missing.jpg");
  expect(spinner()).toBeTruthy();
  Simulate.error(cover());
  expect(cover().getAttribute("src")).toBe(noimage);
  expect(spinner()).toBeTruthy();
  Simulate.load(cover());
  expect(spinner()).toBeNull();
  render("next.jpg");
  expect(spinner()).toBeTruthy();
  Simulate.load(cover());
  expect(spinner()).toBeNull();
  ReactDOM.unmountComponentAtNode(root);
});

test("a cover awaiting resolution keeps the spinner instead of the no-image art", () => {
  const root = document.createElement("div");
  ReactDOM.render(<CoverImage image={null} placeholder={false} />, root);
  expect(root.querySelector(".card-img-foreground")).toBeNull();
  expect(root.querySelector(".loading-spinner")).toBeTruthy();
  ReactDOM.render(<CoverImage image="later.jpg" placeholder={false} />, root);
  expect(root.querySelector(".card-img-foreground").getAttribute("src")).toBe("later.jpg");
  ReactDOM.unmountComponentAtNode(root);
});

test("covers without a backdrop render one async-decoded image", () => {
  const root = document.createElement("div");
  ReactDOM.render(<CoverImage image="cover.jpg" backdrop={false} />, root);
  expect(root.querySelector(".card-img-background")).toBeNull();
  const cover = root.querySelector(".card-img-foreground");
  expect(cover.getAttribute("src")).toBe("cover.jpg");
  expect(cover.getAttribute("decoding")).toBe("async");
  ReactDOM.unmountComponentAtNode(root);
});
