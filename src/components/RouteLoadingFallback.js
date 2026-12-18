import React from "react";
import "./LoadingSpinner.css";

export default function RouteLoadingFallback({ label = "Loading page" }) {
  return (
    <div className="route-loading" role="status" aria-label={label}>
      <span className="loading-spinner" aria-hidden="true" />
    </div>
  );
}
