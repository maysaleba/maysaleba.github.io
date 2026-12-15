import React from "react";
import { Helmet } from "react-helmet";

export default function GameSeo({ game }) {
  const title = `${game.Title} on ${game.platform} - May Sale Ba?`;
  const description = `Compare and find the cheapest price to buy ${game.Title} for the ${game.platform} in Philippine Peso`;

  return (
    <Helmet>
      <meta charSet="utf-8" />
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:image" content={game.Image} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={game.URL} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
    </Helmet>
  );
}
