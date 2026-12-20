import { useState } from "react";

const WESERV_ROOT = "https://images.weserv.nl/?url=";

export function steamCover(url) {
  return url && `${WESERV_ROOT}${encodeURIComponent(url)}&w=240&output=webp&q=70`;
}

// Blurred hero backdrop: crisp enough behind the 60vh banner blur, much smaller than the original.
export function steamHeroCover(url) {
  return url && `${WESERV_ROOT}${encodeURIComponent(url)}&w=640&output=webp&q=60`;
}

function buildSources(url, preferred = []) {
  const sources = [];
  const add = (candidate) => {
    if (!candidate) return;
    const proxied = steamCover(candidate);
    if (proxied && !sources.includes(proxied)) sources.push(proxied);
    if (!sources.includes(candidate)) sources.push(candidate);
  };
  // Optional alternates (e.g. landscape capsule) are tried first.
  preferred.forEach(add);
  add(url);
  // Steam sometimes lists a 2x asset even when only the standard cover exists.
  const standard = url?.replace(/library_600x900_2x\.jpg(?=[?#]|$)/, "library_600x900.jpg");
  if (standard && standard !== url) add(standard);
  return sources;
}

// `preferred` is an optional list of alternate image URLs checked before `url`.
export function useSteamCover(url, preferred = []) {
  const [failure, setFailure] = useState(null);
  const key = [url, ...preferred].join("|");
  const sources = buildSources(url, preferred);
  const index = failure && failure.key === key ? failure.index : 0;
  return {
    image: sources[Math.min(index, sources.length - 1)],
    onImageError: index + 1 < sources.length
      ? () => setFailure({ key, index: index + 1 })
      : undefined,
  };
}
