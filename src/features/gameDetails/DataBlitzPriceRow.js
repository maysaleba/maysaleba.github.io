import React from "react";
import { getDatablitzAvailabilityTone, useDatablitzEntry } from "./datablitz";

export default function DataBlitzPriceRow({ slug }) {
  const { entry } = useDatablitzEntry(slug);
  if (!entry) return null;

  const availabilityText = entry.availability || "Physical";
  const availabilityTone = getDatablitzAvailabilityTone(availabilityText);

  return (
    <tr className="item-table-best datablitz-row">
      <td className="version">
        <span className="blank-medal-logo">
          <div style={{ marginLeft: "10px" }} className="datablitz-label-stack">
            <div className="datablitz-physical-label">Physical</div>
            <div className="dbregion-logo">DataBlitz</div>
            <div className="region-subprice datablitz-availability-under">
              <span className={`datablitz-availability-dot ${availabilityTone}`} aria-hidden="true" />
              <span className="datablitz-availability-text">{availabilityText}</span>
            </div>
          </div>
        </span>
      </td>
      <td className="version" />
      <td className="version">
        <a href={entry.url} target="_blank" rel="noreferrer">
          <div className="btn btn-block btn-secondary datablitz-retailer-card">
            <div className="price-container-in">
              <span className="price">₱{Number(entry.pricePhp).toFixed(0)}</span>
              <div className="placeholder-logo" style={{ width: "27px", height: "20px" }} />
            </div>
          </div>
        </a>
      </td>
    </tr>
  );
}
