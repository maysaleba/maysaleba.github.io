import React from "react";
import { formatGameDate } from "./dateFormatting";

export default function SaleEndLabel({ value }) {
  return (
    <span style={{ fontSize: "0.75rem" }}>
      SALE ENDS: {formatGameDate(value).toUpperCase()}
    </span>
  );
}
