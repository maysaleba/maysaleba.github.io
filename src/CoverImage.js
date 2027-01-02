import React, { useState } from "react";
import noimage from "./noimage.jpg";
import "./components/LoadingSpinner.css";

export default function CoverImage({ image, onImageError, lazy, backdrop = true, placeholder = true }) {
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(null);
  const missing = !image || failed === image;
  // `placeholder={false}` keeps the spinner for a cover that is still being
  // resolved (e.g. a watchlist row whose catalog card is loading) instead of
  // flashing the "no image" art.
  const src = missing ? (placeholder ? noimage : null) : image;
  const loading = lazy ? "lazy" : "eager";
  const ready = Boolean(src) && loaded === src;

  function handleError() {
    if (!src) return;
    if (src === noimage) setLoaded(src);
    else if (onImageError) onImageError();
    else setFailed(src);
  }

  return (
    <div className="game-cover-art" aria-busy={!ready}>
      {src && backdrop && (
        <img loading={loading} decoding="async" src={src} alt="" aria-hidden="true"
          className="card-img-background" />
      )}
      {src && (
        <img loading={loading} decoding="async" src={src} alt="" className="card-img-foreground"
          onLoad={() => setLoaded(src)} onError={handleError} />
      )}
      {!ready && <span className="loading-spinner" aria-hidden="true" />}
    </div>
  );
}
