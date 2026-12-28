#!/usr/bin/env node
/**
 * Rasterises the Switch 2 mark used by the OG card to functions/_assets/switch2-logo.png.
 *
 * The site draws the mark as an inline SVG in src/features/gameDetails/Switch2Badge.js
 * (red bar above the cover on Switch 2 games). Satori cannot render SVG paths for
 * <img>, and Cloudflare Pages Functions can only import text, so the path is
 * baked into a PNG here and inlined as a data URI by scripts/buildOgAssets.js.
 *
 * Run this, then `node scripts/buildOgAssets.js`, if the mark ever changes:
 *
 *   node scripts/buildSwitch2Logo.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "functions", "_assets", "switch2-logo.png");

// Copied from Switch2Icon's <path d="..."> in src/features/gameDetails/Switch2Badge.js.
const MARK_PATH =
  "M9.66879 4.54634H7.24725C5.67883 4.54634 4.40649 5.81867 4.40649 7.3871V12.7842C4.40649 14.3527 5.67883 15.625 7.24725 15.625H9.66879C9.71276 15.625 9.75087 15.5898 9.75087 15.5429V4.62842C9.75087 4.58445 9.71569 4.54634 9.66879 4.54634ZM8.85672 14.7309H7.24725C6.72835 14.7309 6.23877 14.5286 5.86938 14.1621C5.50293 13.7957 5.29771 13.3061 5.29771 12.7842V7.3871C5.29771 6.86526 5.5 6.37861 5.86645 6.00923C6.23291 5.64277 6.72249 5.43756 7.24432 5.43756H8.85379V14.7279L8.85672 14.7309ZM7.17396 6.83008C7.74856 6.83008 8.21469 7.29621 8.21469 7.87082C8.21469 8.44542 7.74856 8.91155 7.17396 8.91155C6.59936 8.91155 6.13323 8.44542 6.13323 7.87082C6.13323 7.29621 6.59936 6.83008 7.17396 6.83008ZM12.6444 4.54634H10.9294C10.8883 4.54634 10.8561 4.57859 10.8561 4.61963V15.5429C10.8561 15.5869 10.8913 15.625 10.9382 15.625H12.6415C14.2099 15.625 15.4822 14.3527 15.4822 12.7842V7.3871C15.4822 5.81867 14.2099 4.54634 12.6415 4.54634H12.6444ZM13.049 11.7582C12.4304 11.7582 11.9291 11.2569 11.9291 10.6383C11.9291 10.0197 12.4304 9.5184 13.049 9.5184C13.6675 9.5184 14.1689 10.0197 14.1689 10.6383C14.1689 11.2569 13.6675 11.7582 13.049 11.7582ZM17.3497 15.625V13.7224C17.5461 13.5611 18.2907 12.922 19.0764 12.2448C19.7829 11.635 20.4895 11.0253 21.2106 10.4331C21.753 9.98746 22.7849 9.1666 22.8172 8.36333C22.8553 7.41934 22.1869 6.80663 21.1843 6.80663C20.5891 6.80663 19.8885 7.13791 19.4634 7.4985C19.0383 7.85909 18.4959 8.32522 18.4959 8.32522L16.9275 6.62487C18.2585 5.13267 19.6891 4.3763 21.1813 4.3763C24.3592 4.29715 26.7573 7.8415 24.3387 10.6178C23.4621 11.5852 22.4654 12.4911 21.4422 13.2943H25.5934V15.625H17.3467H17.3497Z";

// The mark's own bounds inside Switch2Icon's 30x20 viewBox, so the PNG has no
// padding and the size the card gives the <img> is the size the mark is drawn.
const VIEW_BOX = { x: 4.38, y: 4.3, width: 21.25, height: 11.4 };

// 4x the size the card draws it (50x27), so satori downscales instead of upscaling.
const SCALE = 4;

async function build() {
  const { Resvg, initWasm } = await import("@resvg/resvg-wasm");
  const width = Math.round(VIEW_BOX.width * SCALE);
  const height = Math.round(VIEW_BOX.height * SCALE);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}">` +
    `<path d="${MARK_PATH}" fill="#ffffff"/></svg>`;

  const wasm = fs.readFileSync(
    path.join(ROOT, "node_modules", "@resvg", "resvg-wasm", "index_bg.wasm")
  );
  await initWasm(wasm);
  const rendered = new Resvg(svg, { fitTo: { mode: "width", value: width } }).render();
  const png = Buffer.from(rendered.asPng());
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, png);
  console.log(
    `switch2Logo: ${rendered.width}x${rendered.height} -> ${path.relative(ROOT, OUT)} (${png.length} bytes)`
  );
}

if (require.main === module) {
  build().catch((error) => {
    console.error(`buildSwitch2Logo: ${error.message}`);
    process.exitCode = 1;
  });
}
