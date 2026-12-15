import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

const LIST_PATHS = ["/allgames", "/switch", "/switch-2", "/playstation"];

export default function ScrollToTop() {
  const location = useLocation();

  useLayoutEffect(() => {
    if (location.hash) {
      const targetId = decodeURIComponent(location.hash.slice(1));
      let active = true;
      let userInteracted = false;
      let animationFrame = null;
      let mutationObserver;
      let resizeObserver;
      const timers = [];

      const scrollToTarget = () => {
        if (!active || userInteracted) return;
        const target = document.getElementById(targetId);
        if (target) target.scrollIntoView({ block: "start", behavior: "auto" });
      };

      const scheduleScroll = () => {
        if (animationFrame !== null || !active || userInteracted) return;
        animationFrame = window.requestAnimationFrame(() => {
          animationFrame = null;
          scrollToTarget();
        });
      };

      const cleanup = () => {
        active = false;
        timers.forEach(window.clearTimeout);
        if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
        mutationObserver?.disconnect();
        resizeObserver?.disconnect();
        window.removeEventListener("wheel", stopOnInteraction);
        window.removeEventListener("touchstart", stopOnInteraction);
        window.removeEventListener("pointerdown", stopOnInteraction);
        window.removeEventListener("keydown", stopOnInteraction);
      };

      const stopOnInteraction = () => {
        userInteracted = true;
        cleanup();
      };

      scrollToTarget();
      [100, 300, 700, 1400, 2500, 4000, 6500, 9000].forEach((delay) => {
        timers.push(window.setTimeout(scrollToTarget, delay));
      });

      mutationObserver = new MutationObserver(scheduleScroll);
      mutationObserver.observe(document.body, { childList: true, subtree: true });

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(scheduleScroll);
        resizeObserver.observe(document.body);
      }

      window.addEventListener("wheel", stopOnInteraction, { passive: true });
      window.addEventListener("touchstart", stopOnInteraction, { passive: true });
      window.addEventListener("pointerdown", stopOnInteraction, { passive: true });
      window.addEventListener("keydown", stopOnInteraction);

      timers.push(window.setTimeout(cleanup, 10000));
      return cleanup;
    }

    if (location.state?.scrollToTop) {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      return;
    }

    if (!LIST_PATHS.includes(location.pathname)) {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [location.pathname, location.hash, location.state]);

  return null;
}
