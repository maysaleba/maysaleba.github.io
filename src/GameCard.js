import DealCard from "./DealCard";
import React, { useEffect, useState } from "react";
import { Col } from "react-bootstrap";
import "./Cards.css";
import { Link } from "react-router-dom";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import { parseTurkeyPrice } from "./utils/regionalPrices";
import { loadSwitchSaleStatus } from "./utils/switchCatalog";
import { loadPlaystationSaleStatus } from "./utils/playstationCatalog";
import { prefetchConsoleDetails } from "./utils/gamePrefetch";
import ClockIcon from "./components/ClockIcon";
import CardWatchToggle from "./components/CardWatchToggle";
import { alertTargetForConsole } from "./utils/priceAlerts";
import {
  hasRegionalRegularPrices,
  isSwitchPlatform,
  isSwitchFreeGame,
  cheapestSwitchRegion,
} from "./utils/switchPrices";

// import download from "./download.gif";
// console.log("USD\n" + usdExchange + "\nARS\n" + arsExchange + "\nAUD\n" + audExchange + "\nBRL\n" + brlExchange + "\nCAD\n" + cadExchange + "\nCLP\n" + clpExchange + "\nCOP\n" + copExchange
//   + "\nMXN\n" + mxnExchange + "\nPEN\n" + penExchange + "\nPLN\n" + plnExchange + "\nRUB\n" + rubExchange + "\nZAR\n" + zarExchange);

let saleStatusPromise = null;
export const loadSaleStatus = () => {
  if (!saleStatusPromise) {
    saleStatusPromise = Promise.all([
      loadSwitchSaleStatus(),
      loadPlaystationSaleStatus(),
    ]).then((parts) => Object.assign({}, ...parts));
  }
  return saleStatusPromise;
};

const EXCLUDED_NINTENDO_PRICE_KEYS = [
  "Colombia",
  "Malaysia",
  "Peru",
  "NewZealand",
  "Singapore",
  "Southafrica",
  "Thailand",
];
const EXCLUDED_NINTENDO_PRICE_CODES = new Set([
  "CO",
  "MY",
  "PE",
  "NZ",
  "SG",
  "ZA",
  "TH",
]);

export const resolveLowStatus = (statuses, cheapestRegion) => {
  if (statuses && Object.values(statuses).includes("new_low")) {
    return "new_low";
  }
  return statuses?.[cheapestRegion] ?? null;
};

