import RouteLoadingFallback from "./components/RouteLoadingFallback";
import SteamSaleEnd, { useSaleClock } from "./SteamSaleEnd";
import React from "react";
import { Redirect, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { Card, Carousel } from "react-bootstrap";
import Paper from "@mui/material/Paper";
import Modal from "@mui/material/Modal";
import CloseIcon from "@mui/icons-material/Close";
import GameBackground from "./features/gameDetails/GameBackground";
import GameHero from "./features/gameDetails/GameHero";
import GameInformation from "./features/gameDetails/GameInformation";
import GameLengthBadge from "./features/gameDetails/GameLengthBadge";
import { useSteamGame } from "./utils/steamCatalog";
import enebaLogo from "./flags/eneba.png";
import "./Steam.css";
import { formatSteamPrice } from "./utils/steamPrice";
import { useSteamCover } from "./utils/steamCover";

const steamWalletUrl = "https://www.eneba.com/store?text=Steam%20Wallet%20PHP&af_id=maysaleba&currency=PHP&region=global";

function ScreenshotImage({ src, width, alt, className }) {
  const small = src.replace(".1920x1080.", ".600x338.");
  const source = width <= 600 ? small : src;
  const proxy = `https://images.weserv.nl/?url=${encodeURIComponent(source)}&w=${width}&output=webp&q=75`;
  const [failed, setFailed] = React.useState(false);
  const [status, setStatus] = React.useState("loading");
  return (
    <span className="steam-screenshot" aria-busy={status === "loading"}>
      {status === "unavailable" ? (
        <span className="steam-screenshot-error">Unavailable</span>
      ) : (
        <img className={className} loading="lazy" decoding="async" alt={alt}
          src={failed ? small : proxy} onLoad={() => setStatus("ready")}
          onError={() => failed ? setStatus("unavailable") : setFailed(true)} />
      )}
      {status === "loading" && <span className="loading-spinner" aria-hidden="true" />}
    </span>
  );
}

function SteamScreenshots({ images, title }) {
  const [active, setActive] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const strip = React.useRef(null);

  React.useEffect(() => {
    const row = strip.current;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const selected = row.children[active];
    row.scrollLeft = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2;
  }, [active]);

  const gallery = enlarged => (
    <Carousel interval={null} activeIndex={active} onSelect={setActive} keyboard={!enlarged}
      controls={images.length > 1} indicators={enlarged && images.length > 1}>
      {images.map((src, index) => {
        const label = `${title} screenshot ${index + 1}`;
        const image = <ScreenshotImage className="d-block w-100" src={src} width={enlarged ? 960 : 600} alt={label} />;
        return (
          <Carousel.Item key={src}>
            {enlarged ? image : (
              <button type="button" className="steam-zoom" aria-label={`Enlarge ${label}`}
                aria-haspopup="dialog" onClick={() => setOpen(true)}>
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
        <div className="steam-previews" role="group" aria-label="Screenshot previews" ref={strip}>
          {images.map((src, index) => (
            <button type="button" key={src} aria-pressed={index === active}
              aria-label={`Show screenshot ${index + 1} of ${images.length}`}
              onClick={() => setActive(index)}>
              <ScreenshotImage src={src} width={160} alt="" />
            </button>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)}>
        <div role="dialog" aria-modal="true" aria-label={`${title} screenshots`}
          className="steam-viewer" tabIndex={-1} onKeyDown={event => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const step = event.key === "ArrowRight" ? 1 : -1;
            setActive(index => (index + step + images.length) % images.length);
          }}>
          <button type="button" className="steam-viewer-close" aria-label="Close screenshots"
            onClick={() => setOpen(false)}><CloseIcon /></button>
          {gallery(true)}
        </div>
      </Modal>
    </>
  );
}

export default function SteamDetailsPage() {
  const now = useSaleClock();
  const { appid } = useParams();
  const { item, loading, error, retry } = useSteamGame(appid);
  const { image, onImageError } = useSteamCover(item?.image_url);
  if (loading) return <RouteLoadingFallback label="Loading game" />;
  if (error) return <div role="alert">Steam game could not load. <button onClick={retry}>Retry</button></div>;
  if (!item) return <Redirect to="/steam" />;

  const game = {
    ...item,
    platform: "Steam",
    MainStory: Math.round(item.MainStory),
    MainExtra: Math.round(item.MainExtra),
    Completionist: Math.round(item.Completionist),
    Slug: `steam-${appid}`,
    Title: item.title,
    Image: image,
    URL: `https://store.steampowered.com/app/${appid}/?cc=ph`,
    Publisher: item.publisher,
    ReleaseDate: item.release_date || "0000-00-00",
    genre: item.genres?.join(","),
  };
  const price = formatSteamPrice(item.final_price_php);
  const original = formatSteamPrice(item.original_price);

  return (
    <main className="game-details-page steam-details">
      <Helmet>
        <title>{game.Title} on Steam - May Sale Ba?</title>
        <link rel="canonical" href={`https://maysaleba.com/steam/games/${appid}`} />
        <meta name="description" content={item.short_description} />
      </Helmet>
      <GameBackground image={game.Image} />
      <GameHero game={game} onImageError={onImageError} />
      <Paper elevation={2} className="content-container">
        <Card.Header className="content-header content-header-title">
          <h1 className="m-0" style={{ font: "inherit" }}>{game.Title.toUpperCase()}</h1>
          <SteamSaleEnd value={game.expiration_date} now={now} details />
        </Card.Header>
        <div className="price-container" style={{ margin: "auto", paddingTop: 10 }}>
          <table className="table table-align-middle item-price-table">
            <tbody>
              <tr className="item-table-best">
                <td className="version">
                  <span className="gold-medal-logo">
                    <span className="phregion-logo">Philippines</span>
                  </span>
                </td>
                <td className="version" />
                <td className="version">
                  <div className="region-price-action">
                    <div className="btn btn-block btn-secondary position-relative">
                      <div className="price-container-in">
                        <a href={game.URL} target="_blank" rel="noopener noreferrer"
                          aria-label={`View ${game.Title} on Steam for ${price}`}
                          className="price stretched-link text-reset text-decoration-none p-0 fw-bold">
                          {price}
                          {original && <del className="ml-2 badge badge-danger">{original}</del>}
                        </a>
                        <a href={steamWalletUrl} target="_blank" rel="sponsored noopener noreferrer"
                          className="no-style-link position-relative" style={{ zIndex: 2 }}
                          aria-label="Find PHP Steam Wallet cards on Eneba">
                          <img className="seagm-logo" src={enebaLogo} alt="Eneba" style={{ width: 17, height: 17 }} />
                        </a>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <GameLengthBadge game={game} />
        {item.screenshots?.length > 0 && (
          <SteamScreenshots key={appid} images={item.screenshots} title={game.Title} />
        )}
        <GameInformation game={game} />
        <Card.Header className="content-header">DESCRIPTION</Card.Header>
        <Card.Body style={{ fontSize: 14 }}>{item.short_description || "No description available."}</Card.Body>
      </Paper>
    </main>
  );
}
