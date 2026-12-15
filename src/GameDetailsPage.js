import React, { useLayoutEffect } from "react";
import switchCatalog from "./csvjson.json";
import playstationCatalog from "./csvjsontr.json";
import { Card } from "react-bootstrap";
import { Box, Paper, Link } from "@mui/material";
import styled from "styled-components";
import enebalogo from "./flags/eneba.png";
import xmark from "./flags/xmark.png";
import { Redirect } from "react-router-dom";
import GoogleAds from "./AdSense";
import { parseTurkeyPrice } from "./utils/regionalPrices";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import {
  DataBlitzPriceRow,
  GameHero,
  GameInformation,
  GameSeo,
  GameLengthBadge,
  NintendoPriceTable,
  PlaystationPriceTable,
  SaleEndLabel,
  YoutubeEmbed,
  getNintendoPurchaseInstructions,
  getPlaystationPurchaseInstructions,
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

const games = [...switchCatalog, ...playstationCatalog];

const GameDetailsPage = ({ makeswitch, datam, search, setSearch, match }) => {
  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    const scrollToTop = () => window.scrollTo(0, 0);
    scrollToTop();

    const frame = window.requestAnimationFrame(scrollToTop);
    const shortTimer = window.setTimeout(scrollToTop, 50);
    const imageTimer = window.setTimeout(scrollToTop, 300);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(shortTimer);
      window.clearTimeout(imageTimer);
      window.history.scrollRestoration = previousRestoration;
    };
  }, [match.params.games]);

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

  const matchGames = games.filter((game) => {
    return game.Slug === match.params.games;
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
        const originalPhp = original * r.rate;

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

      // console.log(pricesobj);
      // console.log(zarExchange)
      // console.log(plnExchange)
      const entries = Object.entries(pricesobj).sort(([, a], [, b]) => a - b);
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
                You can only buy from Argentina using a valid Argentina payment method.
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

      return (
        <NintendoPriceTable
          entries={entries}
          countryData={countryData}
          countryURLs={countryURLs}
          noGiftCardRegions={noGiftCardRegions}
          getModalText={getModalTextForCountry}
          title={matchGames[0].Title}
          phpCeil={phpCeil}
          originalPrice={<PesoPrice props={matchGames[0].Price} />}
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

  const BackgroundContainer = styled.div`
  --blur-radius: 20px;
  position: absolute;
  width: 100%;
  height: 60vh;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;

  background: var(--hero-bg);

  z-index: -1;

  &:before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 34%;
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.52) 0%,
      rgba(0, 0, 0, 0.34) 42%,
      rgba(0, 0, 0, 0) 100%
    );
    pointer-events: none;
  }

  :root.dark-mode &:before {
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.22) 0%,
      rgba(0, 0, 0, 0.12) 42%,
      rgba(0, 0, 0, 0) 100%
    );
  }

  &:after {
    --color-background--rgb: var(--hero-gradient-rgb);

    content: "";
    position: absolute;
    height: 50%;
    left: 0;
    right: 0;
    bottom: 0;

    background: linear-gradient(
      0deg,
      rgba(var(--color-background--rgb), 1) 0,
      rgba(var(--color-background--rgb), 0.987) 8.1%,
      rgba(var(--color-background--rgb), 0.951) 15.5%,
      rgba(var(--color-background--rgb), 0.896) 22.5%,
      rgba(var(--color-background--rgb), 0.825) 29%,
      rgba(var(--color-background--rgb), 0.741) 35.3%,
      rgba(var(--color-background--rgb), 0.648) 41.2%,
      rgba(var(--color-background--rgb), 0.55) 47.1%,
      rgba(var(--color-background--rgb), 0.45) 52.9%,
      rgba(var(--color-background--rgb), 0.352) 58.8%,
      rgba(var(--color-background--rgb), 0.259) 64.7%,
      rgba(var(--color-background--rgb), 0.175) 71%,
      rgba(var(--color-background--rgb), 0.104) 77.5%,
      rgba(var(--color-background--rgb), 0.049) 84.5%,
      rgba(var(--color-background--rgb), 0.013) 91.9%,
      rgba(var(--color-background--rgb), 0)
    );
  }
`;

  // console.log(matchGames[0].description.split('\n'));

  function HasMatch() {
    if (matchGames[0] !== undefined) {
      const Background = styled.div`
        --blur-radius: 20px;
        background-image: url(${matchGames[0].Image});
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        margin: calc(var(--blur-radius) * -1) calc(var(--blur-radius) * -1);
        background-size: cover;
        background-position: 50%;
        mix-blend-mode: var(--hero-blend);
        filter: blur(var(--blur-radius));
      `;
      return (
        <div>
          <GameSeo game={matchGames[0]} />
          <BackgroundContainer>
            <Background />
          </BackgroundContainer>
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
              <br />

              <SaleEndLabel value={matchGames[0].SaleEnds} />
            </Card.Header>
            <PricesTable psorsw={matchGames[0].platform} />
            <div style={{ fontSize: 14 }}>
              <GameLengthBadge game={matchGames[0]} />

              <Box
                display="flex"
                justifyContent="center"
                alignItems="center"
                style={{ paddingBottom: 16 }}
              >
                <GoogleAds />
              </Box>

              <GameInformation game={matchGames[0]} />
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
    } else {
      return <Redirect to="/" />;
    }
  }

  return <HasMatch />;
};

export default GameDetailsPage;
