import React from "react";
import RouteLoadingFallback from "./components/RouteLoadingFallback";
import { useSwitchGame } from "./utils/switchCatalog";
import { usePlaystationGame } from "./utils/playstationCatalog";
import { Card } from "react-bootstrap";
import { Box, Paper, Link } from "@mui/material";
import GameBackground from "./features/gameDetails/GameBackground";
import enebalogo from "./flags/eneba.png";
import xmark from "./flags/xmark.png";
import { Link as RouterLink, Redirect } from "react-router-dom";
import GoogleAds from "./AdSense";
import { getLowestPhpPrice, parseTurkeyPrice } from "./utils/regionalPrices";
import { hasActiveDeal, isNoDealPreview } from "./utils/dealStatus";
import {
  hasRegionalRegularPrices,
  isSwitchFreeGame,
  switchFreeRegions,
  switchRegionPrices,
} from "./utils/switchPrices";
import { useDatablitzEntry } from "./features/gameDetails/datablitz";
import useMetaViewContent from "./hooks/useMetaViewContent";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import {
  DataBlitzPriceRow,
  GameHero,
  GameInformation,
  GameSeo,
  GameScreenshots,
  GameLengthBadge,
  NintendoPriceTable,
  PlaystationPriceTable,
  SaleEndLabel,
  YoutubeEmbed,
  getNintendoPurchaseInstructions,
  getPlaystationPurchaseInstructions,
  nintendoScreenshotSource,
  NINTENDO_GIFT_CARD_URLS,
  PLAYSTATION_GIFT_CARD_URLS,
} from "./features/gameDetails";

const style = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: { xs: "100%", sm: "600px", md: "600px" },
  bgcolor: "var(--surface-bg)",
  color: "var(--text-main)",
  border: "none",
  outline: "none",
  p: 4,
  borderRadius: "8px",
};

const modalBackdropStyle = {
  backdropFilter: "blur(8px)", // Apply a blur effect
  backgroundColor: "rgba(0, 0, 0, 0.1)", // Optional: Add a semi-transparent black overlay
};

var today = new Date();
// var lastd = new Date(today.setDate(today.getDate()+1));
var dd = String(today.getDate()).padStart(2, "0");
var mm = String(today.getMonth() + 1).padStart(2, "0"); //January is 0!
var yyyy = today.getFullYear();

today = yyyy + "-" + mm + "-" + dd;

function platformDealsLink(game) {
  if (game?.platform === "Playstation") {
    return { to: "/playstation", label: "PlayStation" };
  }
  if (game?.platform === "Nintendo Switch 2" || /-switch-2$/.test(String(game?.Slug || ""))) {
    return { to: "/switch-2", label: "Nintendo Switch 2" };
  }
  return { to: "/switch", label: "Nintendo Switch" };
}

