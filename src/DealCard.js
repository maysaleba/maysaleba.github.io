import React from "react";
import { Badge, Card } from "react-bootstrap";
import { LazyLoadImage } from "react-lazy-load-image-component";
import "react-lazy-load-image-component/src/effects/blur.css";
import noimage from "./noimage.jpg";
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import Switch2Badge from "./features/gameDetails/Switch2Badge";
import "./Cards.css";

const LOW_TAGS = {
  new_low: { label: "New Low", bg: "", className: "low-tag-new" },
  matches_low: { label: "Matches Low", bg: "", className: "low-tag-subtle" },
};

export default function DealCard({ cover, image, fallbackImage, title, score, scoreLabel, badge, overlay, discount, switch2, lowStatus, children }) {
  const lowTag = LOW_TAGS[lowStatus];
  function handleFallback(event) {
    const img = event.currentTarget;
    const current = img.getAttribute("src");
    if (current === noimage) return;
    img.src = fallbackImage && current === image ? fallbackImage : noimage;
  }

  return (
    <Card className={`border-0 ${switch2 ? "switch2-card" : ""}`}>
      {switch2 && <Switch2Badge className="platform-top-badge-outside" />}
      <div className={`card-img-wrapper ${switch2 ? "no-border-radius" : ""}`}>
        {cover || <>
          <img src={image} alt="" className="card-img-background" onError={handleFallback} />
          <LazyLoadImage effect="opacity" key={image} alt="" className="card-img-foreground"
            src={image} onError={handleFallback} visibleByDefault={Boolean(image)} />
        </>}
        <Card.ImgOverlay>
          {badge}
          {Number(score) > 0 && (
            <div className="d-flex float-end opencritic-container2" title={scoreLabel} aria-label={scoreLabel}>
              <CircularProgressbar
              className="score-text"
              value={score}
              text={score}
              background
              backgroundPadding={6}
              styles={buildStyles({
                backgroundColor: "rgba(0%, 0%, 0%, 0.5)",
                textColor: "#fff",
                pathColor: score <= 49 ? "#80b06a" : (score <= 74 ? "#ffcc33" : "#fc430a"),
                textSize: "35px",
                trailColor: score <= 49 ? "#80b06a60" : (score <= 74 ? "#ffcc3360" : "#fc430a60"),
              })}
            />
            </div>
          )}
        </Card.ImgOverlay>
        {overlay}
      </div>
      <Card.Body>
        <Card.Title className="card-title">{title}</Card.Title>
        <Card.Text className="card-text">
          <Badge pill bg="danger">-{discount}</Badge>{" "}
          {children}{" "}
          {lowTag && <Badge bg={lowTag.bg} className={lowTag.className}>{lowTag.label}</Badge>}
        </Card.Text>
      </Card.Body>
    </Card>
  );
}
