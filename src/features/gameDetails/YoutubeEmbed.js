import React from "react";

const YoutubeEmbed = ({ embedId, platform }) => {
  const secureUrl = String(embedId || "").replace("http://", "https://");

  if (platform === "Playstation") {
    return (
      <div className="video-responsive">
        <iframe
          width="853"
          height="480"
          src={secureUrl}
          frameBorder="0"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          title="Embedded youtube"
        />
      </div>
    );
  }

  const videoId = secureUrl.split("=", 2)[1];
  return (
    <div className="video-responsive">
      <iframe
        width="853"
        height="480"
        src={`https://www.youtube.com/embed/${videoId || ""}`}
        frameBorder="0"
        allow="accelerometer; clipboard-write; autoplay; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        title="Embedded youtube"
      />
    </div>
  );
};

export default YoutubeEmbed;