const GameCard = ({
  datam = {},
  Title,
  Image,
  Score,
  SaleEnds,
  Genre,
  Slug,
  SalePrice,
  SalePricePHP,
  CheapestRegion,
  Discount,
  URL,
  Platform,
  PlusPrice,
  Price,
  Currency,
  RegularPrices,
  idPrice,
  idSalePrice,
  inPrice,
  inSalePrice,
  sgPrice,
  sgSalePrice,
  trPrice,
  trSalePrice,
  usPrice,
  usSalePrice,
  hkPrice,
  hkSalePrice,
  CanadaPrice,
  PeruPrice,
  ArgentinaPrice,
  AustraliaPrice,
  ColombiaPrice,
  SouthafricaPrice,
  BrazilPrice,
  NorwayPrice,
  PolandPrice,
  NewZealandPrice,
  KoreaPrice,
  HongKongPrice,
  JapanPrice,
  MexicoPrice,
  SingaporePrice,
  ThailandPrice,
  MalaysiaPrice,
  SwitzerlandPrice,
  PhilippinesPrice,
  ESRBRating,
  IsPS4,
  IsPS5,
  LowStatuses,
  hideBundleBadge = false,
  compactTags = false,
  showWatchToggle = false,
  listLayout = false,
}) => {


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
  

  // Is rate data loaded?
  const ratesReady = !!datam?.PHP;

const phpCeil = (value, placeholder = "₱--") =>
  Number.isFinite(Number(value))
    ? "₱" + Math.ceil(Number(value))
    : placeholder;

const safePhp = (amt, rate, placeholder = "₱--") =>
  phpCeil(Number(amt) * Number(rate), placeholder);

  const switchPriceCard = {
    SalePrice,
    CanadaPrice,
    SwitzerlandPrice,
    PeruPrice,
    AustraliaPrice,
    ColombiaPrice,
    SouthafricaPrice,
    BrazilPrice,
    NorwayPrice,
    PolandPrice,
    NewZealandPrice,
    MexicoPrice,
    HongKongPrice,
    KoreaPrice,
    JapanPrice,
    SingaporePrice,
    MalaysiaPrice,
    ThailandPrice,
    PhilippinesPrice,
    ArgentinaPrice,
    RegularPrices,
  };
  // Free-to-play titles (every region priced at 0) show "Free" instead of a
  // converted price, so no strike-through or percent-off applies.
  const switchFreeGame = isSwitchPlatform(Platform) && isSwitchFreeGame(switchPriceCard);

  // Switch cards with per-region regular prices (`RegularPrices`): the strike-
  // through and percent-off follow the cheapest region and only appear when
  // that region is actually on sale.
  const regionalRegularsEnabled =
    isSwitchPlatform(Platform) && ratesReady && hasRegionalRegularPrices({ RegularPrices });
  const regionalCheapest = regionalRegularsEnabled
    ? cheapestSwitchRegion(switchPriceCard, datam)
    : null;
  const showOriginalStrike = switchFreeGame
    ? false
    : regionalRegularsEnabled
      ? Boolean(regionalCheapest?.onSale)
      : true;
  const displayDiscount = switchFreeGame
    ? ""
    : regionalRegularsEnabled
      ? regionalCheapest?.onSale
        ? `${regionalCheapest.percentOff}%`
        : ""
      : Discount;



  const oneDay = 24 * 60 * 60 * 1000; // hours*minutes*seconds*milliseconds
 

function DaysLeft(props) {
  if (!props.isExpired) return null;

  const now = new Date();
  const todayDateOnly = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const saleDateOnly = String(props.isExpired).slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDateOnly)) return null;

  if (saleDateOnly >= todayDateOnly) {
    // integer day difference using local date parts to avoid UTC offset drift
    const [sy, sm, sd] = saleDateOnly.split("-").map(Number);
    const [ty, tm, td] = todayDateOnly.split("-").map(Number);
    const saleMs = new Date(sy, sm - 1, sd).getTime();
    const todayMs = new Date(ty, tm - 1, td).getTime();
    const diffDays = Math.round((saleMs - todayMs) / oneDay);

    return (
      <span className="sale-countdown-badge">
        <ClockIcon />
        {diffDays}d left
      </span>
    );
  }

  return (
    <span className="sale-countdown-badge">
      <ClockIcon />
      0d left
    </span>
  );
}

