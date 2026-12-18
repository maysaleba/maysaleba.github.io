import React from "react";
import { Icon } from "@iconify/react";
import verified from "./images/steamDeck/verified.png";
import playable from "./images/steamDeck/playable.png";
import unsupported from "./images/steamDeck/unsupported.png";
import unknown from "./images/steamDeck/unknown.png";
import "./Steam.css";

export const deckIcons = { Verified: verified, Playable: playable, Unsupported: unsupported, Unknown: unknown };

export default function SteamBadges({ status }) {
  const rating = deckIcons[status] ? status : "Unknown";
  const label = `Steam Deck: ${rating}`;
  return (
    <span className="steam-badges">
      <Icon icon="bi:steam" className="steam-platform" width="22" />
      <img className="steam-deck-icon" src={deckIcons[rating]} alt={label} title={label} />
    </span>
  );
}
