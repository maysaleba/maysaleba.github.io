export const NINTENDO_GIFT_CARD_URLS = {
  "United Kingdom": "https://www.eneba.com/nintendo-nintendo-eshop-card-15-gbp-key-united-kingdom?af_id=maysaleba&currency=PHP&region=global",
  Australia: "https://www.eneba.com/nintendo-nintendo-eshop-card-15-aud-key-australia?af_id=maysaleba&currency=PHP&region=global",
  Europe: "https://www.eneba.com/other-nintendo-eshop-card-15-eur-nintendo-key-europe?af_id=maysaleba&currency=PHP&region=global",
  "Hong Kong": "https://www.eneba.com/nintendo-nintendo-eshop-card-100-hkd-key-hong-kong?af_id=maysaleba&currency=PHP&region=global",
  Canada: "https://www.eneba.com/nintendo-nintendo-eshop-card-5-cad-key-canada?af_id=maysaleba&currency=PHP&region=global",
  Mexico: "https://www.eneba.com/nintendo-nintendo-eshop-card-100-mxn-key-mexico?af_id=maysaleba&currency=PHP&region=global",
  Switzerland: "https://www.eneba.com/nintendo-nintendo-eshop-card-20-chf-key-switzerland?af_id=maysaleba&currency=PHP&region=global",
  Poland: "https://www.eneba.com/nintendo-nintendo-eshop-card-70-pln-key-poland?af_id=maysaleba&currency=PHP&region=global",
  Korea: "",
  US: "https://www.eneba.com/nintendo-nintendo-eshop-card-5-usd-key-united-states?af_id=maysaleba&currency=PHP&region=global",
  Japan: "https://www.eneba.com/nintendo-nintendo-eshop-card-500-jpy-key-japan?af_id=maysaleba&currency=PHP&region=global",
  Denmark: "https://www.eneba.com/nintendo-nintendo-eshop-card-150-dkk-key-denmark?af_id=maysaleba&currency=PHP&region=global",
  Sweden: "https://www.eneba.com/nintendo-nintendo-eshop-card-150-sek-key-sweden?af_id=maysaleba&currency=PHP&region=global",
  Brazil: "https://www.eneba.com/nintendo-nintendo-eshop-card-30-brl-key-brazil?af_id=maysaleba&currency=PHP&region=global",
  Norway: "https://www.eneba.com/nintendo-nintendo-eshop-card-150-nok-key-norway?af_id=maysaleba&currency=PHP&region=global",
  Philippines: "https://www.eneba.com/nintendo-nintendo-eshop-card-1160-php-key-philippines",
  Peru: "",
  Argentina: "",
  Colombia: "",
  "South Africa": "",
  "New Zealand": "",
  Singapore: "",
  Malaysia: "",
  Thailand: "",
};

export function getNintendoPurchaseInstructions(country) {
  const countryUrl = NINTENDO_GIFT_CARD_URLS[country] || "";
  const payment = country === "Philippines"
    ? "Use a compatible debit or credit card (Visa/Mastercard) or virtual cards from Maya, GoTyme, and GrabPay."
    : "Use a compatible debit, credit or virtual card (Visa/Mastercard).";
  const accountSteps = `
    <li> Set up an account in the <b>${country}</b> eShop
    <ul>
      <li><a href="https://accounts.nintendo.com/profile/edit" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Change your eshop account country</a> to <b>${country}</b></li>
      <li>You can also <a href="https://accounts.nintendo.com/register" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">create a new Nintendo account</a></li>
      ${country !== "Argentina" ? '<li><a href="https://www.youtube.com/watch?v=iIHNfDa8-1o" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Watch video guide</a></li>' : ""}
    </ul>`;

  if (["Canada", "Switzerland", "Poland", "Mexico", "Australia", "Norway", "Hong Kong", "Philippines"].includes(country)) {
    return `<ol>${accountSteps}<li> Open the eShop on your Nintendo Switch and search for your game</li><li> Proceed to Purchase</li><ul><li>${payment}</li><li>You can also purchase a <b>Nintendo eShop gift card</b> valid in <b>${country}</b> from the link(s) below: </li><ul><li><a href="${countryUrl}" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Eneba</a></li></ul></ul></ol>`;
  }

  if (["Peru", "Colombia", "South Africa", "New Zealand", "Singapore", "Malaysia", "Thailand"].includes(country)) {
    return `<ol>${accountSteps}<li> Open the eShop on your Nintendo Switch and search for your game</li><li> Proceed to Purchase</li><ul><li>${payment}</li></ul></ol>`;
  }

  if (country === "Brazil") {
    return `<ol>${accountSteps}<li> Open the eShop on your Nintendo Switch and search for your game</li><li> Proceed to Purchase</li><ul><li>Purchase a <b>Nintendo eShop gift card</b> valid in <b>${country}</b> from the link(s) below: </li><ul><li><a href="${countryUrl}" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Eneba</a></li></ul><li>Using local debit or credit cards in Brazil is highly discouraged as it requires a CPF, a personal ID for tax purposes, which non-residents or foreign nationals are generally not eligible. <b>Using a gift card is the safer option, as it does not require a CPF.</b></li></ul></ol>`;
  }

  if (country === "Argentina") {
    return `<ol>${accountSteps}<li> Top-up Argentina funds or purchase a single game via <a href="https://maysaleba.com/pasabuy" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Pasabuy</a></li></ol>`;
  }

  if (country === "US") {
    return `<ol>${accountSteps}<li> Open the eShop on your Nintendo Switch and search for your game</li><li> Proceed to Purchase</li><ul><li>${payment}</li><li>You can also purchase a <b>Nintendo eShop gift card</b> valid in <b>${country}</b> from the link(s) below: </li><ul><li><a href="${countryUrl}" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Eneba</a></li><li><a href="https://s.shopee.ph/6V6xDmuabY" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Shopee</a></li><li><a href="bit.ly/3L2qm2e" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Lazada</a></li><li><a href="bit.ly/3pxXLXT" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Codashop</a></li></ul><li>To avoid additional fees when checking out, enter a tax-free U.S zip code. Here are the following states and zip codes that you can use:</li><ul><li>97330 – Corvallis, Oregon</li><li>03222 – New Hampshire, Bristol</li><li>97222 – Milwaukie, Oregon</li><li>97116 – Forest Grove, Oregon</li><li>97080 – Portland, Oregon</li><li>99501 – Rainbow, Alaska</li><li>19810 – Dartmouth Woods, Delaware</li><li>59001 – Absarokee, Montana</li></ul></ul></ol>`;
  }

  if (["Korea", "Japan"].includes(country)) {
    return `<ol>${accountSteps}<li> Open the eShop on your Nintendo Switch and search for your game</li><li> Proceed to Purchase</li><ul><li>Purchase a <b>Nintendo eShop gift card</b> valid in <b>${country}</b> from the link(s) below: </li><ul><li><a href="${countryUrl}" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Eneba</a></li></ul></ul></ol>`;
  }

  return "<p>Details unavailable for this country.</p>";
}
