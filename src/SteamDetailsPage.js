import RouteLoadingFallback from "./components/RouteLoadingFallback";
import SteamSaleEnd, { useSaleClock } from "./SteamSaleEnd";
import React from "react";
import { Link as RouterLink, Redirect, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { Card } from "react-bootstrap";
import Paper from "@mui/material/Paper";
import GameBackground from "./features/gameDetails/GameBackground";
import GameHero from "./features/gameDetails/GameHero";
import GameInformation from "./features/gameDetails/GameInformation";
import GameLengthBadge from "./features/gameDetails/GameLengthBadge";
import GameScreenshots, { steamScreenshotSource } from "./features/gameDetails/GameScreenshots";
import AdBanner from "./AdSense";
import { useSteamGame } from "./utils/steamCatalog";
import { hasActiveSteamDeal } from "./utils/dealStatus";
import enebaLogo from "./flags/eneba.png";
import "./Steam.css";
import { formatSteamPrice } from "./utils/steamPrice";
import { useSteamCover } from "./utils/steamCover";
import PriceAlertButton from "./features/priceAlerts/PriceAlertButton";
import { alertTargetForSteam } from "./utils/priceAlerts";
import useMetaViewContent from "./hooks/useMetaViewContent";

const steamWalletUrl = "https://www.eneba.com/store?text=Steam%20Wallet%20PHP&af_id=maysaleba&currency=PHP&region=global";

export default function SteamDetailsPage() {
  const now = useSaleClock();
  const { appid } = useParams();
  const { item, loading, error, retry } = useSteamGame(appid);
  const { image, onImageError } = useSteamCover(item?.image_url);
  // Meta ViewContent — fired before the loading/redirect returns so the hook
  // runs on every render; the hook itself no-ops until the item is loaded.
  // The id waits for the item too, so the event carries the title and price.
  useMetaViewContent({
    contentId: item ? `steam-${appid}` : undefined,
    contentName: item?.title,
    value: item?.final_price_php,
    platform: "Steam",
  });
  if (loading) return <RouteLoadingFallback label="Loading game" />;
  if (error) return <div role="alert">Steam game could not load. <button onClick={retry}>Retry</button></div>;
  if (!item) return <Redirect to="/steam" />;

  const game = {
    ...item,
    platform: "Steam",
    MainStory: Math.round(item.MainStory),
    MainExtra: Math.round(item.MainExtra),
    Completionist: Math.round(item.Completionist),
    Slug: `steam-${appid}`,
    Title: item.title,
    Image: image,
    URL: `https://store.steampowered.com/app/${appid}/?cc=ph`,
    Publisher: item.publisher,
    ReleaseDate: item.release_date || "0000-00-00",
    genre: item.genres?.join(","),
  };
  const price = formatSteamPrice(item.final_price_php);
  const original = formatSteamPrice(item.original_price);
  const onSale = hasActiveSteamDeal(item);
  const alertTarget = alertTargetForSteam(appid);
  // Off-sale pages keep the archived regular price, so the single PH row can
  // still show what the game normally costs.
  const regularPrice = onSale ? "" : original;
  const rowPrice = onSale ? price : regularPrice;
  const description = item.short_description
    || (onSale
      ? `${game.Title} on Steam - May Sale Ba?`
      : `${game.Title} on Steam is not on sale right now. See game details, screenshots, and current Steam deals in the Philippines.`);

  return (
    <main className="game-details-page steam-details">
      <Helmet>
        <title>{game.Title} on Steam - May Sale Ba?</title>
        <link rel="canonical" href={`https://maysaleba.com/steam/games/${appid}`} />
        <meta name="description" content={description} />
        <meta name="robots" content={onSale ? "index,follow" : "noindex,follow"} />
        <meta property="og:title" content={`${game.Title} on Steam - May Sale Ba?`} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={`https://maysaleba.com/steam/games/${appid}`} />
        <meta property="og:type" content="website" />
        {image && <meta property="og:image" content={image} />}
      </Helmet>
      <GameBackground image={game.Image} />
      <GameHero game={game} onImageError={onImageError} />
      <Paper elevation={2} className="content-container">
        <Card.Header className="content-header content-header-title">
          <div className="price-alert-header-row">
            <div className="price-alert-header-text">
              <h1 className="m-0" style={{ font: "inherit" }}>{game.Title.toUpperCase()}</h1>
              {onSale && <SteamSaleEnd value={game.expiration_date} now={now} details />}
            </div>
            <PriceAlertButton
              key={appid}
              {...alertTarget}
              title={item.title}
              image={image}
            />
          </div>
        </Card.Header>
        {!onSale && !regularPrice && (
          <div className="info-tax-box no-deal-info-box">
            {game.Title} isn&apos;t discounted right now. We&apos;ll show its price
            again when it goes on sale.{" "}
            <RouterLink className="infotax" to="/steam">
              See all current Steam deals
            </RouterLink>
          </div>
        )}
        {(onSale || regularPrice) && <div className="price-container" style={{ margin: "auto", paddingTop: 10 }}>
          <table className="table table-align-middle item-price-table">
            <tbody>
              <tr className="item-table-best">
                <td className="version">
                  <span className="gold-medal-logo">
                    <span className="phregion-logo">Philippines</span>
                  </span>
                </td>
                <td className="version" />
                <td className="version">
                  <div className="region-price-action">
                    <div className="btn btn-block btn-secondary position-relative">
                      <div className="price-container-in">
                        <a href={game.URL} target="_blank" rel="noopener noreferrer"
                          aria-label={`View ${game.Title} on Steam for ${rowPrice}`}
                          className="price stretched-link text-reset text-decoration-none p-0 fw-bold">
                          {rowPrice}
                          {onSale && original && <del className="ml-2 badge badge-danger">{original}</del>}
                        </a>
                        <a href={steamWalletUrl} target="_blank" rel="sponsored noopener noreferrer"
                          className="no-style-link position-relative" style={{ zIndex: 2 }}
                          aria-label="Find PHP Steam Wallet cards on Eneba">
                          <img className="seagm-logo" src={enebaLogo} alt="Eneba" style={{ width: 17, height: 17 }} />
                        </a>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>}
        <GameLengthBadge game={game} />
        <AdBanner mobileFormat="rectangle" />
        {item.screenshots?.length > 0 && (
          <GameScreenshots
            key={appid}
            images={item.screenshots}
            title={game.Title}
            prefix="steam"
            resolveSrc={steamScreenshotSource}
          />
        )}
        <GameInformation game={game} />
        <Card.Header className="content-header">DESCRIPTION</Card.Header>
        <Card.Body style={{ fontSize: 14 }}>{item.short_description || "No description available."}</Card.Body>
      </Paper>
    </main>
  );
}
