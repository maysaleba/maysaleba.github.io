import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { normalizePathname } from "../utils/catalogQuery";

const LIST_PATHS = ["/allgames", "/switch", "/switch-2", "/playstation", "/steam"];

export default function ScrollToTop() {
  const location = useLocation();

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
