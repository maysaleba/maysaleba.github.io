import React, { useEffect, useRef } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";

export const ADSENSE_CLIENT = "ca-pub-4543556906953539";
export const DEFAULT_AD_SLOT = "1687469656";

const MOBILE_QUERY = "(max-width: 575.98px)";

// Wait for the async adsbygoogle script, then push one ad slot. Returns a
// cleanup function so unmounting stops polling.
function pushAd({ attempts = 20, intervalMs = 250 } = {}) {
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (window.adsbygoogle) {
      clearInterval(timer);
      try {
        window.adsbygoogle.push({});
      } catch (error) {
        console.error(error);
      }
      return;
    }
    if (tries >= attempts) clearInterval(timer);
  }, intervalMs);
  return () => clearInterval(timer);
}

// Horizontal banner unit. Auto ads (anchor + vignette) stay enabled in
// AdSense; this is for the manual in-page placements. The ad unit should be
// created as "Responsive" in AdSense — `data-ad-format="horizontal"` limits
// it to horizontal sizes (desktop 728x90 / 970x90, mobile 320x50 / 320x100),
// never the tall 300x250 rectangles. `minHeight` reserves space for the
// tallest horizontal size (100px on mobile) so the page does not jump.
//
// `mobileFormat` / `mobileMinHeight` optionally override the format below
// the mobile breakpoint (e.g. "rectangle" for a square 300x250 ad on game
// details pages). Both formats require a Responsive ad unit in AdSense.
const AdBanner = ({
  slot = DEFAULT_AD_SLOT,
  format = "horizontal",
  minHeight = 100,
  mobileFormat = null,
  mobileMinHeight = 250,
  className = "",
  style,
}) => {
  const insRef = useRef(null);
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const activeFormat = isMobile && mobileFormat ? mobileFormat : format;
  const activeMinHeight = isMobile && mobileFormat ? mobileMinHeight : minHeight;

  useEffect(() => {
    const ins = insRef.current;
    if (!ins) return undefined;
    if (ins.dataset.adsbygoogleStatus === "done") return undefined;
    return pushAd();
  }, []);

  return (
    <div
      className={`ad-banner${className ? ` ${className}` : ""}`}
      style={{ minHeight: activeMinHeight, margin: "16px 0", width: "100%", ...style }}
    >
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block", width: "100%" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={activeFormat}
        data-full-width-responsive="false"
      />
    </div>
  );
};

export default AdBanner;