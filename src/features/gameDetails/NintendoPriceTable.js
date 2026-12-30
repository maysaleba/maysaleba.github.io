import React, { useState } from "react";
import { Box, Modal, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

function CountryInfo({ name, price, currency, className, free }) {
  const formattedPrice = free ? "Free" : price ? Number(price).toLocaleString() : null;
  return (
    <div style={{ marginLeft: "10px" }} className={className}>
      {name}
      {formattedPrice && currency && <><br /><div className="region-subprice">{free ? formattedPrice : `${currency} ${formattedPrice}`}</div></>}
    </div>
  );
}

export default function NintendoPriceTable({
  entries,
  countryData,
  countryURLs,
  noGiftCardRegions,
  getModalText,
  title,
  phpCeil,
  originalPrice,
  originalPrices,
  enebaLogo,
  unavailableLogo,
  modalStyle,
  modalBackdropStyle,
  infoTax,
  physicalRow,
  free = false,
}) {
  const [open, setOpen] = useState(false);
  const [modalText, setModalText] = useState("");
  const [modalCountry, setModalCountry] = useState("");
  const [expanded, setExpanded] = useState(false);
  const topEntries = entries.filter(([country]) => !noGiftCardRegions.has(country));
  const hasToggle = entries.length > Math.min(topEntries.length, 3);
  const visibleEntries = expanded || !hasToggle ? entries : topEntries.slice(0, 3);
  const top3 = topEntries.slice(0, 3).map(([country]) => country);

  const handleOpen = (event, country) => {
    event.preventDefault();
    setModalCountry(country);
    setModalText(getModalText(country));
    setOpen(true);
  };

  return (
    <div className="price-container" style={{ margin: "auto", paddingTop: 10 }}>
      {infoTax}
      <table className="table table-align-middle item-price-table">
        <tbody>
          {visibleEntries.map(([country, price]) => {
            const rank = top3.indexOf(country);
            const logoClass = rank === 0 ? "gold-medal-logo" : rank === 1 ? "silver-medal-logo" : rank === 2 ? "bronze-medal-logo" : "blank-medal-logo";
            const countryInfo = countryData[country];
            if (!countryInfo) return null;
            const countryUrl = countryURLs[country];
            const hasOriginalPrices = Boolean(originalPrices && typeof originalPrices === "object");
            const rowOriginal = hasOriginalPrices ? originalPrices[country] : originalPrice;
            const showOriginal = rowOriginal != null && rowOriginal !== "";

            return (
              <tr className="item-table-best" key={country}>
                <td className="version"><span className={logoClass}><CountryInfo {...countryInfo} free={free} /></span></td>
                <td className="version"></td>
                <td className="version">
                  <div role="button" tabIndex={0} className="region-price-action" onClick={(event) => handleOpen(event, country)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") handleOpen(event, country); }}>
                    <div className="btn btn-block btn-secondary">
                      <div className="price-container-in">
                        <span className="price">
                          {free ? "Free" : phpCeil(price)}
                          {showOriginal && (
                            <span className="ml-2 badge badge-danger"><strike>{rowOriginal}</strike></span>
                          )}
                        </span>
                        {countryUrl ? (
                          <a href={countryUrl} target="_blank" rel="noreferrer" className="no-style-link" onClick={(event) => event.stopPropagation()}>
                            <img src={enebaLogo} className="seagm-logo" alt="Eneba" style={{ width: "17px", height: "17px" }} />
                          </a>
                        ) : noGiftCardRegions.has(country) ? (
                          <img src={unavailableLogo} className="seagm-logo" style={{ width: "17px", height: "17px" }} alt="Gift card unavailable" />
                        ) : (
                          <div className="placeholder-logo" style={{ width: "27px", height: "20px" }}></div>
                        )}
                      </div>
                    </div>
                  </div>
                  <Modal open={open} onClose={() => setOpen(false)} aria-labelledby="modal-modal-title" aria-describedby="modal-modal-description" BackdropProps={{ style: modalBackdropStyle }}>
                    <Box sx={modalStyle}>
                      <CloseIcon onClick={() => setOpen(false)} className="modal-close-icon" />
                      <Typography id="modal-modal-title" variant="h6" component="h2" sx={{ fontSize: { xs: "1rem", sm: "1.4rem" } }}>How to buy {title} in {modalCountry}</Typography>
                      <Typography id="modal-modal-description" sx={{ mt: 2, fontSize: { xs: "0.8rem", sm: "1rem" } }} dangerouslySetInnerHTML={{ __html: modalText }} />
                    </Box>
                  </Modal>
                </td>
              </tr>
            );
          })}
          {physicalRow}
          {hasToggle && <tr className="item-table-best"><td colSpan={3} className="text-center region-toggle-row"><button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className="show-regions-link"><u>{expanded ? "Show Top 3" : `Show All ${entries.length}`} Regions</u></button></td></tr>}
        </tbody>
      </table>
    </div>
  );
}
