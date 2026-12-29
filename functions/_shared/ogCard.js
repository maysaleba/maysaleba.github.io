// Renders the 1200x630 Open Graph card with satori (-> SVG) and resvg (SVG ->
// PNG) through workers-og. The layout and colours mirror the site's detail
// page: blurred cover backdrop, dark top scrim, bottom fade into the page
// colour, white content panel, and the site's price table (medal, flag,
// region, price button).
//
// Elements are built as plain objects rather than an HTML string: workers-og's
// HTML parser keeps inter-tag whitespace as text nodes (which trips satori's
// "explicit display: flex" rule) and satori wants width/height attributes on
// <img> rather than only CSS sizes.
import { ImageResponse } from "workers-og";
import { decode as decodePng } from "fast-png";
import jpeg from "jpeg-js";
import { BADGES, DECK, FLAGS, FONTS, MEDALS, SWITCH2_LOGO } from "./ogAssets.js";

// resvg only writes PNG, and a lossless PNG of a photo-backed card is ~600 KB.
// Re-encoding it as JPEG at quality 80 brings that to ~90 KB, matching what
// comparable sites serve, so previews download quickly.
const CARD_JPEG_QUALITY = 80;

// jpeg-js returns its output through Node's Buffer. Functions here run without
// the nodejs_compat flag, so provide the one method the encoder calls.
if (typeof globalThis.Buffer === "undefined") {
  globalThis.Buffer = {
    from: (value) => (value instanceof Uint8Array ? value : Uint8Array.from(value)),
  };
}

const COLORS = {
  pageBg: "#6464bf",
  panel: "#ffffff",
  text: "#171717",
  muted: "#5f5f6f",
  chipBg: "#f4f0fb",
  chipText: "#2b2340",
  badgeBg: "#ffc107",
  badgeText: "#343a40",
  rowBg: "#f0e9f8",
  rowBorder: "#d3d3e8",
  buttonBg: "#5a33ff",
  buttonText: "#ffffff",
  // .info-tax-box / .no-deal-info-box on the site
  infoBg: "#fff4d6",
  infoText: "#5e4b00",
  infoBorder: "#f0d68a",
  infoLink: "#8a5a00",
};

const GRADIENTS = {
  scrim:
    "linear-gradient(180deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.34) 42%, rgba(0,0,0,0) 100%)",
  fade:
    "linear-gradient(0deg, rgba(100,100,191,1) 0%, rgba(100,100,191,0.951) 15.5%, " +
    "rgba(100,100,191,0.825) 29%, rgba(100,100,191,0.648) 41.2%, rgba(100,100,191,0.45) 52.9%, " +
    "rgba(100,100,191,0.259) 64.7%, rgba(100,100,191,0.104) 77.5%, rgba(100,100,191,0) 100%)",
};

// .platform-top-badge-outside-in on the detail page: a #E60012 bar sitting on
// top of the cover card, corners rounded to match it, Switch 2 logo centred.
// The site draws the mark ~24x13.6px inside a 20px bar; the card layout is a
// ~2x zoom of that, so the bar is 40px and the mark 50x27 (the asset is
// cropped to the glyph's own bounds, so these are the drawn dimensions).
const SWITCH2_BAR = {
  height: 40,
  color: "#E60012",
  logoWidth: 50,
  logoHeight: 27,
  coverRadius: 18,
};

// The Switch / PlayStation store covers are square, while Steam's
// library_600x900 art is a 2:3 portrait: drawing it in the square slot meant
// `fit=cover` cropped ~17% off the top and bottom, which is where the logo and
// the bottom of the key art sit. Steam gets its own 2:3 slot instead.
const COVER = {
  square: { width: 430, height: 430 },
  steam: { width: 356, height: 534 },
  radius: 18,
};

