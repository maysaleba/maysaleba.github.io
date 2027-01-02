import React, { useEffect, useState } from "react";
import { Box, Modal } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { fetchAlertCount, formatAlertCount, PRICE_ALERTS_ENABLED, WATCH_LIMIT } from "../../utils/priceAlerts";
import {
  initLocalWatchlist,
  localWatchKey,
  toggleWatchWithAlerts,
  useLocalWatchlist,
} from "../../utils/watchlist";
import WatchBellIcon from "../../components/WatchBellIcon";
import "./PriceAlertButton.css";

// Filter-style trigger button under the game cover. One tap adds the game to
// this device's watchlist (no account or email); tapping again removes it.
// Price-drop alerts are optional and turned on from /watchlist.
export default function PriceAlertButton({ platform, game, label, title, image }) {
  const watchlist = useLocalWatchlist();
  const key = localWatchKey(platform, game);
  const watching = watchlist.some((entry) => localWatchKey(entry.platform, entry.game) === key);
  const [alertCount, setAlertCount] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (PRICE_ALERTS_ENABLED) initLocalWatchlist().catch(() => {});
  }, []);

  useEffect(() => {
    if (!PRICE_ALERTS_ENABLED) return undefined;
    let cancelled = false;
    fetchAlertCount({ platform, game }).then((count) => {
      if (!cancelled && count !== null) setAlertCount(count);
    });
    return () => {
      cancelled = true;
    };
  }, [platform, game]);

  const handleToggle = async () => {
    if (busy) return;
    setBusy(true);
    const result = await toggleWatchWithAlerts({ platform, game, title, image });
    setBusy(false);
    if (!result.ok) {
      setMessage(
        result.error === "watch_limit_reached"
          ? `You can watch up to ${WATCH_LIMIT} games. Remove one from your watchlist first.`
          : "This game can't be added to your watchlist right now."
      );
    }
  };

  const buttonLabel = watching ? "In Watchlist" : "Add to Watchlist";
  const actionLabel = watching
    ? `Remove ${title} from watchlist`
    : `Add ${title} to watchlist`;

  return (
    <>
      <div className="price-alert-trigger">
        <button
          type="button"
          className={`btn filter-toggle price-alert-toggle${watching ? " is-active" : ""}`}
          onClick={handleToggle}
          disabled={busy}
          aria-pressed={watching}
          aria-label={`${actionLabel}: ${label}`}
          title={actionLabel}
        >
          <span className="filter-toggle-content">
            <span className="filter-toggle-icon">
              <WatchBellIcon
                className={`price-alert-bell price-alert-bell-${watching ? "ring" : "plus"}`}
                variant={watching ? "ring" : "plus"}
              />
            </span>
            <span className="filter-toggle-text">{buttonLabel}</span>
            {alertCount > 0 && (
              <span className="price-alert-count" aria-label={`${alertCount} watching`}>
                {formatAlertCount(alertCount)}
              </span>
            )}
          </span>
        </button>
      </div>
      <Modal
        open={Boolean(message)}
        onClose={() => setMessage("")}
        aria-labelledby="price-alert-modal-title"
        BackdropProps={{ style: { backgroundColor: "rgba(15, 15, 25, 0.42)" } }}
      >
        <Box className="price-alert-modal" role="alertdialog" aria-modal="true">
          <h3 id="price-alert-modal-title" className="price-alert-modal-heading">
            Watchlist full
          </h3>
          <p className="price-alert-modal-desc">{message}</p>
          <div className="price-alert-fineprint">
            <RouterLink
              className="price-alert-manage-link"
              to="/watchlist"
              onClick={() => setMessage("")}
            >
              Manage my watchlist
            </RouterLink>
          </div>
          <button type="button" className="price-alert-submit" onClick={() => setMessage("")}>
            OK
          </button>
        </Box>
      </Modal>
    </>
  );
}
