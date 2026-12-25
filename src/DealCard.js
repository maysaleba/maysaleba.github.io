import React from "react";
import { Badge, Card } from "react-bootstrap";
import CoverImage from "./CoverImage";
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import Switch2Badge from "./features/gameDetails/Switch2Badge";
import "./Cards.css";

const LOW_TAGS = {
  new_low: { label: "New Low", bg: "", className: "low-tag-new" },
  matches_low: { label: "Matches Low", bg: "", className: "low-tag-subtle" },
};

export default function DealCard({ image, onImageError, lazy, backdrop = true, title, score, scoreLabel, badge, overlay, discount, switch2, lowStatus, children }) {
  const lowTag = LOW_TAGS[lowStatus];
  return (
    <Card className={`border-0 ${switch2 ? "switch2-card" : ""}`}>
      {switch2 && <Switch2Badge className="platform-top-badge-outside" />}
      <div className={`card-img-wrapper ${switch2 ? "no-border-radius" : ""}`}>
        <CoverImage image={image} onImageError={onImageError} lazy={lazy} backdrop={backdrop} />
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
          {discount ? (
            <>
              <Badge pill bg="danger">-{discount}</Badge>{" "}
            </>
          ) : null}
          {children}{" "}
          {lowTag && <Badge bg={lowTag.bg} className={lowTag.className}>{lowTag.label}</Badge>}
        </Card.Text>
      </Card.Body>
    </Card>
  );
}
