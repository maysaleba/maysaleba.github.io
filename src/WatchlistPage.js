import React, { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { Box, Modal } from "@mui/material";
import GameCard from "./GameCard";
import SteamGameCard from "./SteamGameCard";
import DealCard from "./DealCard";
import { useSaleClock } from "./SteamSaleEnd";
import CircleXIcon from "./components/CircleXIcon";
import useExchangeRates from "./hooks/useExchangeRates";
import { trackEvent } from "./utils/metaPixel";
import {
  clearAllPendingAlerts,
  clearSubscriberEmail,
  clearWatchToken,
  clearWatchlistCache,
  fetchWatchlist,
  isValidEmail,
  maskEmail,
  PRICE_ALERTS_ENABLED,
  PRICE_ALERTS_UNAVAILABLE_MESSAGE,
  readAnyPendingAlert,
  readPendingEmail,
  readSubscriberEmail,
  readWatchToken,
  requestWatchlistLink,
  savePendingAlert,
  saveSubscriberEmail,
  saveWatchToken,
  stopAllAlerts,
  WATCH_LIMIT,
  watchGamePath,
  watchPlatformLabel,
} from "./utils/priceAlerts";
import {
  addToLocalWatchlist,
  clearLocalWatchlist,
  registerWatchlistAlerts,
  removeFromLocalWatchlist,
  importServerWatchlist,
  initLocalWatchlist,
  unenrollWatchFromAlerts,
  useLocalWatchlist,
} from "./utils/watchlist";
import {
  hasOnSaleSteamCard,
  loadSteamLowStatuses,
  loadWatchCards,
  steamGameForCard,
  watchKey,
} from "./utils/watchlistCards";
// Home card rows (.home-games-list) are styled by HomeSystems.css, which is
// only loaded by the lazy home page — import it here so watchlist rows reuse
// the exact same card styling.
import "./HomeSystems.css";
import "./WatchlistPage.css";

// Shown only while a watch's detail bucket is loading (or when the game is no
// longer in the catalog): the same row shape with the stored snapshot. While
// the card is still loading a missing or broken stored cover keeps the spinner
// instead of flashing the "no image" placeholder.
function WatchFallbackCard({ watch, loading }) {
  const title = watch.title || watch.game;
  const [imageFailed, setImageFailed] = useState(false);
  const image = !imageFailed && watch.image ? watch.image : null;
  return (
    <RouterLink
      to={watchGamePath(watch.platform, watch.game)}
      className="linkto card-link"
      aria-label={`View ${title} on ${watchPlatformLabel(watch.platform, watch.game)}`}
    >
      <DealCard
        image={image}
        onImageError={() => setImageFailed(true)}
        placeholder={!loading}
        title={title}
      />
    </RouterLink>
  );
}

function WatchRow({ watch, card, loading, datam, now, steamLowStatus, busy, onRemove }) {
  const title = watch.title || watch.game;
  const platformLabel = watchPlatformLabel(watch.platform, watch.game);
  const isSteam = watch.platform === "steam";

  return (
    <li className={`watchlist-row${isSteam ? " home-steam-list" : ""}`}>
      {card && isSteam ? (
        <SteamGameCard
          game={steamGameForCard(card, steamLowStatus)}
          now={now}
          lazy={false}
          landscape
          compactTags
        />
      ) : card ? (
        <GameCard
          {...card}
          datam={datam}
          Score={card.SCORE}
          Discount={card.PercentOff}
          Genre={card.genre}
          Platform={card.platform}
          hideBundleBadge
          compactTags
        />
      ) : (
        <WatchFallbackCard watch={watch} loading={loading} />
      )}
      <button
        type="button"
        className="watchlist-remove"
        onClick={() => onRemove(watch)}
        disabled={busy}
        title={busy ? `Removing ${title}…` : `Remove ${title} from watchlist`}
        aria-label={
          busy
            ? `Removing ${title}`
            : `Remove ${title} for ${platformLabel} from watchlist`
        }
      >
        <CircleXIcon />
      </button>
    </li>
  );
}

// Sign-in link form for a device that is already subscribed elsewhere: emails
// a one-time link that lands on /watchlist?t=… and pulls that watchlist in.
function WatchlistLinkForm({
  label = "Already getting alerts? Get a sign-in link:",
  buttonLabel = "Email me a link",
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const value = email.trim().toLowerCase();
    if (!isValidEmail(value)) {
      setError("That doesn't look like an email address.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await requestWatchlistLink(value);
    setBusy(false);
    if (result.ok) {
      setSent(true);
      setEmail("");
    } else {
      setError(
        result.error === "network"
          ? "We couldn't reach the server. Please try again."
          : "We couldn't send the link right now. Please try again in a moment."
      );
    }
  };

  if (sent) {
    return (
      <div className="watchlist-note" role="status">
        If that email has a confirmed watchlist, we just sent it a sign-in link. The link expires
        in 15 minutes — open the email on this device to continue.
      </div>
    );
  }

  return (
    <form className="watchlist-login-form" onSubmit={handleSubmit} noValidate>
      <div className="watchlist-login-label">{label}</div>
      <div className="watchlist-login-row">
        <input
          type="email"
          className="watchlist-login-input"
          placeholder="you@email.com"
          aria-label="Email address"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError("");
          }}
          disabled={busy}
        />
        <button type="submit" className="watchlist-login-submit" disabled={busy}>
          {busy ? "Sending…" : buttonLabel}
        </button>
      </div>
      {error && (
        <div className="watchlist-login-error" role="alert">
          {error}
        </div>
      )}
    </form>
  );
}

function alertErrorMessage(code) {
  switch (code) {
    case "invalid_email":
      return "That doesn't look like an email address.";
    case "watch_limit_reached":
      return `You can watch up to ${WATCH_LIMIT} games. Remove one from your watchlist first.`;
    case "email_failed":
      return "We couldn't send the confirmation email. Please try again in a moment.";
    case "network":
      return "We couldn't reach the server. Check your connection and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

// Dev-only: sample games seeded into the local list when simulating an alert
// state on an empty watchlist (the mock API is in src/setupProxy.js).
const DEV_SIM_TOKEN = "dev-token-1234567890abcdef";
const DEV_SIM_EMAIL = "you@email.com";
const DEV_SIM_GAMES = [
  {
    platform: "switch",
    game: "super-mario-odyssey-switch",
    title: "Super Mario Odyssey",
  },
  {
    platform: "steam",
    game: "1145360",
    title: "Hades",
  },
];

export default function WatchlistPage() {
  const location = useLocation();
  const watchRows = useLocalWatchlist();
  const [busyKey, setBusyKey] = useState(null);
  const [rowError, setRowError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const { rates } = useExchangeRates();
  const [cards, setCards] = useState({});
  const [steamLowStatuses, setSteamLowStatuses] = useState(null);
  const [simTick, setSimTick] = useState(0);
  const isDev = process.env.NODE_ENV !== "production";
  const now = useSaleClock(watchRows.length > 0);

  // Alert subscription state for this device:
  //   none    - no email registered (local-only watchlist)
  //   pending - confirmation email sent, waiting for the link click
  //   active  - confirmed subscriber, price-drop emails are on
  const [alert, setAlert] = useState({ status: "none", email: "", message: "" });
  const [email, setEmail] = useState("");
  const [alertBusy, setAlertBusy] = useState(false);
  const [alertError, setAlertError] = useState("");
  const [alertNotice, setAlertNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      if (!PRICE_ALERTS_ENABLED) {
        if (!cancelled) setAlert({ status: "none", email: "", message: "" });
        return;
      }
      const token = readWatchToken();
      const pending = readAnyPendingAlert();
      if (!token) {
        if (pending) {
          if (!cancelled) setAlert({ status: "pending", email: pending.email || "", message: "" });
        } else if (!cancelled) {
          setAlert((prev) =>
            prev.status === "active" ? prev : { status: "none", email: "", message: "" }
          );
        }
        return;
      }
      const result = await fetchWatchlist({ force: true });
      if (cancelled) return;
      if (!result.ok) {
        if (result.error === "invalid_token") clearWatchToken();
        if (pending) {
          setAlert({ status: "pending", email: pending.email || "", message: "" });
        } else {
          setAlert({ status: "none", email: "", message: "" });
        }
        return;
      }
      const anyActive = result.watches.some((entry) => entry.status === "active");
      const anyPending = result.watches.some((entry) => entry.status === "pending");
      if (anyActive) {
        clearAllPendingAlerts();
        setAlert({ status: "active", email: result.email || readSubscriberEmail(), message: "" });
      } else if (anyPending || pending) {
        const known = result.email || readPendingEmail() || "";
        if (known) savePendingAlert(null, null, known);
        setAlert({ status: "pending", email: maskEmail(known) || pending?.email || "", message: "" });
      } else {
        setAlert({ status: "none", email: "", message: "" });
      }
    };

    // A token in the URL (from the confirmation page or an email link) takes
    // over this device's stored token, then is scrubbed from the address bar
    // so it does not leak through history/referrer.
    const urlToken = new URLSearchParams(location.search).get("t");
    if (urlToken && saveWatchToken(urlToken)) {
      clearWatchlistCache();
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("t");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      } catch (error) {
        // History rewrite is cosmetic; the token is already stored.
      }
      // Signing in on a new device restores the server watchlist into the
      // local list, so the games saved elsewhere show up here.
      if (PRICE_ALERTS_ENABLED) importServerWatchlist().catch(() => {});
    } else if (PRICE_ALERTS_ENABLED) {
      initLocalWatchlist().catch(() => {});
    }

    refresh();

    return () => {
      cancelled = true;
    };
  }, [location.search, simTick]);

  // Dev-only simulation of the /watchlist alert states against the mock API in
  // src/setupProxy.js (none = not registered, pending = awaiting confirmation,
  // active = confirmed subscriber).
  const applySimulation = async (mode) => {
    clearWatchlistCache();
    if (mode === "active") {
      saveWatchToken(DEV_SIM_TOKEN);
      saveSubscriberEmail(DEV_SIM_EMAIL);
      clearAllPendingAlerts();
      await importServerWatchlist().catch(() => {});
    } else if (mode === "pending") {
      clearWatchToken();
      clearSubscriberEmail();
      savePendingAlert("switch", "super-mario-bros-wonder-switch", DEV_SIM_EMAIL);
      if (!watchRows.length) {
        for (const entry of DEV_SIM_GAMES) addToLocalWatchlist(entry);
      }
    } else {
      clearWatchToken();
      clearSubscriberEmail();
      clearAllPendingAlerts();
    }
    setSimTick((tick) => tick + 1);
  };

  // Load each watched game's catalog card (one small detail bucket per game,
  // shared with the game-page prefetch cache).
  useEffect(() => {
    if (!watchRows.length) return undefined;
    let cancelled = false;
    loadWatchCards(watchRows).then((loaded) => {
      if (!cancelled) setCards(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [watchRows]);

  // Steam low-price badges live in lows.json.gz (the largest optional file),
  // so fetch them only when a watched Steam game is currently on sale.
  useEffect(() => {
    if (steamLowStatuses !== null) return undefined;
    if (!hasOnSaleSteamCard(cards)) return undefined;
    let cancelled = false;
    loadSteamLowStatuses().then((map) => {
      if (!cancelled) setSteamLowStatuses(map);
    });
    return () => {
      cancelled = true;
    };
  }, [cards, steamLowStatuses]);

  const maskedActiveEmail = useMemo(() => {
    const stored = alert.email || readSubscriberEmail();
    return stored ? maskEmail(stored) : "";
  }, [alert.email]);

  const handleRemove = async (watch) => {
    if (busyKey) return;
    const key = watchKey(watch.platform, watch.game);
    setBusyKey(key);
    setRowError("");
    removeFromLocalWatchlist(watch.platform, watch.game);
    await unenrollWatchFromAlerts(watch.platform, watch.game);
    setBusyKey(null);
  };

  const handleClearAll = async () => {
    if (clearing) return;
    setClearing(true);
    setRowError("");
    await clearLocalWatchlist();
    setClearing(false);
    setConfirmClear(false);
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    if (alertBusy) return;
    const value = email.trim().toLowerCase();
    if (!isValidEmail(value)) {
      setAlertError(alertErrorMessage("invalid_email"));
      return;
    }
    if (!watchRows.length) {
      setAlertError("Add a game to your watchlist first.");
      return;
    }
    if (!PRICE_ALERTS_ENABLED) {
      setAlertError(PRICE_ALERTS_UNAVAILABLE_MESSAGE);
      return;
    }
    setAlertBusy(true);
    setAlertError("");
    setAlertNotice("");
    const result = await registerWatchlistAlerts(value, watchRows);
    setAlertBusy(false);
    if (!result.ok) {
      setAlertError(alertErrorMessage(result.error));
      return;
    }
    trackEvent(
      "Lead",
      { content_name: "watchlist", signup: "price_alert", watch_count: watchRows.length },
      { serverSide: true }
    );
    setEmail("");
    if (result.active) {
      setAlert({ status: "active", email: value, message: "" });
    } else {
      setAlert({ status: "pending", email: maskEmail(value), message: "" });
    }
  };

  const handleResend = async () => {
    if (alertBusy) return;
    const target = (readPendingEmail() || alert.email || email).trim().toLowerCase();
    if (!isValidEmail(target)) {
      clearAllPendingAlerts();
      setAlert({ status: "none", email: "", message: "" });
      setAlertNotice("");
      setAlertError("");
      return;
    }
    if (!watchRows.length) {
      setAlertError("Add a game to your watchlist first.");
      return;
    }
    if (!PRICE_ALERTS_ENABLED) {
      setAlertError(PRICE_ALERTS_UNAVAILABLE_MESSAGE);
      return;
    }
    setAlertBusy(true);
    setAlertError("");
    setAlertNotice("");
    const result = await registerWatchlistAlerts(target, watchRows);
    setAlertBusy(false);
    if (result.ok) {
      if (result.active) {
        setAlert({ status: "active", email: target, message: "" });
      } else {
        setAlertNotice("Confirmation link sent again.");
      }
    } else {
      setAlertError(alertErrorMessage(result.error));
    }
  };

  const handleWrongAddress = () => {
    if (alertBusy) return;
    clearAllPendingAlerts();
    setAlertError("");
    setAlertNotice("");
    setAlert({ status: "none", email: "", message: "" });
  };

  const handleStopAlerts = async () => {
    if (alertBusy) return;
    setAlertBusy(true);
    setAlertError("");
    setAlertNotice("");
    await stopAllAlerts();
    setAlertBusy(false);
    setAlert({ status: "none", email: "", message: "" });
  };

  const titleCount = `${watchRows.length} of ${WATCH_LIMIT} watched`;

  return (
    <div className="custom-container watchlist-container">
      <div className="game-cards-paper">
        <div className="watchlist-header">
          <h1 className="game-list-heading watchlist-heading">My Watchlist</h1>
          <span className="watchlist-count">{titleCount}</span>
        </div>

        {isDev && PRICE_ALERTS_ENABLED && (
          <div className="watchlist-dev-sim" aria-label="Dev: simulate alert state">
            <span className="watchlist-dev-sim-label">DEV simulate:</span>
            {[
              ["none", "Not registered"],
              ["pending", "Pending email"],
              ["active", "Confirmed email"],
            ].map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className={`watchlist-dev-sim-btn${
                  alert.status === mode ? " is-active" : ""
                }`}
                onClick={() => applySimulation(mode)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {watchRows.length === 0 ? (
          <>
            <p className="watchlist-intro">
              You&apos;re not watching any games yet. Open a game page and use the Add to Watchlist
              button to save one here.
            </p>
            {alert.status === "active" && (
              <div className="watchlist-alert-box watchlist-alert-active" role="status">
                <div className="watchlist-alert-title">Price drop alerts are on</div>
                <p className="watchlist-alert-text">
                  We&apos;ll email <b>{maskedActiveEmail || "you"}</b> the next time a game in
                  your watchlist goes on sale.
                </p>
                <div className="watchlist-alert-actions">
                  <button
                    type="button"
                    className="watchlist-alert-link"
                    onClick={handleStopAlerts}
                    disabled={alertBusy}
                  >
                    {alertBusy ? "Turning off…" : "Turn off alerts"}
                  </button>
                </div>
              </div>
            )}
            {PRICE_ALERTS_ENABLED && alert.status === "none" && (
              <div className="watchlist-alert-box">
                <div className="watchlist-alert-title">Already have a watchlist?</div>
                <p className="watchlist-alert-text">
                  Enter the email you confirmed before and we&apos;ll send you a sign-in link.
                  Opening the link on this device restores the games you were watching.
                </p>
                <WatchlistLinkForm
                  label="Email you confirmed"
                  buttonLabel="Send sign-in link"
                />
              </div>
            )}
          </>
        ) : (
          <>
            <p className="watchlist-intro">
              Your watchlist is saved on this device.{" "}
              {!PRICE_ALERTS_ENABLED
                ? "Email price drop alerts are coming soon."
                : alert.status === "active"
                ? "We'll email you when any of these games goes on sale."
                : "Register your email to get price drop alerts."}
            </p>

            {!PRICE_ALERTS_ENABLED && (
              <div className="watchlist-alert-box watchlist-alert-soon">
                <div className="watchlist-alert-title">
                  Price drop alerts
                  <span className="watchlist-soon-badge">Coming soon</span>
                </div>
                <p className="watchlist-alert-text">
                  We&apos;re still setting up email alerts. Your watchlist keeps working and is
                  saved on this device.
                </p>
              </div>
            )}

            {PRICE_ALERTS_ENABLED && alert.status === "none" && (
              <div className="watchlist-alert-box">
                <div className="watchlist-alert-title">Get price drop alerts</div>
                <p className="watchlist-alert-text">
                  Register your email and we&apos;ll message you the next time any game in your
                  watchlist goes on sale. Already watching on another device? Use the same email —
                  the link we send also restores that watchlist here.
                </p>
                <form className="watchlist-login-form" onSubmit={handleRegister} noValidate>
                  <div className="watchlist-login-row">
                    <input
                      type="email"
                      className={`watchlist-login-input${
                        alertError === alertErrorMessage("invalid_email")
                          ? " watchlist-login-input-invalid"
                          : ""
                      }`}
                      placeholder="you@email.com"
                      aria-label="Email address"
                      autoComplete="email"
                      inputMode="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (alertError) setAlertError("");
                      }}
                      disabled={alertBusy}
                    />
                    <button type="submit" className="watchlist-login-submit" disabled={alertBusy}>
                      {alertBusy ? "Sending…" : "Notify me"}
                    </button>
                  </div>
                </form>
                {alertError && (
                  <div className="watchlist-login-error" role="alert">
                    {alertError}
                  </div>
                )}
              </div>
            )}

            {alert.status === "pending" && (
              <div className="watchlist-alert-box watchlist-alert-pending" role="status">
                <div className="watchlist-alert-title">Check your inbox</div>
                <p className="watchlist-alert-text">
                  We sent a confirmation link to <b>{alert.email || "your email"}</b>. It expires
                  in 24 hours — click it to start receiving price drop alerts.
                </p>
                <div className="watchlist-alert-actions">
                  <button
                    type="button"
                    className="watchlist-alert-link"
                    onClick={handleResend}
                    disabled={alertBusy}
                  >
                    {alertBusy ? "Sending…" : "Send it again"}
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    className="watchlist-alert-link"
                    onClick={handleWrongAddress}
                    disabled={alertBusy}
                  >
                    Wrong address?
                  </button>
                </div>
                {alertNotice && (
                  <div className="watchlist-alert-note" role="status">
                    {alertNotice}
                  </div>
                )}
                {alertError && (
                  <div className="watchlist-login-error" role="alert">
                    {alertError}
                  </div>
                )}
              </div>
            )}

            {alert.status === "active" && (
              <div className="watchlist-alert-box watchlist-alert-active" role="status">
                <div className="watchlist-alert-title">Price drop alerts are on</div>
                <p className="watchlist-alert-text">
                  We&apos;ll email <b>{maskedActiveEmail || "you"}</b> the next time a game in
                  your watchlist goes on sale.
                </p>
                <div className="watchlist-alert-actions">
                  <button
                    type="button"
                    className="watchlist-alert-link"
                    onClick={handleStopAlerts}
                    disabled={alertBusy}
                  >
                    {alertBusy ? "Turning off…" : "Turn off alerts"}
                  </button>
                </div>
              </div>
            )}

            {rowError && (
              <div className="watchlist-note watchlist-error" role="alert">
                {rowError}
              </div>
            )}
            <ul className="home-games-list watchlist-games-list">
              {watchRows.map((watch) => {
                const key = watchKey(watch.platform, watch.game);
                return (
                  <WatchRow
                    key={key}
                    watch={watch}
                    card={cards[key] || null}
                    loading={!Object.prototype.hasOwnProperty.call(cards, key)}
                    datam={rates}
                    now={now}
                    steamLowStatus={
                      steamLowStatuses ? steamLowStatuses.get(String(watch.game)) || null : null
                    }
                    busy={busyKey === key}
                    onRemove={handleRemove}
                  />
                );
              })}
            </ul>
            <div className="watchlist-clear-row">
              <button
                type="button"
                className="watchlist-clear-all"
                onClick={() => setConfirmClear(true)}
                disabled={clearing}
              >
                {clearing ? "Clearing…" : "Clear all"}
              </button>
            </div>
          </>
        )}
      </div>
      <Modal
        open={confirmClear}
        onClose={() => {
          if (!clearing) setConfirmClear(false);
        }}
        aria-labelledby="watchlist-clear-title"
        BackdropProps={{ style: { backgroundColor: "rgba(15, 15, 25, 0.42)" } }}
      >
        <Box className="watchlist-modal" role="alertdialog" aria-modal="true">
          <h3 id="watchlist-clear-title" className="watchlist-modal-title">
            Clear your watchlist?
          </h3>
          <p className="watchlist-modal-text">
            This removes all {watchRows.length} game{watchRows.length === 1 ? "" : "s"} from your
            watchlist on this device
            {alert.status === "active" ? " and stops their price drop alerts." : "."}
          </p>
          <div className="watchlist-modal-actions">
            <button
              type="button"
              className="watchlist-modal-cancel"
              onClick={() => setConfirmClear(false)}
              disabled={clearing}
            >
              Cancel
            </button>
            <button
              type="button"
              className="watchlist-modal-confirm"
              onClick={handleClearAll}
              disabled={clearing}
            >
              {clearing ? "Clearing…" : "Clear all"}
            </button>
          </div>
        </Box>
      </Modal>
    </div>
  );
}
