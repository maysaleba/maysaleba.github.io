import React from "react";
import { Badge, Card } from "react-bootstrap";
import CoverImage from "./CoverImage";
import Switch2Badge from "./features/gameDetails/Switch2Badge";
import { Icon } from "@iconify/react";
import "./Cards.css";

const LOW_TAGS = {
  new_low: { label: "New Low", shortLabel: "NL", title: "New Low", bg: "", className: "low-tag-new" },
  matches_low: { label: "Matches Low", shortLabel: "ML", title: "Matches Low", bg: "", className: "low-tag-subtle" },
};

// Metacritic-style score tones: 75+ positive (green), 50-74 mixed (yellow),
// below 50 negative (red).
export function metacriticTone(score) {
  const value = Number(score);
  if (value >= 75) return "positive";
  if (value >= 50) return "mixed";
  return "negative";
}

// Brand mark + numeric score, shared by the cards and the details title row.
export function MetacriticScore({ score, label, href }) {
  const scoreValue = Number(score);
  if (!Number.isFinite(scoreValue) || scoreValue <= 0) return null;
  const className = `metacritic-score metacritic-score-${metacriticTone(scoreValue)}`;
  const content = (
    <>
      <Icon icon="simple-icons:metacritic" width="1em" height="1em" aria-hidden="true" />
      {scoreValue}
    </>
  );
  if (href) {
    return (
      <a className={className} href={href} target="_blank" rel="noopener noreferrer" title={label} aria-label={label}>
        {content}
      </a>
    );
  }
  return (
    <span className={className} title={label} aria-label={label}>
      {content}
    </span>
  );
}

export default function DealCard({ image, onImageError, lazy, backdrop = true, placeholder = true, title, score, scoreLabel, badge, overlay, discount, switch2, lowStatus, compactTags = false, meta, children }) {
  const lowTag = LOW_TAGS[lowStatus];
  return (
    <Card className={`border-0 ${switch2 ? "switch2-card" : ""}`}>
      {switch2 && <Switch2Badge className="platform-top-badge-outside" />}
      <div className={`card-img-wrapper ${switch2 ? "no-border-radius" : ""}`}>
        <CoverImage image={image} onImageError={onImageError} lazy={lazy} backdrop={backdrop} placeholder={placeholder} />
        <Card.ImgOverlay>
          {badge}
        </Card.ImgOverlay>
        {overlay}
      </div>
      <Card.Body>
        <div className="card-meta-row">
          <MetacriticScore score={score} label={scoreLabel} />
          {meta && <span className="card-meta-sale">{meta}</span>}
        </div>
        <Card.Title className="card-title">{title}</Card.Title>
        <Card.Text className="card-text">
          {discount ? <Badge pill bg="danger">-{discount}</Badge> : null}
          {children}
          {lowTag && (
            <Badge bg={lowTag.bg} className={lowTag.className} title={lowTag.title}>
              {compactTags ? lowTag.shortLabel : lowTag.label}
            </Badge>
          )}
        </Card.Text>
      </Card.Body>
    </Card>
  );
}
