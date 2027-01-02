import React, { useEffect, useRef, useState } from "react";
import { WATCH_LIMIT } from "../utils/priceAlerts";
import {
  localWatchKey,
  toggleWatchWithAlerts,
  useLocalWatchlist,
} from "../utils/watchlist";
import WatchBellIcon from "./WatchBellIcon";
import "./CardWatchToggle.css";

// Circular bell overlay for the top-right corner of a list card cover. One tap
// adds the game to this device's watchlist; tapping again removes it (the same
// toggle as the game-page button). Rendered as a sibling of the card's Link so
// the click does not open the game page.
export default function CardWatchToggle({ platform, game, title, image }) {
  const watchlist = useLocalWatchlist();
  const key = localWatchKey(platform, game);
  const watching = watchlist.some((entry) => localWatchKey(entry.platform, entry.game) === key);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(null);

  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    },
    []
  );

  const showNotice = (text) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3000);
  };

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    setBusy(true);
    const result = await toggleWatchWithAlerts({ platform, game, title, image });
    setBusy(false);
    if (!result.ok) {
      showNotice(
        result.error === "watch_limit_reached"
          ? `Watchlist is full (${result.limit || WATCH_LIMIT} games). Remove one first.`
          : "This game can't be added to your watchlist right now."
      );
    }
  };

  const actionLabel = watching
    ? `Remove ${title} from watchlist`
    : `Add ${title} to watchlist`;

  return (
    <>
      <button
        type="button"
        className={`card-watch-toggle${watching ? " is-watching" : ""}`}
        onClick={handleClick}
        disabled={busy}
        aria-pressed={watching}
        aria-label={actionLabel}
        title={actionLabel}
      >
        <WatchBellIcon variant={watching ? "ring" : "plus"} />
      </button>
      {notice && (
        <span className="card-watch-notice" role="status">
          {notice}
        </span>
      )}
    </>
  );
}
