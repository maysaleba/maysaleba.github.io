import React from "react";
import styled from "styled-components";

const BackgroundContainer = styled.div`
  --blur-radius: 20px;
  position: absolute;
  width: 100%;
  height: 60vh;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;

  background: var(--hero-bg);

  z-index: -1;

  &:before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 34%;
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.52) 0%,
      rgba(0, 0, 0, 0.34) 42%,
      rgba(0, 0, 0, 0) 100%
    );
    pointer-events: none;
  }

  :root.dark-mode &:before {
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.22) 0%,
      rgba(0, 0, 0, 0.12) 42%,
      rgba(0, 0, 0, 0) 100%
    );
  }

  &:after {
    --color-background--rgb: var(--hero-gradient-rgb);

    content: "";
    position: absolute;
    height: 50%;
    left: 0;
    right: 0;
    bottom: 0;

    background: linear-gradient(
      0deg,
      rgba(var(--color-background--rgb), 1) 0,
      rgba(var(--color-background--rgb), 0.987) 8.1%,
      rgba(var(--color-background--rgb), 0.951) 15.5%,
      rgba(var(--color-background--rgb), 0.896) 22.5%,
      rgba(var(--color-background--rgb), 0.825) 29%,
      rgba(var(--color-background--rgb), 0.741) 35.3%,
      rgba(var(--color-background--rgb), 0.648) 41.2%,
      rgba(var(--color-background--rgb), 0.55) 47.1%,
      rgba(var(--color-background--rgb), 0.45) 52.9%,
      rgba(var(--color-background--rgb), 0.352) 58.8%,
      rgba(var(--color-background--rgb), 0.259) 64.7%,
      rgba(var(--color-background--rgb), 0.175) 71%,
      rgba(var(--color-background--rgb), 0.104) 77.5%,
      rgba(var(--color-background--rgb), 0.049) 84.5%,
      rgba(var(--color-background--rgb), 0.013) 91.9%,
      rgba(var(--color-background--rgb), 0)
    );
  }
`;

const Background = styled.div`
  --blur-radius: 20px;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  margin: calc(var(--blur-radius) * -1) calc(var(--blur-radius) * -1);
  background-size: cover;
  background-position: 50%;
  mix-blend-mode: var(--hero-blend);
  filter: blur(var(--blur-radius));
`;

export default function GameBackground({ image }) {
  if (!image) return null;
  return (
    <BackgroundContainer aria-hidden="true">
      <Background className="game-detail-background" style={{ backgroundImage: `url("${image}")` }} />
    </BackgroundContainer>
  );
}