// Off-sale detail pages with no price data at all: the no-discount note sits in
// a separate info bar (same style as the Argentina/Pasabuy note) and the price
// table only lists the physical DataBlitz row when one exists. When the card
// carries regular prices the ranked price table replaces this note instead.
function NoDealPriceTable({ title, slug, dealsLink }) {
  const { entry } = useDatablitzEntry(slug);
  return (
    <>
      <Box className="info-tax-box no-deal-info-box">
        {title} isn&apos;t discounted right now. We&apos;ll show its price again
        when it goes on sale.{" "}
        <RouterLink className="infotax" to={dealsLink.to}>
          See all current {dealsLink.label} deals
        </RouterLink>
      </Box>
      {entry && (
        <div className="price-container no-deal-container" style={{ margin: "auto", paddingTop: 10 }}>
          <table className="table table-align-middle item-price-table">
            <tbody>
              <DataBlitzPriceRow slug={slug} />
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// Region price fields on a console card. Off-sale rows keep the regular price
// in these fields so the same ranked price table can render them.
const CONSOLE_PRICE_FIELDS = [
  "SalePrice",
  "CanadaPrice",
  "SwitzerlandPrice",
  "PeruPrice",
  "AustraliaPrice",
  "ColombiaPrice",
  "SouthafricaPrice",
  "BrazilPrice",
  "NorwayPrice",
  "PolandPrice",
  "NewZealandPrice",
  "MexicoPrice",
  "HongKongPrice",
  "KoreaPrice",
  "JapanPrice",
  "SingaporePrice",
  "MalaysiaPrice",
  "ThailandPrice",
  "PhilippinesPrice",
  "ArgentinaPrice",
  "idPrice",
  "inPrice",
  "sgPrice",
  "trPrice",
  "usPrice",
  "hkPrice",
];

function hasRegularRegionPrices(game) {
  if (!game) return false;
  if (isSwitchFreeGame(game)) return true;
  return CONSOLE_PRICE_FIELDS.some((field) => {
    const value = game[field];
    return value != null && String(value).trim() !== "" && Number(value) > 0;
  });
}

const GameDetailsPage = ({ makeswitch, datam, search, setSearch, match }) => {
  var usdExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.USD);
  var arsExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.ARS);
  var audExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.AUD);
  var brlExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.BRL);
  var cadExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.CAD);
  var chfExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.CHF);
  var nzdExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.NZD);
  var copExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.COP);
  var mxnExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.MXN);
  var penExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.PEN);
  var plnExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.PLN);
  var nokExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.NOK);
  var zarExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.ZAR);
  var sgdExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.SGD);
  var hkdExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.HKD);
  var trdExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.TRY);
  var jpyExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.JPY);
  var krwExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.KRW);
  var myrExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.MYR);
  var thbExchange = JSON.stringify(datam.PHP) / JSON.stringify(datam.THB);

  // {100*JSON.stringify(datam.usd)}

  const slugParam = match.params.games;
  const isPlaystationSlug = /-(ps4|ps5)(?:-(?:ps4|ps5))?$/.test(String(slugParam || ""));
  const playstationGameState = usePlaystationGame(isPlaystationSlug ? slugParam : null);
  const switchGameState = useSwitchGame(isPlaystationSlug ? null : slugParam);
  const games = [
    ...(switchGameState.item ? [switchGameState.item] : []),
    ...(playstationGameState.item ? [playstationGameState.item] : []),
  ];
  const matchGames = games.filter((game) => {
    return game.Slug === slugParam;
  });
  // Meta ViewContent: the cheapest PHP price the page can show, so the event
  // carries the same value the price table ranks by. Fires once per game.
  const viewGame = matchGames[0];
  const viewLowestPhp = viewGame ? getLowestPhpPrice(viewGame, datam) : undefined;
  useMetaViewContent({
    contentId: viewGame ? slugParam : undefined,
    contentName: viewGame?.Title,
    value: Number.isFinite(viewLowestPhp) ? viewLowestPhp : undefined,
    platform: viewGame?.platform,
  });
  const phpCeil = (value, placeholder = "₱--") =>
    Number.isFinite(Number(value))
      ? "₱" + Math.ceil(Number(value))
      : placeholder;

  function regularPriceRate(currencyCode) {
    const currencyRates = {
      USD: usdExchange,
      ARS: arsExchange,
      AUD: audExchange,
      BRL: brlExchange,
      CAD: cadExchange,
      NZD: nzdExchange,
      COP: copExchange,
      MXN: mxnExchange,
      PEN: penExchange,
      PLN: plnExchange,
      NOK: nokExchange,
      ZAR: zarExchange,
      SGD: sgdExchange,
      HKD: hkdExchange,
      TRY: trdExchange,
      JPY: jpyExchange,
      KRW: krwExchange,
      MYR: myrExchange,
      THB: thbExchange,
      PHP: 1,
    };

    const normalized = String(currencyCode || matchGames[0]?.Currency || "USD")
      .trim()
      .toUpperCase();

    return currencyRates[normalized] ?? usdExchange;
  }

  function PesoPrice(props) {
    if (matchGames[0].platform === "Playstation") {
      return phpCeil(props.props);
    } else {
      return phpCeil(props.props * regularPriceRate(matchGames[0]?.Currency));
    }
  }

  function HasOpenCritic(props) {
    if (props.props === "" || props.props === "-1" || props.props === "0") {
      return null;
    } else {
      return (
        <Link
          underline="none"
          hover="none"
          color="black"
          href={matchGames[0].OpenCriticURL}
          target="_blank"
          rel="noreferrer"
        >
          <span style={{ color: "black" }}>
            {" "}
            <span className="opencritic-logo2">
              <div
                className="opencritic-container3"
                style={{ width: 30, height: 30 }}
              >
                <CircularProgressbar
                  value={matchGames[0].SCORE}
                  text={matchGames[0].SCORE}
                  // background
                  backgroundPadding={0}
                  styles={buildStyles({
                    backgroundColor: "rgba(0%, 0%, 0%, 0.15)",
                    textColor: "black",
                    pathColor:
                      matchGames[0].SCORE <= 49
                        ? "#80b06a"
                        : matchGames[0].SCORE <= 74
                        ? "#ffcc33"
                        : "#fc430a",
                    textSize: "2.6rem",
                    trailColor:
                      matchGames[0].SCORE <= 49
                        ? "#80b06a60"
                        : matchGames[0].SCORE <= 74
                        ? "#ffcc3360"
                        : "#fc430a60",
                  })}
                />
              </div>
            </span>
          </span>
        </Link>
      );
    }
  }

  function YoutubeTrailer() {
    if (matchGames[0].Trailer === "" || matchGames[0].Trailer === undefined) {
      return null;
    } else {
      var youtubeid = matchGames[0].Trailer;
      // console.log(youtubeid);
      return (
        <div style={{ paddingBottom: 10, fontSize: 14 }}>
          {/* <Card.Header className="content-header">
            TRAILER
          </Card.Header>*/}

          <YoutubeEmbed embedId={youtubeid} platform={matchGames[0].platform} />
        </div>
      );
    }
  }

  const psGiftCardUrls = PLAYSTATION_GIFT_CARD_URLS;

  function getPsRows() {
    const game = matchGames[0];

    const rows = [
      {
        code: "ID",
        name: "Indonesia",
        className: "idregion-logo",
        currency: "Rp",
        saleRaw: game.idSalePrice,
        priceRaw: game.idPrice,
        rate: Number(datam.PHP) / Number(datam.IDR),
        urlRegion: "en-id",
      },
      {
        code: "IN",
        name: "India",
        className: "inregion-logo",
        currency: "₹",
        saleRaw: game.inSalePrice,
        priceRaw: game.inPrice,
        rate: Number(datam.PHP) / Number(datam.INR),
        urlRegion: "en-in",
      },
      {
        code: "SG",
        name: "Singapore",
        className: "sgregion-logo",
        currency: "SG$",
        saleRaw: game.sgSalePrice,
        priceRaw: game.sgPrice,
        rate: Number(datam.PHP) / Number(datam.SGD),
        urlRegion: "en-sg",
      },
      {
        code: "TR",
        name: "Turkey",
        className: "trregion-logo",
        currency: "₺",
        saleRaw: parseTurkeyPrice(game.trSalePrice),
        priceRaw: parseTurkeyPrice(game.trPrice),
        rate: Number(datam.PHP) / Number(datam.TRY),
        urlRegion: "en-tr",
      },
      {
        code: "US",
        name: "United States",
        className: "usregion-logo",
        currency: "$",
        saleRaw: game.usSalePrice,
        priceRaw: game.usPrice,
        rate: Number(datam.PHP) / Number(datam.USD),
        urlRegion: "en-us",
      },
      {
        code: "HK",
        name: "Hong Kong",
        className: "hkregion-logo",
        currency: "HK$",
        saleRaw: game.hkSalePrice,
        priceRaw: game.hkPrice,
        rate: Number(datam.PHP) / Number(datam.HKD),
        urlRegion: "en-hk",
      },
    ];

    return rows
      .map((r) => {
        const sale = Number(r.saleRaw || r.priceRaw);
        const original = Number(r.priceRaw);
        const salePhp = sale * r.rate;
        // Only a real discount gets a strike-through: an off-sale card keeps the
        // regular price in idPrice/usPrice with an empty *SalePrice, and a
        // region that is not discounted has sale == price.
        const hasDiscount =
          Number(r.saleRaw) > 0 && Number.isFinite(Number(r.priceRaw)) && Number(r.saleRaw) < Number(r.priceRaw);
        const originalPhp = hasDiscount ? original * r.rate : 0;

        return {
          ...r,
          sale,
          original,
          salePhp,
          originalPhp,
          url: game.url?.replace(/\/en-[a-z]{2}\//, `/${r.urlRegion}/`) || game.URL,
          giftCardUrl: psGiftCardUrls[r.code] || "",
        };
      })
      .filter((r) => Number.isFinite(r.salePhp) && r.salePhp > 0)
      .sort((a, b) => a.salePhp - b.salePhp);
  }

  function PsPrices() {
    const psRows = getPsRows();

    return (
      <PlaystationPriceTable
        rows={psRows}
        title={matchGames[0].Title}
        getModalText={getPlaystationPurchaseInstructions}
        phpCeil={phpCeil}
        enebaLogo={enebalogo}
        modalStyle={style}
        modalBackdropStyle={modalBackdropStyle}
        physicalRow={<DataBlitzPriceRow slug={matchGames[0]?.Slug} />}
      />
    );
  }

  function PricesTable(props) {
    if (props.psorsw === "Nintendo Switch" ||
  props.psorsw === "Nintendo Switch 2") {
      var testBoolean;
      // console.log(props);
      if (Number(matchGames[0].ArgentinaPrice) !== 0) {
        if ((matchGames[0].ArgentinaPrice * arsExchange) / usdExchange <= 10) {
          // console.log((matchGames[0].ArgentinaPrice * arsExchange) / usdExchange)
          //console.log("less than 10")
          testBoolean = true;
        } else {
          //console.log((matchGames[0].ArgentinaPrice * arsExchange) / usdExchange)
          //more than 10
          testBoolean = false;
        }
      }
      // var argentinaTax = Math.round(
      //   (testBoolean
      //     ? matchGames[0].ArgentinaPrice * arsExchange * 1.59
      //     : matchGames[0].ArgentinaPrice * arsExchange * 1.59) -
      //     matchGames[0].ArgentinaPrice * arsExchange
      // );

      // var argentinaTaxAR = Math.round(
      //   (testBoolean
      //     ? matchGames[0].ArgentinaPrice * 1.59
      //     : matchGames[0].ArgentinaPrice * 1.59) -
      //     matchGames[0].ArgentinaPrice
      // );

      var regionalityTax =
        matchGames[0].ArgentinaPrice *
        arsExchange *
        1.21 *
        ((1500 - 12100 * arsExchange) / (12100 * arsExchange));
      // console.log("regionality" + regionalityTax)

      var argentinaTax = Math.round(
        (testBoolean
          ? matchGames[0].ArgentinaPrice * arsExchange * 1.21
          : matchGames[0].ArgentinaPrice * arsExchange * 1.21) -
          matchGames[0].ArgentinaPrice * arsExchange
      );

      //       var argentinaTaxAR = Math.round(
      //   (testBoolean
      //     ? matchGames[0].ArgentinaPrice * 1.74
      //     : matchGames[0].ArgentinaPrice * 1.53) -
      //     matchGames[0].ArgentinaPrice
      // );

      //1.63 if equal to or less than 10 USD
      //1.59 if greater than 10 USD

      var pricesobj = {
        Canada: matchGames[0].CanadaPrice * cadExchange,
        Switzerland: matchGames[0].SwitzerlandPrice * chfExchange,
        Peru: matchGames[0].PeruPrice * penExchange,
        Argentina:
          argentinaTax +
          regionalityTax +
          matchGames[0].ArgentinaPrice * arsExchange,
        // Argentina: matchGames[0].ArgentinaPrice * arsExchange,
        Australia: matchGames[0].AustraliaPrice * audExchange,
        Colombia: matchGames[0].ColombiaPrice * copExchange,
        "South Africa": matchGames[0].SouthafricaPrice * zarExchange,
        Brazil: matchGames[0].BrazilPrice * brlExchange,
        Norway: matchGames[0].NorwayPrice * nokExchange,
        Poland: matchGames[0].PolandPrice * plnExchange,
        "New Zealand": matchGames[0].NewZealandPrice * nzdExchange,
        Mexico: matchGames[0].MexicoPrice * mxnExchange,
        US: matchGames[0].SalePrice * usdExchange,
        "Hong Kong": matchGames[0].HongKongPrice * hkdExchange,
        Korea: matchGames[0].KoreaPrice * krwExchange,
        Japan: matchGames[0].JapanPrice * jpyExchange,
        Singapore: matchGames[0].SingaporePrice * sgdExchange,
        Malaysia: matchGames[0].MalaysiaPrice * myrExchange,
        Thailand: matchGames[0].ThailandPrice * thbExchange,
        Philippines: Number(matchGames[0].PhilippinesPrice)
      };

      for (const [k, v] of Object.entries(pricesobj)) {
        if (!Number.isFinite(v) || v <= 0) {
          delete pricesobj[k]; // drops 0, NaN, undefined, "" (=> NaN), negatives
        }
      }

      // Free games (every region price is 0) list each region as "Free"
      // instead of ranking PHP prices; the card has no PHP amount to sort by.
      const freeRegions = isSwitchFreeGame(matchGames[0]) ? switchFreeRegions(matchGames[0]) : [];
      const entries = freeRegions.length
        ? freeRegions.map((region) => [region.label, 0])
        : Object.entries(pricesobj).sort(([, a], [, b]) => a - b);
      var artag = 0;

      function InfoTax() {
        entries.slice(0, 3).forEach((element) => {
          if (element[0] === "Argentina") {
            artag = 1;
          }
        });

        if (artag === 1)
          //     {
          return (
            <>
              {" "}
<Box className="info-tax-box">
                Argentina Price is based on 10k ARS top-up. You can only buy from Argentina via {" "}
                <RouterLink className="infotax" to="/pasabuy">
                  Pasabuy
                </RouterLink>
{/* <Box className="info-tax-box">
                You can only buy from Argentina via {" "}
                <RouterLink className="infotax" to="/pasabuy">
                  Pasabuy
                </RouterLink> */}
                {/*
 Note: Argentina eShop only accepts payment from Argentina issued cards. Use {" "}
                <a
                  className="infotax"
                  href="https://my.nintendo.com/about_gold_point?lang=en-AR"
                >
                  Gold Points
                </a> to buy{" "}*/}
              </Box>
            </>
          );
        else {
          return null;
        }

        // }
      }

      const countryData = {
        US: {
          name: "United States",
          price: Math.round(matchGames[0].SalePrice).toString(),
          currency: "$",
          className: "usregion-logo",
          
        },
        Canada: {
          name: "Canada",
          price: Math.round(matchGames[0].CanadaPrice).toString(),
          currency: "C$",
          className: "caregion-logo",
         
        },
        Switzerland: {
          name: "Switzerland",
          price: Math.round(matchGames[0].SwitzerlandPrice).toString(),
          currency: "CHF",
          className: "chregion-logo",
        },
        Peru: {
          name: "Peru",
          price: Math.round(matchGames[0].PeruPrice).toString(),
          currency: "S/",
          className: "peregion-logo",
          
        },
        Argentina: {
          name: "Argentina",
          price: Math.round(matchGames[0].ArgentinaPrice)
            .toString()
            .replace(".", ","),
          currency: "AR$",
          className: "arregion-logo",
          
        },
        Colombia: {
          name: "Colombia",
          price: Math.round(matchGames[0].ColombiaPrice).toString(),
          currency: "Col$",
          className: "coregion-logo",
         
        },
        "South Africa": {
          name: "South Africa",
          price: Math.round(matchGames[0].SouthafricaPrice).toString(),
          currency: "R",
          className: "zaregion-logo",
          
        },
        Brazil: {
          name: "Brazil",
          price: Math.round(matchGames[0].BrazilPrice)
            .toString()
            .replace(".", ","),
          currency: "R$",
          className: "brregion-logo",
         
        },
        Norway: {
          name: "Norway",
          price: Math.round(matchGames[0].NorwayPrice)
            .toString()
            .replace(".", ","),
          currency: "kr",
          className: "noregion-logo",
         
        },
        Poland: {
          name: "Poland",
          price: Math.round(matchGames[0].PolandPrice).toString(),
          currency: "zł",
          className: "plregion-logo",
         
        },
        "New Zealand": {
          name: "New Zealand",
          price: Math.round(matchGames[0].NewZealandPrice).toString(),
          currency: "NZ$",
          className: "nzregion-logo",
          
        },
        Mexico: {
          name: "Mexico",
          price: Math.round(matchGames[0].MexicoPrice).toString(),
          currency: "MX$",
          className: "mxregion-logo",
         
        },
        Australia: {
          name: "Australia",
          price: Math.round(matchGames[0].AustraliaPrice).toString(),
          currency: "A$",
          className: "auregion-logo",
         
        },
        "Hong Kong": {
          name: "Hong Kong",
          price: Math.round(matchGames[0].HongKongPrice).toString(),
          currency: "HK$",
          className: "hkregion-logo",
         
        },
        "Korea": {
          name: "Korea",
          price: Math.round(matchGames[0].KoreaPrice).toString(),
          currency: "₩",
          className: "krregion-logo",
          
        },
        "Japan": {
          name: "Japan",
          price: Math.round(matchGames[0].JapanPrice).toString(),
          currency: "¥",
          className: "jpregion-logo",
         
        },
        "Singapore": {
          name: "Singapore",
          price: Math.round(matchGames[0].SingaporePrice).toString(),
          currency: "$",
          className: "sgregion-logo",
          
        },
        "Malaysia": {
          name: "Malaysia",
          price: Math.round(matchGames[0].MalaysiaPrice).toString(),
          currency: "RM",
          className: "myregion-logo",
          
        },
        "Thailand": {
          name: "Thailand",
          price: Math.round(matchGames[0].ThailandPrice).toString(),
          currency: "฿",
          className: "thregion-logo",
          
        },
        Philippines: {
          name: "Philippines",
          price: Math.round(Number(matchGames[0].PhilippinesPrice)).toString(),
          currency: "₱",
          className: "phregion-logo",
        },
      };

      const countryURLs = NINTENDO_GIFT_CARD_URLS;
      const noGiftCardRegions = new Set([
        "Colombia",
        "Malaysia",
        "Peru",
        "New Zealand",
        "Singapore",
        "South Africa",
        "Thailand",
      ]);

      const getModalTextForCountry = getNintendoPurchaseInstructions;

      // Per-region original price strike-through: use each on-sale region's own
      // regular price when exported; regions not on sale get no strike-through.
      const game = matchGames[0];
      const regionalOriginals =
        hasRegionalRegularPrices(game) && datam?.PHP
          ? Object.fromEntries(
              switchRegionPrices(game, datam).map((entry) => [
                entry.label,
                entry.onSale && entry.regularPhp != null ? phpCeil(entry.regularPhp) : null,
              ])
            )
          : undefined;

      return (
        <NintendoPriceTable
          entries={entries}
          countryData={countryData}
          countryURLs={countryURLs}
          noGiftCardRegions={noGiftCardRegions}
          getModalText={getModalTextForCountry}
          title={matchGames[0].Title}
          phpCeil={phpCeil}
          free={freeRegions.length > 0}
          originalPrice={props.regular ? null : <PesoPrice props={matchGames[0].Price} />}
          originalPrices={props.regular ? undefined : regionalOriginals}
          enebaLogo={enebalogo}
          unavailableLogo={xmark}
          modalStyle={style}
          modalBackdropStyle={modalBackdropStyle}
          infoTax={<InfoTax />}
          physicalRow={<DataBlitzPriceRow slug={matchGames[0]?.Slug} />}
        />
      );
    } else {
      return <PsPrices />;
    }
  }

  function HasMatch() {
    if (matchGames[0] !== undefined) {
      const activeDeal = hasActiveDeal(matchGames[0]) && !isNoDealPreview(window.location.search);
      const dealsLink = platformDealsLink(matchGames[0]);
      // Off-sale pages still rank the regular prices when the card carries them.
      const showRegularPrices = !activeDeal && hasRegularRegionPrices(matchGames[0]);
      return (
        <div>
          <GameSeo game={matchGames[0]} />
          <GameBackground image={matchGames[0].Image} />
          {/*    <NaviBar />*/}

          <GameHero game={matchGames[0]} />

          <Paper elevation={2} className="content-container">
            {/*<Card className="content-container-gameinfo">*/}

<Card.Header className="content-header content-header-title">
              {matchGames[0].Title.toUpperCase()
                .replace(/ *\([^)]*\) */g, "")
                .replace("Ã¢„Â¢", "™")
                .replace("Â„¢", "™")}
              <HasOpenCritic props={matchGames[0].SCORE} />
              {activeDeal && (
                <>
                  <br />
                  <SaleEndLabel value={matchGames[0].SaleEnds} />
                </>
              )}
            </Card.Header>
            {activeDeal ? (
              <PricesTable psorsw={matchGames[0].platform} />
            ) : showRegularPrices ? (
              <PricesTable psorsw={matchGames[0].platform} regular />
            ) : (
              <NoDealPriceTable
                title={matchGames[0].Title}
                slug={matchGames[0].Slug}
                dealsLink={dealsLink}
              />
            )}
            <div style={{ fontSize: 14 }}>
              <GameLengthBadge game={matchGames[0]} />

              <Box
                display="flex"
                justifyContent="center"
                alignItems="center"
                style={{ paddingBottom: 16 }}
              >
                <GoogleAds mobileFormat="rectangle" />
              </Box>

              {matchGames[0].screenshots?.length > 0 && (
                <GameScreenshots
                  images={matchGames[0].screenshots}
                  title={matchGames[0].Title}
                  prefix="game"
                  resolveSrc={nintendoScreenshotSource}
                />
              )}

              <GameInformation
                game={
                  activeDeal
                    ? matchGames[0]
                    : { ...matchGames[0], SaleStarted: "", SaleEnds: "" }
                }
              />
            </div>

            <YoutubeTrailer />

            <div style={{ fontSize: 14 }}>
<Card.Header className="content-header">
                DESCRIPTION
              </Card.Header>
              <Card.Body>
                {(matchGames[0].description || "No description available.")}
              </Card.Body>
            </div>
          </Paper>
        </div>
      );
    } else if (switchGameState.loading || playstationGameState.loading) {
      return <RouteLoadingFallback />;
    } else if (switchGameState.error || playstationGameState.error) {
      const retry = switchGameState.error ? switchGameState.retry : playstationGameState.retry;
      return (
        <div role="alert">
          Game details could not load.{" "}
          <button onClick={retry}>Retry</button>
        </div>
      );
    } else {
      return <Redirect to="/" />;
    }
  }

  return (
    <div className={`game-details-page`}>
      <HasMatch />
    </div>
  );
};

export default GameDetailsPage;
