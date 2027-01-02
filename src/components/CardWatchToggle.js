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
  const [pulsing, setPulsing] = useState(false);
  const noticeTimer = useRef(null);
  const pulseTimer = useRef(null);
  const pulseFrame = useRef(0);

  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      if (pulseFrame.current) cancelAnimationFrame(pulseFrame.current);
    },
    []
  );

  // Small pop/ring feedback on click. State drives the class so it survives
  // the re-render that toggles `watching`; clearing it for a frame restarts
  // the animation on rapid clicks.
  const triggerPulse = () => {
    setPulsing(false);
    if (pulseFrame.current) cancelAnimationFrame(pulseFrame.current);
    pulseFrame.current = requestAnimationFrame(() => {
      setPulsing(true);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = setTimeout(() => setPulsing(false), 450);
    });
  };

  const showNotice = (text) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3000);
  };

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    triggerPulse();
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
        className={`card-watch-toggle${watching ? " is-watching" : ""}${pulsing ? " is-pulsing" : ""}`}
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
