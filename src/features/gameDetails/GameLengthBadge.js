import React from "react";
import { Card, Col, Row } from "react-bootstrap";
import { Link } from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import download from "../../download.gif";

const TimeCell = ({ className, label, value }) => {
  const validValue = Number.isFinite(Number(value)) && Number(value) > 0;

  return (
    <Col className={`${className} hltb-cell`}>
      <div
        style={{
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={{ borderBottom: "1px solid #fff", fontSize: 12 }}>
          {label}
        </span>
        <span style={{ fontWeight: "bold", fontSize: 22 }}>
          {validValue ? `${value}h` : "-"}
        </span>
      </div>
    </Col>
  );
};

export default function GameLengthBadge({ game }) {
  const times = [game?.MainStory, game?.MainExtra, game?.Completionist];
  if (!times.some((time) => Number.isFinite(Number(time)) && Number(time) > 0)) {
    return null;
  }

  const hltbPath = String(game?.LowestPrice || "").trim();

  return (
    <Link
      className="content-link-static"
      underline="none"
      color="black"
      href={hltbPath ? `https://howlongtobeat.com${hltbPath}` : "https://howlongtobeat.com"}
      target="_blank"
      rel="noreferrer"
    >
      <Card.Header className="content-header">
        HOW LONG TO BEAT
        <img style={{ paddingRight: "5px" }} src={download} alt="HowLongToBeat" />
        <AccessTimeIcon />
      </Card.Header>
      <Card.Body style={{ fontSize: 14, margin: "auto" }}>
        <div style={{ columnRule: "4px double #ff00ff" }}>
          <Row xs={3} sm={3}>
            <TimeCell className="hltb-main" label="MAIN STORY" value={game.MainStory} />
            <TimeCell className="hltb-extra" label="MS+EXTRA" value={game.MainExtra} />
            <TimeCell className="hltb-complete" label="COMPLETE" value={game.Completionist} />
          </Row>
        </div>
      </Card.Body>
    </Link>
  );
}
