import React from "react";
import { Link } from "react-router-dom";
import SteamBadges from "./SteamBadges";
import DealCard from "./DealCard";
import SteamSaleEnd from "./SteamSaleEnd";
import { formatSteamPrice } from "./utils/steamPrice";
import { useSteamCover } from "./utils/steamCover";
import { prefetchSteamDetails } from "./utils/gamePrefetch";
import CardWatchToggle from "./components/CardWatchToggle";
import "./Steam.css";

const STEAM_ASSET_ROOT = "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/";

/**
 * Landscape Steam store art for an app. Newer apps keep their assets under a
 * per-app hashed folder, so the pipeline records `landscape_url` from the
 * StoreBrowse API; the un-hashed root guesses remain as fallback. When none
 * exist the caller falls back to the portrait library cover via `useSteamCover`.
 */
export function steamLandscapeAssets(game) {
  const appid = typeof game === "string" ? game : game?.appid;
  if (!appid) return [];
  const candidates = [
    typeof game === "object" ? game?.landscape_url : null,
    `${STEAM_ASSET_ROOT}${appid}/capsule_616x353.jpg`,
    `${STEAM_ASSET_ROOT}${appid}/header.jpg`,
  ];
  return candidates.filter(Boolean);
}

export default function SteamGameCard({ game, now, lazy, landscape = false, compactTags = false, showWatchToggle = false, listLayout = false }) {
  const preferred = landscape ? steamLandscapeAssets(game) : [];
  const { image, onImageError } = useSteamCover(game.image_url, preferred);
  return (
    <>
      <Link
        className="linkto card-link"
        to={`/steam/games/${game.appid}`}
        onMouseEnter={() => prefetchSteamDetails(game.appid)}
        onFocus={() => prefetchSteamDetails(game.appid)}
      >
        <DealCard
          lowStatus={game.low_status}
          compactTags={compactTags}
          inlineMeta={listLayout}
          image={image} onImageError={onImageError} lazy={lazy}
          // Portrait grid covers fill their 2:3 frame, so the blurred backdrop is redundant.
          backdrop={landscape}
          title={game.title}
          discount={game.discount ? `${game.discount}%` : null}
          badge={<SteamBadges status={game.steam_deck_status} />}
          overlay={<div className="additional-overlay">PC</div>}
          meta={<SteamSaleEnd value={game.expiration_date} now={now} />}
        >
          <del className="price-light">{formatSteamPrice(game.original_price)}</del>{" "}
          <span className="phregion-logo price-bold">{formatSteamPrice(game.final_price_php)}</span>
        </DealCard>
      </Link>
      {showWatchToggle ? (
        <CardWatchToggle
          platform="steam"
          game={game.appid}
          title={game.title}
          image={game.image_url}
        />
      ) : null}
    </>
  );
}
