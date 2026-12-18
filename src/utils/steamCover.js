import { useState } from "react";

export function steamCover(url) {
  return url && `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=240`;
}

// Steam sometimes lists a 2x asset even when only the standard cover exists.
export function useSteamCover(url) {
  const [failure, setFailure] = useState(null);
  const standard = url?.replace(/library_600x900_2x\.jpg(?=[?#]|$)/, "library_600x900.jpg");
  const sources = [steamCover(url), url];
  if (standard && standard !== url) sources.push(standard);
  const index = failure && failure.url === url ? failure.index : 0;
  return {
    image: sources[index],
    onImageError: index + 1 < sources.length
      ? () => setFailure({ url, index: index + 1 })
      : undefined,
  };
}