// The badge overlay mirrors the detail page: the Switch and PlayStation discs
// sit 6px inside a 236px cover, the Steam logo and Deck status icon 6px inside
// a 180px-wide cover with a 4px gap. The card's cover is larger, so the marks
// scale with it — 55/57/44/40px at an 11-12px inset.
const COVER_BADGE = {
  switch: { width: 55, height: 55 },
  playstation: { width: 57, height: 57 },
  steam: { width: 44, height: 44 },
  deck: { width: 40, height: 40 },
  inset: 11,
  steamInset: 12,
  steamGap: 8,
};

let cachedFonts = null;

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function fonts() {
  if (!cachedFonts) {
    cachedFonts = [
      { name: "Roboto", data: base64ToBytes(FONTS.regular).buffer, weight: 400, style: "normal" },
      { name: "Roboto", data: base64ToBytes(FONTS.medium).buffer, weight: 500, style: "normal" },
      { name: "Roboto", data: base64ToBytes(FONTS.bold).buffer, weight: 700, style: "normal" },
    ];
  }
  return cachedFonts;
}

export function platformLabel(platform) {
  const value = String(platform || "").trim();
  if (/switch 2/i.test(value)) return "Nintendo Switch 2";
  if (/switch/i.test(value)) return "Nintendo Switch";
  if (/playstation/i.test(value)) return "PlayStation";
  if (/steam/i.test(value)) return "Steam";
  return value;
}

// Satori throws "Expected <div> to have explicit display: flex" for any div whose
// children prop is an array (even a single item or an empty one) when display is
// not flex, so childless divs must omit `children` entirely.
const div = (style, children) => ({
  type: "div",
  props: children && children.length ? { style, children } : { style },
});
const text = (value, style) => ({ type: "div", props: { style, children: value } });
const img = (src, style, width, height) => ({
  type: "img",
  props: { src, width, height, style },
});

function priceRow(row, index, total) {
  const radius =
    total === 1
      ? "13px"
      : index === 0
        ? "13px 13px 0 0"
        : index === total - 1
          ? "0 0 13px 13px"
          : "0";
  const medal = MEDALS[row.medal] || MEDALS.gold;
  const flag = FLAGS[row.flag] || "";

  const nameParts = [
    img(medal, { width: 26, height: 26 }, 26, 26),
    ...(flag ? [img(flag, { width: 22, height: 22, marginLeft: 10 }, 22, 22)] : []),
    text(row.name, {
      fontFamily: "Roboto",
      fontSize: 22,
      color: COLORS.text,
      marginLeft: 10,
      whiteSpace: "nowrap",
    }),
  ];

  return div(
    {
      display: "flex",
      alignItems: "center",
      padding: "12px 14px",
      backgroundColor: COLORS.rowBg,
      borderBottom: `1px solid ${COLORS.rowBorder}`,
      borderRadius: radius,
    },
    [
      div({ display: "flex", alignItems: "center", width: 206 }, nameParts),
      div({ display: "flex", flex: 1 }),
      div(
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 282,
          height: 56,
          backgroundColor: COLORS.buttonBg,
          borderRadius: 6,
        },
        [
          text(row.price, {
            fontFamily: "Roboto",
            fontSize: 28,
            fontWeight: 700,
            color: COLORS.buttonText,
          }),
        ]
      ),
    ]
  );
}

// Off-sale pages carry no price fields at all (the site itself shows the
// .no-deal-info-box instead of the price table), so the card repeats that box
// rather than rendering an empty table. The card carries just the sentence -
// the "see all deals" link from the page makes no sense on an image.
function noDealBox({ title }) {
  return div(
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.infoBg,
      border: `1px solid ${COLORS.infoBorder}`,
      borderRadius: 8,
      padding: "20px 22px",
      marginTop: 8,
    },
    [
      text(
        `${title} isn't discounted right now. We'll show its price again when it goes on sale.`,
        {
          display: "flex",
          fontFamily: "Roboto",
          fontSize: 26,
          lineHeight: 1.35,
          color: COLORS.infoText,
          textAlign: "center",
        }
      ),
    ]
  );
}

