import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { normalizePathname } from "../utils/catalogQuery";

const LIST_PATHS = ["/allgames", "/switch", "/switch-2", "/playstation", "/steam"];
const RESTORE_TIMEOUT_MS = 3000;

function currentUrlKey() {
  return `${window.location.pathname}${window.location.search}`;
}

export default function ScrollToTop() {
  const location = useLocation();
  // Scroll offset per list entry URL, keyed by the real browser URL (the
  // catalog sync can rewrite the query through raw history calls that never
  // reach react-router's location). List content renders asynchronously after
  // a popstate, so the browser's native restoration runs while the page is
  // still too short and collapses to the top.
  const positionsRef = useRef(new Map());
  const restoringKeyRef = useRef(null);

  useEffect(() => {
    const save = () => {
      const key = currentUrlKey();
      // Ignore intermediate positions while a history restore is pending, so
      // the browser's clamping cannot overwrite the saved offset.
      if (key === restoringKeyRef.current) return;
      positionsRef.current.set(key, window.scrollY);
    };
    window.addEventListener("scroll", save, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("scroll", save);
      window.removeEventListener("pagehide", save);
    };
  }, []);

  useEffect(() => {
    let cancelRestore = null;
    const onPopState = () => {
      if (cancelRestore) {
        cancelRestore();
        cancelRestore = null;
      }
      if (!LIST_PATHS.includes(normalizePathname(window.location.pathname))) return;
      const key = currentUrlKey();
      const target = positionsRef.current.get(key);
      if (!target || target <= 0) return;

      restoringKeyRef.current = key;
      let cancelled = false;
      let frame = 0;
      const startedAt = Date.now();
      const attempt = () => {
        if (cancelled) return;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if (maxScroll >= target || Date.now() - startedAt >= RESTORE_TIMEOUT_MS) {
          window.scrollTo({ left: 0, top: Math.min(target, maxScroll), behavior: "instant" });
          restoringKeyRef.current = null;
          return;
        }
        frame = requestAnimationFrame(attempt);
      };
      frame = requestAnimationFrame(attempt);
      cancelRestore = () => {
        cancelled = true;
        cancelAnimationFrame(frame);
        restoringKeyRef.current = null;
      };
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (cancelRestore) cancelRestore();
    };
  }, []);

  useEffect(() => {
    if (location.hash) {
      const targetId = decodeURIComponent(location.hash.slice(1));
      const target = document.getElementById(targetId);
      if (target) target.scrollIntoView({ block: "start", behavior: "auto" });
      return;
    }

    if (location.state?.scrollToTop) {
      window.scrollTo({ left: 0, top: 0, behavior: "instant" });
      return;
    }

    if (!LIST_PATHS.includes(normalizePathname(location.pathname))) {
      window.scrollTo({ left: 0, top: 0, behavior: "instant" });
    }
  }, [location.pathname, location.hash, location.state]);

  return null;
}
