import React from "react";
import { Card, Col } from "react-bootstrap";
import { Box } from "@mui/material";
import noimage from "../../noimage.jpg";
import PlatformOverlay from "./PlatformOverlay";
import Switch2Badge from "./Switch2Badge";

function PlatformBadge({ platform, esrbRating }) {
  if (platform === "Nintendo Switch" || platform === "Nintendo Switch 2") {
    if (["Individual", "Bundle", "DLC"].includes(esrbRating)) {
      return (
        <>
          <span className="d-flex justify-content float-start opencritic-container2 img-responsive nbadges nintendo" />
          <div className="d-flex justify-content float-start opencritic-container2">
            <Box style={{ fontWeight: "bold", borderRadius: 5, backgroundColor: "#fc3e04", marginTop: 3, marginLeft: 5, paddingTop: 1, paddingBottom: 1, paddingLeft: 5, paddingRight: 5, fontSize: "0.65rem", textAlign: "center", color: "white" }}>
              DLC
            </Box>
          </div>
        </>
      );
    }
    if (esrbRating === "ROM Bundle") {
      return (
        <>
          <span className="d-flex justify-content float-start opencritic-container2 img-responsive nbadges nintendo" />
          <div className="d-flex justify-content float-start opencritic-container2">
            <Box style={{ fontWeight: "bold", borderRadius: 5, backgroundColor: "#6f00cb", marginTop: 3, marginLeft: 5, paddingTop: 1, paddingBottom: 1, paddingLeft: 5, paddingRight: 5, fontSize: "0.65rem", textAlign: "center", color: "white" }}>
              BUNDLE
            </Box>
          </div>
        </>
      );
    }
    return <span className="d-flex justify-content float-start opencritic-container2 img-responsive nbadges nintendo" />;
  }
  if (platform === "Playstation") return <span className="img-responsive pbadges playstation1" />;
  return null;
}

export default function GameHero({ game }) {
  const isSwitch2 = game.Slug.includes("switch-2");
  const handleImageError = (event) => {
    event.currentTarget.src = noimage;
    event.currentTarget.onerror = null;
  };

  return (
    <div className="m-3 p-auto game-cover-wrapper">
      <Col>
        <Card className="border-0 game-cover-card">
          {isSwitch2 && <Switch2Badge className="platform-top-badge-outside-in" />}
          <div className={isSwitch2 ? "card-img-wrapper-sw2 no-border-radius" : "card-img-wrapper-in "}>
            <img src={game.Image} alt="" className="card-img-background" onError={handleImageError} />
            <img src={game.Image} alt="" className="card-img-foreground" onError={handleImageError} />
            <PlatformOverlay title={game.Title} slug={game.Slug} isps4={Number(game.IsPS4)} isps5={Number(game.IsPS5)} />
          </div>
          <a href={game.URL} target="_blank" rel="noopener noreferrer">
            <Card.ImgOverlay>
              <PlatformBadge platform={game.platform} esrbRating={game.ESRBRating} />
            </Card.ImgOverlay>
          </a>
        </Card>
      </Col>
    </div>
  );
}
