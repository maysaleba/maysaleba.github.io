import React from "react";
import { Helmet } from "react-helmet";
import { hasActiveDeal } from "../../utils/dealStatus";

export default function GameSeo({ game }) {
  const title = `${game.Title} on ${game.platform} - May Sale Ba?`;
  const description = hasActiveDeal(game)
    ? `Compare and find the cheapest price to buy ${game.Title} for the ${game.platform} in Philippine Peso`
    : `${game.Title} for the ${game.platform} is not on sale right now. See game details, screenshots, and current ${game.platform} deals in the Philippines.`;

  return (
    <Helmet>
      <meta charSet="utf-8" />
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={`https://maysaleba.com/games/${game.Slug}`} />
      <meta property="og:image" content={game.Image} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={`https://maysaleba.com/games/${game.Slug}`} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
    </Helmet>
  );
}
