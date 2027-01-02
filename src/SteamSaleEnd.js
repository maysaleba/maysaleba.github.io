import React, { useEffect, useState } from "react";
import ClockIcon from "./components/ClockIcon";

const deadlineFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit", hour12: true,
});

export function useSaleClock(enabled = true) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [enabled]);
  return now;
}

export function remainingLabel(ms) {
  if (ms <= 0) return "Sale ended";
  if (ms < 60000) return "Under 1 minute left";
  if (ms >= 86400000) return `${Math.floor(ms / 86400000)}d left`;
  const [unit, length] = ms >= 3600000 ? ["hour", 3600000] : ["minute", 60000];
  const count = Math.floor(ms / length);
  return `${count} ${unit}${count === 1 ? "" : "s"} left`;
}

export default function SteamSaleEnd({ value, now, details = false }) {
  const end = Date.parse(value);
  if (!Number.isFinite(end)) return null;
  const deadline = deadlineFormat.format(end) + " PHT";
  // Only the details text is shrunk; the card badge inherits the price line's
  // font size so it matches the console countdown badges.
  return (
    <span className={details ? "d-block mt-2" : ""} style={details ? { fontSize: "0.75rem" } : undefined}>
      {details ? (
        <time dateTime={value}>
          {end > now ? "SALE ENDS" : "SALE ENDED"}: {deadline.toUpperCase()}
        </time>
      ) : (
        <span className="sale-countdown-badge" title={deadline}>
          {end > now && <ClockIcon />}
          {remainingLabel(end - now)}
        </span>
      )}
    </span>
  );
}
