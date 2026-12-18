import React from "react";
import { Card, Col, Row } from "react-bootstrap";
import { formatGameDate } from "./dateFormatting";

function PlatformLabels({ game }) {
  if (game.platform === "Steam") return <span className="platform-pill">Steam</span>;
  if (game.Slug?.includes("-switch-2")) return <span className="platform-pill">Nintendo Switch 2</span>;
  if (game.Slug?.includes("-switch")) return <span className="platform-pill">Nintendo Switch</span>;

  return (
    <>
      {String(game.IsPS5) === "1" && <span className="platform-pill">Playstation 5</span>}
      {String(game.IsPS4) === "1" && <span className="platform-pill">Playstation 4</span>}
      {String(game.IsPS4) !== "1" && String(game.IsPS5) !== "1" && <span className="platform-pill">UNKNOWN</span>}
    </>
  );
}

export default function GameInformation({ game }) {
  return (
    <>
      <Card.Header className="content-header">INFORMATION</Card.Header>
      <Card.Body style={{ fontSize: 14 }}>
        <Row xs={1} sm={2}>
          {game.Publisher && game.Publisher.trim() !== "" && game.Publisher !== "Unknown" && (
            <Col className="game-info-col"><span className="game-info-label">Publisher:</span> {game.Publisher}</Col>
          )}
          {game.ReleaseDate !== "0000-00-00" && formatGameDate(game.ReleaseDate) !== "Nov 30, 1899" && (
            <Col className="game-info-col"><span className="game-info-label">Release Date:</span> {game.platform === "Steam" ? game.ReleaseDate : formatGameDate(game.ReleaseDate)}</Col>
          )}
        </Row>
        <Row xs={1} sm={2}>
          <Col className="game-info-col"><span className="game-info-label">Platform: </span><PlatformLabels game={game} /></Col>
          {game.platform === "Steam" ? (
            <Col className="game-info-col"><span className="game-info-label">Steam reviews: </span>
              {game.review_count ? `${game.review_percent}% positive (${game.review_count.toLocaleString("en-PH")})` : "No reviews"}
            </Col>
          ) : (
            <Col className="game-info-col"><span className="game-info-label">Sale Started: </span>{formatGameDate(game.SaleStarted)}</Col>
          )}
        </Row>
        <Row xs={1} sm={2}>
          <Col className="game-info-col"><span className="game-info-label">Genre:</span> {(game.genre || game.Genre || "").replaceAll(",", ", ")}</Col>
          <Col style={{ paddingBottom: 10 }} />
        </Row>
      </Card.Body>
    </>
  );
}