function getPsCheapest() {
  if (!datam?.PHP) return null;

  const rows = [
    { code: "ID", className: "idregion-logo", sale: idSalePrice || idPrice, original: idPrice, ccy: "IDR" },
    { code: "IN", className: "inregion-logo", sale: inSalePrice || inPrice, original: inPrice, ccy: "INR" },
    { code: "SG", className: "sgregion-logo", sale: sgSalePrice || sgPrice, original: sgPrice, ccy: "SGD" },
    {
      code: "TR",
      className: "trregion-logo",
      sale: parseTurkeyPrice(trSalePrice || trPrice),
      original: parseTurkeyPrice(trPrice),
      ccy: "TRY",
    },
    { code: "US", className: "usregion-logo", sale: usSalePrice || usPrice, original: usPrice, ccy: "USD" },
    { code: "HK", className: "hkregion-logo", sale: hkSalePrice || hkPrice, original: hkPrice, ccy: "HKD",},
  ];

  return rows
    .map((r) => {
      const rate = Number(datam.PHP) / Number(datam[r.ccy]);
      const salePhp = Number(r.sale) * rate;
      const originalPhp = Number(r.original) * rate;

      return {
        ...r,
        salePhp,
        originalPhp,
      };
    })
    .filter((r) => Number.isFinite(r.salePhp) && r.salePhp > 0)
    .sort((a, b) => a.salePhp - b.salePhp)[0];
}

  function PesoPrice(props) {
    if (props.psorsw === "Nintendo Switch" || props.psorsw === "Nintendo Switch 2") {
      if (switchFreeGame) {
        return <span className="price-bold">Free</span>;
      }
      if (regionalRegularsEnabled && regionalCheapest) {
        return (
          <span className={`${regionalCheapest.className} price-bold`}>
            {phpCeil(regionalCheapest.displayPhp)}
          </span>
        );
      }
      var testBoolean;
      // console.log(props);
      if (Number(ArgentinaPrice) !== 0) {
        if ((ArgentinaPrice * arsExchange) / usdExchange <= 10) {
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
      //     ? ArgentinaPrice * arsExchange * 1.59
      //     : ArgentinaPrice * arsExchange * 1.59) -
      //     ArgentinaPrice * arsExchange
      // );

      // var argentinaTaxAR = Math.round(
      //   (testBoolean
      //     ? ArgentinaPrice * 1.59
      //     : ArgentinaPrice * 1.59) -
      //     ArgentinaPrice
      // );

      var regionalityTax = ArgentinaPrice * arsExchange * 1.21 * ((1500 - (12100 * arsExchange))/ (12100 * arsExchange))

      var argentinaTax = Math.round(
        (testBoolean
          ? ArgentinaPrice * arsExchange * 1.21
          : ArgentinaPrice * arsExchange * 1.21) -
          ArgentinaPrice * arsExchange
      );


      var pricesobj = {
        Canada: CanadaPrice * cadExchange,
        Switzerland: SwitzerlandPrice * chfExchange,
        Peru: PeruPrice * penExchange,
        Argentina: argentinaTax + regionalityTax + ArgentinaPrice * arsExchange,
        //Argentina: ArgentinaPrice * arsExchange * 1.64,
        Australia: AustraliaPrice * audExchange,
        Colombia: ColombiaPrice * copExchange,
        Southafrica: SouthafricaPrice * zarExchange,
        Brazil: BrazilPrice * brlExchange,
        Norway: NorwayPrice * nokExchange,
        Poland: PolandPrice * plnExchange,
        NewZealand: NewZealandPrice * nzdExchange,
        Mexico: MexicoPrice * mxnExchange,
        US: SalePrice * usdExchange,
        HongKong: HongKongPrice * hkdExchange,
        Japan: JapanPrice * jpyExchange,
        Korea: KoreaPrice * krwExchange,
        Singapore: SingaporePrice * sgdExchange,
        Malaysia: MalaysiaPrice * myrExchange,
        Thailand: ThailandPrice * thbExchange,
        Philippines: Number(PhilippinesPrice)

      };

      EXCLUDED_NINTENDO_PRICE_KEYS.forEach((region) => delete pricesobj[region]);

      Object.entries(pricesobj).forEach(([k, v]) => {
        if (v === 0) delete pricesobj[k];
      });

      // console.log(pricesobj)

      //                 const entries = Object.entries(pricesobj).sort(([, a], [, b]) => a - b);

      // var rank1 = entries[0][0] + ": " + entries[0][1]
      // var rank2 = entries[1][0] + ": " + entries[1][1]
      // var rank3 = entries[2][0] + ": " + entries[2][1]

      //  console.log(rank1 + "\n" + rank2 + "\n" + rank3);

      var smallest = "";
      var smallestprice;
      for (var key in pricesobj) {
        if (smallest !== "" && pricesobj[key] < pricesobj[smallest]) {
          smallest = key;
          smallestprice = pricesobj[key];
        } else if (smallest === "") {
          smallest = key;
          smallestprice = pricesobj[key];
        }
      }
      // console.log("smallest---", smallest + "\n" + smallestprice);

function SmallestFlag() {
  const regionClassMap = {
    US: "usregion-logo",
    Argentina: "arregion-logo",
    Australia: "auregion-logo",
    Brazil: "brregion-logo",
    Canada: "caregion-logo",
    Switzerland: "chregion-logo",
    NewZealand: "nzregion-logo",
    Colombia: "coregion-logo",
    Mexico: "mxregion-logo",
    Peru: "peregion-logo",
    Poland: "plregion-logo",
    Norway: "noregion-logo",
    Southafrica: "zaregion-logo",
    HongKong: "hkregion-logo",
    Korea: "krregion-logo",
    Japan: "jpregion-logo",
    Singapore: 'sgregion-logo',
    Malaysia: 'myregion-logo',
    Thailand: 'thregion-logo',
    Philippines: "phregion-logo",
  };

if (!ratesReady || !smallest) {
  return (
    <span className="price-bold d-inline-flex align-items-center">
      <Icon
        icon="mdi:earth"
        width="15"
        style={{ marginRight: "5px" }}
      />
      {safePhp(smallestprice, 1)}
    </span>
  );
}

  const className = regionClassMap[smallest];
  if (!className) return null;

  return (
    <span className={`${className} price-bold`}>
      {safePhp(smallestprice, 1)}
    </span>
  );
}




      return (
        <>
          <SmallestFlag />
        </>
      );
    }
if (props.psorsw === "Playstation") {
  const cheapest = getPsCheapest();

  return (
<span className={`${cheapest?.className || "psregion-logo"} price-bold`}>
      {phpCeil(cheapest?.salePhp)}
    </span>
  );
}


    if (props.psorsw === "ogprice") {
      if (props.platform === "Playstation") {
        const cheapest = getPsCheapest();

        return (
          <span className="price-light">
            {cheapest && Number.isFinite(cheapest.originalPhp)
              ? phpCeil(cheapest.originalPhp)
              : "₱--"}
          </span>
        );
      } else {
        if (regionalRegularsEnabled) {
          // Strike the cheapest region's own regular price, and only when that
          // region is on sale.
          if (!regionalCheapest?.onSale || regionalCheapest.regularPhp == null) return null;
          return (
            <span className="price-light">{phpCeil(regionalCheapest.regularPhp)}</span>
          );
        }
        return (
          <span className="price-light">
            {safePhp(props.saleprice, regularPriceRate(Currency))}
          </span>
        );
      }
    }
  }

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

  function regularPriceRate(currencyCode) {
    const normalized = String(currencyCode || "USD").trim().toUpperCase();
    return currencyRates[normalized] ?? usdExchange;
  }

  function PesoPlusPrice(props) {
    if (props.psorsw === "Nintendo Switch" || props.psorsw === "Nintendo Switch 2") {
      return null;
    }
    if (props.psorsw === "Playstation") {
      if (props.esrbrating === "SGD") {
                    if (PlusPrice === 0) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
      } else if (PlusPrice === 999999) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            TRIAL
          </span>
        );
}
else if (PlusPrice === 202020) {
        return (
          <span className="eabadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
}
      else {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            {safePhp(PlusPrice, sgdExchange)}
          </span>
        );
      }

      } else       if (props.esrbrating === "HKD") {
                    if (PlusPrice === 0) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
      } else if (PlusPrice === 999999) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            TRIAL
          </span>
        );
}
else if (PlusPrice === 202020) {
        return (
          <span className="eabadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
}
      else {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            {safePhp(PlusPrice, hkdExchange)}
          </span>
        );
      }

      } else       if (props.esrbrating === "TRD") {
                    if (PlusPrice === 0) {
                      return null;
        // return (
        //   <span className="psplusbadge" style={{ fontWeight: "bold" }}>
        //     FREE
        //   </span>
        // );
      } else if (PlusPrice === 999999) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            TRIAL
          </span>
        );
}
else if (PlusPrice === 202020) {
        return (
          <span className="eabadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
}
      else {
        return null;
        // return (
        //   <span className="psplusbadge" style={{ fontWeight: "bold" }}>
        //     {"₱" + Math.round(PlusPrice * trdExchange)}
        //   </span>
        // );
      }

      } 

       else {
              if (PlusPrice === 0) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
      } else if (PlusPrice === 999999) {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            TRIAL
          </span>
        );
}
else if (PlusPrice === 202020) {
        return (
          <span className="eabadge" style={{ fontWeight: "bold" }}>
            FREE
          </span>
        );
}
      else {
        return (
          <span className="psplusbadge" style={{ fontWeight: "bold" }}>
            {safePhp(PlusPrice, usdExchange)}
          </span>
        );
      }
      }
    }
  }

  function PlatformBadge(props) {
    const platform = props.hasBadge;
    if (platform === "Nintendo Switch" || platform === "Nintendo Switch 2") {

      if (props.esrbrating === "Individual" || props.esrbrating === "Bundle" || props.esrbrating === "DLC") {
      return (
        <> 
        <span className="d-flex justify-content float-start opencritic-container2 img-responsive nbadges nintendo"></span>
        <div className="d-flex justify-content float-start opencritic-container2 platform-type-badge">
<Box className="deal-type-badge deal-type-dlc">
  DLC
</Box>
      </div>
        </>
      );


      } else if (props.esrbrating === "ROM Bundle" && !props.hideBundleBadge) {
      return (
        <>
        <span className="d-flex justify-content float-start opencritic-container2 img-responsive nbadges nintendo"></span>
        <div className="d-flex justify-content float-start opencritic-container2 platform-type-badge">
<Box className="deal-type-badge deal-type-bundle">
  BUNDLE
</Box>
      </div>
      </>
      );
      }
      else {
        return (
        <span className="d-flex justify-content float-start opencritic-container2 img-responsive nbadges nintendo"></span>
        )
      }
    }
    if (platform === "Playstation") {
        return (
        <span className="img-responsive pbadges playstation1"></span>
        )

    }
  }


  const [saleStatus, setSaleStatus] = useState(null);
  const hasLowStatuses = Boolean(LowStatuses && Object.keys(LowStatuses).length);
  useEffect(() => {
    // Chunk cards embed their LowStatuses, so the shared status file is not needed.
    if (hasLowStatuses) return undefined;
    let alive = true;
    loadSaleStatus().then((d) => alive && setSaleStatus(d));
    return () => {
      alive = false;
    };
  }, [hasLowStatuses]);

  // Country code of the cheapest region (in PHP), used to look up the status
  function cheapestCountry() {
    if (!datam || !datam.PHP) return null;
    const toPHP = (amt, ccy) =>
      +amt * (Number(datam.PHP) / Number(datam[ccy] || 1));
    const candidates =
      Platform === "Playstation"
        ? {
            ID: [idSalePrice || idPrice, "IDR"],
            IN: [inSalePrice || inPrice, "INR"],
            SG: [sgSalePrice || sgPrice, "SGD"],
            TR: [parseTurkeyPrice(trSalePrice || trPrice), "TRY"],
            US: [usSalePrice || usPrice, "USD"],
            HK: [hkSalePrice || hkPrice, "HKD"],
          }
        : {
      US: [SalePrice, "USD"],
      CA: [CanadaPrice, "CAD"],
      CH: [SwitzerlandPrice, "CHF"],
      PE: [PeruPrice, "PEN"],
      AU: [AustraliaPrice, "AUD"],
      CO: [ColombiaPrice, "COP"],
      ZA: [SouthafricaPrice, "ZAR"],
      BR: [BrazilPrice, "BRL"],
      NO: [NorwayPrice, "NOK"],
      PL: [PolandPrice, "PLN"],
      NZ: [NewZealandPrice, "NZD"],
      MX: [MexicoPrice, "MXN"],
      HK: [HongKongPrice, "HKD"],
      KR: [KoreaPrice, "KRW"],
      JP: [JapanPrice, "JPY"],
      SG: [SingaporePrice, "SGD"],
      MY: [MalaysiaPrice, "MYR"],
      TH: [ThailandPrice, "THB"],
      PH: [PhilippinesPrice, "PHP"],
    };
    let best = null;
    let bestPrice = Infinity;
    Object.entries(candidates).forEach(([code, [amt, ccy]]) => {
      if (Platform !== "Playstation" && EXCLUDED_NINTENDO_PRICE_CODES.has(code)) return;
      const php = toPHP(amt, ccy);
      if (Number.isFinite(php) && php > 0 && php < bestPrice) {
        best = code;
        bestPrice = php;
      }
    });
    const ars = +ArgentinaPrice;
    if (Platform !== "Playstation" && Number.isFinite(ars) && ars > 0 && datam.ARS) {
      const phpPerARS = Number(datam.PHP) / Number(datam.ARS);
      const base = ars * phpPerARS;
      const tax = base * 1.21 * ((1500 - 12100 * phpPerARS) / (12100 * phpPerARS));
      const total = base * 1.21 + tax;
      if (total > 0 && total < bestPrice) best = "AR";
    }
    return best;
  }

  const statuses = hasLowStatuses
    ? LowStatuses
    : saleStatus && Slug ? saleStatus[Slug] : null;
  const lowStatus = statuses ? resolveLowStatus(statuses, cheapestCountry()) : null;

