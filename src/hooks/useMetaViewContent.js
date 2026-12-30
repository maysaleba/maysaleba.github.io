import { useEffect, useRef } from "react";
import { trackViewContent } from "../utils/metaPixel";

// Fires one ViewContent per game per visit. The detail pages re-render on price
// ticks, sale clocks and catalog refreshes, so the effect is keyed on the
// content id alone — a re-render must not send a second ViewContent, but
// navigating to a different game in the same mounted page does send one.
export default function useMetaViewContent({ contentId, contentName, value, platform }) {
  const trackedRef = useRef(null);
  useEffect(() => {
    if (!contentId || trackedRef.current === contentId) return;
    trackedRef.current = contentId;
    trackViewContent({ contentId, contentName, value, platform });
  }, [contentId, contentName, value, platform]);
}
