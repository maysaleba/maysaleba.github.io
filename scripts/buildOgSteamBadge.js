#!/usr/bin/env node
/**
 * Rasterises the Steam badge used by the OG card to functions/_assets/badge-steam.png.
 *
 * Mirrors SteamBadges.js on the detail page: the `bi:steam` iconify glyph on a
 * white disc with a black ring (`.steam-platform` in Steam.css). The glyph is an
 * SVG path and satori can only draw bitmaps for <img>, so it is baked into a PNG
 * here and inlined by scripts/buildOgAssets.js.
 *
 * The CSS ring is `radial-gradient(circle closest-side, #fff calc(100% - 1px),
 * #000 calc(100% - 1px))` on a 22px icon, so 1px. Rendered at 4x the 44px the
 * card draws it at (176px), the ring is 4px.
 *
 * Run this, then `node scripts/buildOgAssets.js`:
 *
 *   node scripts/buildOgSteamBadge.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "functions", "_assets", "badge-steam.png");

// bi:steam (Bootstrap Icons), the same glyph SteamBadges.js draws via <Icon icon="bi:steam" />.
const STEAM_PATH =
  "M.329 10.333A8.01 8.01 0 0 0 7.99 16C12.414 16 16 12.418 16 8s-3.586-8-8.009-8A8.006 8.006 0 0 0 0 7.468l.003.006l4.304 1.769A2.2 2.2 0 0 1 5.62 8.88l1.96-2.844l-.001-.04a3.046 3.046 0 0 1 3.042-3.043a3.046 3.046 0 0 1 3.042 3.043a3.047 3.047 0 0 1-3.111 3.044l-2.804 2a2.223 2.223 0 0 1-3.075 2.11a2.22 2.22 0 0 1-1.312-1.568L.33 10.333Z" +
  "M4.868 12.683a1.715 1.715 0 0 0 1.318-3.165a1.7 1.7 0 0 0-1.263-.02l1.023.424a1.261 1.261 0 1 1-.97 2.33l-.99-.41a1.7 1.7 0 0 0 .882.84Zm3.726-6.687a2.03 2.03 0 0 0 2.027 2.029a2.03 2.03 0 0 0 2.027-2.029a2.03 2.03 0 0 0-2.027-2.027a2.03 2.03 0 0 0-2.027 2.027m2.03-1.527a1.524 1.524 0 1 1-.002 3.048a1.524 1.524 0 0 1 .002-3.048";

// 4x the 44px the card draws it at.
const SIZE = 176;
const RING = 4;

async function build() {
  const { Resvg, initWasm } = await import("@resvg/resvg-wasm");
  const wasm = fs.readFileSync(
    path.join(ROOT, "node_modules", "@resvg", "resvg-wasm", "index_bg.wasm")
  );
  await initWasm(wasm);

  const half = SIZE / 2;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" ` +
    `viewBox="0 0 ${SIZE} ${SIZE}">` +
    `<circle cx="${half}" cy="${half}" r="${half}" fill="#000000"/>` +
    `<circle cx="${half}" cy="${half}" r="${half - RING}" fill="#ffffff"/>` +
    `<g transform="scale(${SIZE / 16})" fill="#000000"><path d="${STEAM_PATH}"/></g>` +
    `</svg>`;

  const rendered = new Resvg(svg).render();
  const png = Buffer.from(rendered.asPng());
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, png);
  console.log(
    `steamBadge: ${rendered.width}x${rendered.height} -> ${path.relative(ROOT, OUT)} (${png.length} bytes)`
  );
}

if (require.main === module) {
  build().catch((error) => {
    console.error(`buildOgSteamBadge: ${error.message}`);
    process.exitCode = 1;
  });
}
