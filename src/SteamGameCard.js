import React from "react";
import { Link } from "react-router-dom";
import SteamBadges from "./SteamBadges";
import DealCard from "./DealCard";
import SteamSaleEnd from "./SteamSaleEnd";
import { formatSteamPrice } from "./utils/steamPrice";
import { useSteamCover } from "./utils/steamCover";
import "./Steam.css";

const STEAM_ASSET_ROOT = "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/";

/**
 * Landscape Steam store art for an app. New/recent apps sometimes lack these,
 * so the caller falls back to the portrait library cover via `useSteamCover`.
 */
export function steamLandscapeAssets(appid) {
  if (!appid) return [];
  return [
    `${STEAM_ASSET_ROOT}${appid}/capsule_616x353.jpg`,
    `${STEAM_ASSET_ROOT}${appid}/header.jpg`,
  ];
}

export default function SteamGameCard({ game, now, lazy, landscape = false }) {
  const preferred = landscape ? steamLandscapeAssets(game.appid) : [];
  const { image, onImageError } = useSteamCover(game.image_url, preferred);
  return (
    <Link className="linkto card-link" to={`/steam/games/${game.appid}`}>
      <DealCard
        lowStatus={game.low_status}
        image={image} onImageError={onImageError} lazy={lazy}
        title={game.title}
        discount={`${game.discount}%`}
        score={game.review_percent}
        scoreLabel={`${game.review_percent}% positive from ${game.review_count.toLocaleString("en-PH")} Steam reviews`}
        badge={<SteamBadges status={game.steam_deck_status} />}
        overlay={<div className="additional-overlay">PC</div>}
      >
        <del className="price-light">{formatSteamPrice(game.original_price)}</del>{" "}
        <span className="phregion-logo price-bold">{formatSteamPrice(game.final_price_php)}</span>
        {" "}<SteamSaleEnd value={game.expiration_date} now={now} />
      </DealCard>
    </Link>
  );
}
