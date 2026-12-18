import React, { useState } from "react";
import noimage from "./noimage.jpg";
import "./components/LoadingSpinner.css";

export default function CoverImage({ image, onImageError, lazy }) {
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(null);
  const src = !image || failed === image ? noimage : image;
  const loading = lazy ? "lazy" : "eager";
  const ready = loaded === src;

  function handleError() {
    if (src === noimage) setLoaded(src);
    else if (onImageError) onImageError();
    else setFailed(src);
  }

  return (
    <div className="game-cover-art" aria-busy={!ready}>
      <img loading={loading} src={src} alt="" className="card-img-background" />
      <img loading={loading} src={src} alt="" className="card-img-foreground"
        onLoad={() => setLoaded(src)} onError={handleError} />
      {!ready && <span className="loading-spinner" aria-hidden="true" />}
    </div>
  );
}