function PlatformOverlay({ title, slug, isps4, isps5 }) {
  if (!slug) {
    console.error("Undefined slug found in record:", title);
    return null;
  }

  if (slug.includes("-switch-2")) {
    return <div className="additional-overlay">NSW2</div>;
  }

  if (slug.includes("-switch")) {
    return <div className="additional-overlay">NSW</div>;
  }

  const ps4 = Number(isps4) === 1;
  const ps5 = Number(isps5) === 1;

  if (ps4 && ps5) {
    return (
      <>
        <div className="additional-overlay">PS5</div>
        <div className="additional-overlay-right">PS4</div>
      </>
    );
  }

  if (ps4) {
    return <div className="additional-overlay">PS4</div>;
  }

  if (ps5) {
    return <div className="additional-overlay">PS5</div>;
  }

  return <div className="additional-overlay">NONE</div>;
}




  const rawTitle = String(Title || "");
  const titleForCard = String(Platform || "").toLowerCase().includes("switch")
    ? rawTitle
    : rawTitle.replace(/ *\([^)]*\) */g, "");
  const formattedTitle = titleForCard
    .replaceAll("Ã¢„Â™", "™")
    .replace("â„¢", "™");

  const watchTarget = showWatchToggle
    ? alertTargetForConsole({ platform: Platform, Slug })
    : null;

  return (
    <Col className={showWatchToggle ? "game-card-cell" : undefined}>
<Link
  to={`/games/${Slug}`}
  className="linkto card-link"
  onMouseEnter={() => prefetchConsoleDetails(Slug)}
  onFocus={() => prefetchConsoleDetails(Slug)}
  onTouchStart={() => prefetchConsoleDetails(Slug)}
>
  <DealCard
    lowStatus={lowStatus}
    image={Image}
    title={formattedTitle}
    score={Score}
    coverScore={listLayout}
    inlineMeta={listLayout}
    discount={displayDiscount}
    switch2={Slug.includes("switch-2")}
    compactTags={compactTags}
    badge={<PlatformBadge hasBadge={Platform} esrbrating={ESRBRating} slug={Slug} hideBundleBadge={hideBundleBadge} />}
    overlay={<PlatformOverlay slug={Slug} isps4={IsPS4} isps5={IsPS5} title={Title} />}
    meta={<DaysLeft isExpired={SaleEnds} platform={Platform} />}
  >
            {showOriginalStrike && (
              <>
                <strike>
                  <PesoPrice psorsw="ogprice" saleprice={Price} esrbrating={ESRBRating} platform={Platform}/>
                </strike>{" "}
              </>
            )}
            <PesoPrice
                psorsw={Platform}
                esrbrating={ESRBRating}
                saleprice={SalePrice}
                canadaprice={CanadaPrice}
                peruprice={PeruPrice}
                argentinaprice={ArgentinaPrice}
                australiaprice={AustraliaPrice}
                colombiaprice={ColombiaPrice}
                southafricaprice={SouthafricaPrice}
                brazilprice={BrazilPrice}
                norwayprice={NorwayPrice}
                polandprice={PolandPrice}
                newzealandprice={NewZealandPrice}
                mexicoprice={MexicoPrice}
                hongkongprice={HongKongPrice}
                koreaprice={KoreaPrice}
                japanprice={JapanPrice}
                singaporeprice={SingaporePrice}
                malaysiaprice={MalaysiaPrice}
                thailandprice={ThailandPrice}
                philippinesprice={PhilippinesPrice}
            />{" "}
            <PesoPlusPrice psorsw={Platform} pesoplus={PlusPrice}  esrbrating={ESRBRating}/>
  </DealCard>
      </Link>
      {watchTarget ? (
        <CardWatchToggle
          platform={watchTarget.platform}
          game={Slug}
          title={formattedTitle}
          image={Image}
        />
      ) : null}
    </Col>
  );
};

export default React.memo(GameCard);
