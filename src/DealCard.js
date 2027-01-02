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

export default function DealCard({
  image,
  onImageError,
  lazy,
  backdrop = true,
  placeholder = true,
  title,
  score,
  scoreLabel,
  badge,
  overlay,
  discount,
  switch2,
  lowStatus,
  compactTags = false,
  coverScore = false,
  inlineMeta = false,
  meta,
  children,
}) {
  const lowTag = LOW_TAGS[lowStatus];
  const scoreValue = Number(score);
  const hasScore = Number.isFinite(scoreValue) && scoreValue > 0;
  const scoreNode = <MetacriticScore score={score} label={scoreLabel} />;
  const metaNode = meta && <span className="card-meta-sale">{meta}</span>;
  // Home rows reserve the metadata line even when empty (so titles line up).
  // List cards put the score on the cover and the countdown in the price row,
  // so they drop the metadata row entirely when nothing stays in it.
  const scoreInRow = !coverScore && hasScore;
  const metaInRow = !inlineMeta && Boolean(meta);
  const showMetaRow = (!coverScore && !inlineMeta) || scoreInRow || metaInRow;
  return (
    <Card className={`border-0 ${switch2 ? "switch2-card" : ""}`}>
      {switch2 && <Switch2Badge className="platform-top-badge-outside" />}
      <div className={`card-img-wrapper ${switch2 ? "no-border-radius" : ""}`}>
        <CoverImage image={image} onImageError={onImageError} lazy={lazy} backdrop={backdrop} placeholder={placeholder} />
        <Card.ImgOverlay>
          {badge}
        </Card.ImgOverlay>
        {overlay}
        {coverScore && <span className="card-score-overlay">{scoreNode}</span>}
      </div>
      <Card.Body>
        {showMetaRow && (
          <div className="card-meta-row">
            {scoreInRow && scoreNode}
            {metaInRow && metaNode}
          </div>
        )}
        <Card.Title className="card-title">{title}</Card.Title>
        <Card.Text className="card-text">
          {discount ? <Badge pill bg="danger">-{discount}</Badge> : null}
          {children}
          {inlineMeta && metaNode}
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