// Badges drawn over the top-left corner of the cover, matching the detail
// page: Switch / PlayStation get their platform disc, Steam gets the Steam
// disc plus the Deck status icon (SteamBadges.js).
function coverBadgeNodes(label, deckStatus) {
  if (label === "Steam") {
    const status = String(deckStatus || "").trim().toLowerCase();
    const deck = DECK[status] || DECK.unknown;
    const { steam, deck: deckSize, steamInset, steamGap } = COVER_BADGE;
    return [
      img(
        BADGES.steam,
        {
          position: "absolute",
          top: steamInset,
          left: steamInset,
          width: steam.width,
          height: steam.height,
        },
        steam.width,
        steam.height
      ),
      img(
        deck,
        {
          position: "absolute",
          top: steamInset,
          left: steamInset + steam.width + steamGap,
          width: deckSize.width,
          height: deckSize.height,
        },
        deckSize.width,
        deckSize.height
      ),
    ];
  }

  const badge = label.startsWith("Nintendo Switch")
    ? { src: BADGES.switch, size: COVER_BADGE.switch }
    : label === "PlayStation"
      ? { src: BADGES.playstation, size: COVER_BADGE.playstation }
      : null;
  if (!badge) return [];

  return [
    img(
      badge.src,
      {
        position: "absolute",
        top: COVER_BADGE.inset,
        left: COVER_BADGE.inset,
        width: badge.size.width,
        height: badge.size.height,
      },
      badge.size.width,
      badge.size.height
    ),
  ];
}

