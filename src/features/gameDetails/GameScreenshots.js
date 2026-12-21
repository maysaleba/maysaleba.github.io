import React from "react";
import { Card, Carousel } from "react-bootstrap";
import Modal from "@mui/material/Modal";
import CloseIcon from "@mui/icons-material/Close";
import "./GameScreenshots.css";

// Both galleries resize through weserv (the same image proxy the cards use):
// Steam URLs use a 1920x1080 suffix, and Nintendo's asset CDN is not loaded
// directly from the browser. Fall back to the original URL if the proxy fails.
export function steamScreenshotSource(src, width) {
  const small = src.replace(".1920x1080.", ".600x338.");
  const source = width <= 600 ? small : src;
  return {
    proxy: `https://images.weserv.nl/?url=${encodeURIComponent(source)}&w=${width}&output=webp&q=75`,
    fallback: small,
  };
}

export function nintendoScreenshotSource(src, width) {
  return {
    proxy: `https://images.weserv.nl/?url=${encodeURIComponent(src)}&w=${width}&output=webp&q=75`,
    fallback: src,
  };
}

function ScreenshotImage({ src, width, alt, className, prefix, resolveSrc }) {
  const { proxy, fallback } = resolveSrc(src, width);
  const [failed, setFailed] = React.useState(false);
  const [status, setStatus] = React.useState("loading");
  return (
    <span
      className={`${prefix}-screenshot`}
      aria-busy={status === "loading"}
    >
      {status === "unavailable" ? (
        <span className={`${prefix}-screenshot-error`}>Unavailable</span>
      ) : (
        <img
          className={className}
          loading="lazy"
          decoding="async"
          alt={alt}
          src={failed ? fallback : proxy}
          onLoad={() => setStatus("ready")}
          onError={() => (failed ? setStatus("unavailable") : setFailed(true))}
        />
      )}
      {status === "loading" && <span className="loading-spinner" aria-hidden="true" />}
    </span>
  );
}

// Shared screenshot gallery styled after the Steam details page. `prefix`
// selects the CSS class family (`.steam-*` or `.game-*`).
export default function GameScreenshots({
  images,
  title,
  prefix = "game",
  resolveSrc = nintendoScreenshotSource,
}) {
  const [active, setActive] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const strip = React.useRef(null);

  React.useEffect(() => {
    const row = strip.current;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const selected = row.children[active];
    if (!selected) return;
    row.scrollLeft = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2;
  }, [active]);

  if (!images?.length) return null;

  const gallery = (enlarged) => (
    <Carousel
      interval={null}
      activeIndex={active}
      onSelect={setActive}
      keyboard={!enlarged}
      controls={images.length > 1}
      indicators={enlarged && images.length > 1}
    >
      {images.map((src, index) => {
        const label = `${title} screenshot ${index + 1}`;
        const image = (
          <ScreenshotImage
            className="d-block w-100"
            src={src}
            width={enlarged ? 960 : 600}
            alt={label}
            prefix={prefix}
            resolveSrc={resolveSrc}
          />
        );
        return (
          <Carousel.Item key={src}>
            {enlarged ? (
              image
            ) : (
              <button
                type="button"
                className={`${prefix}-zoom`}
                aria-label={`Enlarge ${label}`}
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
              >
                {image}
              </button>
            )}
          </Carousel.Item>
        );
      })}
    </Carousel>
  );

  return (
    <>
      <Card.Header className="content-header mb-3">SCREENSHOTS</Card.Header>
      {gallery(false)}
      {images.length > 1 && (
        <div
          className={`${prefix}-previews`}
          role="group"
          aria-label="Screenshot previews"
          ref={strip}
        >
          {images.map((src, index) => (
            <button
              type="button"
              key={src}
              aria-pressed={index === active}
              aria-label={`Show screenshot ${index + 1} of ${images.length}`}
              onClick={() => setActive(index)}
            >
              <ScreenshotImage
                src={src}
                width={160}
                alt=""
                prefix={prefix}
                resolveSrc={resolveSrc}
              />
            </button>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} screenshots`}
          className={`${prefix}-viewer`}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const step = event.key === "ArrowRight" ? 1 : -1;
            setActive((index) => (index + step + images.length) % images.length);
          }}
        >
          <button
            type="button"
            className={`${prefix}-viewer-close`}
            aria-label="Close screenshots"
            onClick={() => setOpen(false)}
          >
            <CloseIcon />
          </button>
          {gallery(true)}
        </div>
      </Modal>
    </>
  );
}
