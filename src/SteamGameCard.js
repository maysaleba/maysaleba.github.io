import React from "react";
import { Link } from "react-router-dom";
import SteamBadges from "./SteamBadges";
import SteamCoverImage from "./SteamCoverImage";
import DealCard from "./DealCard";
import SteamSaleEnd from "./SteamSaleEnd";
import { formatSteamPrice } from "./utils/steamPrice";
import { useSteamCover } from "./utils/steamCover";
import "./Steam.css";

export default function SteamGameCard({ game, now, lazy }) {
  const { image, onImageError } = useSteamCover(game.image_url);
  return (
    <Link className="linkto card-link" to={`/steam/games/${game.appid}`}>
      <DealCard
        lowStatus={game.low_status}
        cover={<SteamCoverImage image={image} onImageError={onImageError} lazy={lazy} />}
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