function cardTree({ platform, slug, title, percent, rows, art, backdrop, deckStatus }) {
  const label = platformLabel(platform);
  const chip = label.toUpperCase();
  // Mirrors the detail page's Switch 2 check (GameHero.js / GameDetailsPage.js):
  // the platform, or the slug the store uses for its Switch 2 listings.
  const isSwitch2 = label === "Nintendo Switch 2" || /-switch-2$/i.test(String(slug || ""));
  const cover = label === "Steam" ? COVER.steam : COVER.square;
  const badges = coverBadgeNodes(label, deckStatus);

  const panelChildren = [
    div({ display: "flex" }, [
      div(
        {
          display: "flex",
          alignItems: "center",
          backgroundColor: COLORS.chipBg,
          color: COLORS.chipText,
          fontFamily: "Roboto",
          fontSize: 19,
          fontWeight: 700,
          padding: "6px 14px",
          borderRadius: 999,
        },
        [chip]
      ),
    ]),
    div({ display: "flex", marginTop: 14 }, [
      div(
        {
          display: "flex",
          fontFamily: "Roboto",
          fontSize: 40,
          fontWeight: 700,
          lineHeight: 1.08,
          color: COLORS.text,
          maxHeight: 88,
          overflow: "hidden",
        },
        [String(title || "").toUpperCase()]
      ),
    ]),
  ];

  if (percent > 0) {
    panelChildren.push(
      div({ display: "flex", marginTop: 12 }, [
        div(
          {
            display: "flex",
            alignItems: "center",
            backgroundColor: COLORS.badgeBg,
            color: COLORS.badgeText,
            fontFamily: "Roboto",
            fontSize: 21,
            fontWeight: 700,
            padding: "6px 14px",
            borderRadius: 4,
            marginBottom: 20,
          },
          [`\u2212${percent}%`]
        ),
      ])
    );
  }

  panelChildren.push(
    rows.length
      ? div(
          { display: "flex", flexDirection: "column", marginTop: 6 },
          rows.map((row, index) => priceRow(row, index, rows.length))
        )
      : noDealBox({ title }),
    div({ display: "flex", marginTop: 16 }, [
      text("maysaleba.com", {
        fontFamily: "Roboto",
        fontSize: 15,
        color: COLORS.muted,
      }),
    ])
  );

  // Detail page: Switch 2 sits in a red bar on top of the cover, and the cover
  // keeps square top corners so the two read as one card. The badge overlay
  // sits inside the cover box in every case, positioned against it.
  const coverNode = isSwitch2
    ? div(
        {
          display: "flex",
          flexDirection: "column",
          width: cover.width,
          height: cover.height + SWITCH2_BAR.height,
        },
        [
          div(
            {
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: cover.width,
              height: SWITCH2_BAR.height,
              backgroundColor: SWITCH2_BAR.color,
              borderTopLeftRadius: SWITCH2_BAR.coverRadius,
              borderTopRightRadius: SWITCH2_BAR.coverRadius,
            },
            [
              img(
                SWITCH2_LOGO,
                { width: SWITCH2_BAR.logoWidth, height: SWITCH2_BAR.logoHeight },
                SWITCH2_BAR.logoWidth,
                SWITCH2_BAR.logoHeight
              ),
            ]
          ),
          div(
            { position: "relative", display: "flex", width: cover.width, height: cover.height },
            [
              img(
                art,
                {
                  width: cover.width,
                  height: cover.height,
                  borderBottomLeftRadius: SWITCH2_BAR.coverRadius,
                  borderBottomRightRadius: SWITCH2_BAR.coverRadius,
                },
                cover.width,
                cover.height
              ),
              ...badges,
            ]
          ),
        ]
      )
    : div(
        { position: "relative", display: "flex", width: cover.width, height: cover.height },
        [
          img(
            art,
            { width: cover.width, height: cover.height, borderRadius: COVER.radius },
            cover.width,
            cover.height
          ),
          ...badges,
        ]
      );

  return div(
    {
      position: "relative",
      display: "flex",
      width: 1200,
      height: 630,
      backgroundColor: COLORS.pageBg,
      fontFamily: "Roboto",
    },
    [
      img(
        backdrop,
        { position: "absolute", top: 0, left: 0, width: 1200, height: 630 },
        1200,
        630
      ),
      div({
        position: "absolute",
        top: 0,
        left: 0,
        width: 1200,
        height: 214,
        backgroundImage: GRADIENTS.scrim,
      }),
      div({
        position: "absolute",
        bottom: 0,
        left: 0,
        width: 1200,
        height: 315,
        backgroundImage: GRADIENTS.fade,
      }),
      div(
        {
          position: "relative",
          display: "flex",
          alignItems: "center",
          width: 1200,
          height: 630,
          padding: 48,
        },
        [
          coverNode,
          div(
            {
              display: "flex",
              flex: 1,
              flexDirection: "column",
              backgroundColor: COLORS.panel,
              borderRadius: 24,
              padding: "26px 30px",
              marginLeft: 44,
              boxShadow: "0 12px 44px rgba(0,0,0,0.30)",
            },
            panelChildren
          ),
        ]
      ),
    ]
  );
}

// jpeg-js walks the source as RGBA (4 bytes per pixel), while resvg emits a
// 4-channel PNG too. Widening a 3-channel PNG keeps the encoder correct if that
// ever changes.
function rgbaPixels(image) {
  if (image.channels === 4) return image.data;
  const out = new Uint8Array(image.width * image.height * 4);
  const step = image.channels;
  for (let src = 0, dst = 0; src < image.data.length; src += step, dst += 4) {
    out[dst] = image.data[src];
    out[dst + 1] = image.data[src + 1];
    out[dst + 2] = image.data[src + 2];
    out[dst + 3] = 255;
  }
  return out;
}

export async function renderCard(options) {
  const response = new ImageResponse(cardTree(options), {
    width: 1200,
    height: 630,
    fonts: fonts(),
  });
  const png = new Uint8Array(await response.arrayBuffer());
  const image = decodePng(png);
  // The card is fully opaque, so the alpha channel is ignored by the encoder.
  const encoded = jpeg.encode(
    { data: rgbaPixels(image), width: image.width, height: image.height },
    CARD_JPEG_QUALITY
  );
  return new Uint8Array(encoded.data);
}
