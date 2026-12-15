import React, { useState } from "react";
import { Box, Modal, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

export default function PlaystationPriceTable({ rows, title, phpCeil, getModalText, enebaLogo, modalStyle, modalBackdropStyle, physicalRow }) {
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState(false);
  const [modalText, setModalText] = useState("");
  const [modalRegion, setModalRegion] = useState("");
  const hasToggle = rows.length > 3;
  const visibleRows = expanded || !hasToggle ? rows : rows.slice(0, 3);

  const handleOpen = (event, row) => {
    event.preventDefault();
    setModalRegion(row.name);
    setModalText(getModalText(row));
    setOpen(true);
  };

  return (
    <div className="price-container" style={{ margin: "auto", paddingTop: 10 }}>
      <table className="table table-align-middle item-price-table">
        <tbody>
          {visibleRows.map((row, index) => {
            const medalClass = index === 0 ? "gold-medal-logo" : index === 1 ? "silver-medal-logo" : index === 2 ? "bronze-medal-logo" : "blank-medal-logo";
            return (
              <tr className="item-table-best" key={row.code}>
                <td className="version">
                  <span className={medalClass}>
                    <div style={{ marginLeft: "10px" }} className={row.className}>
                      {row.name}<br />
                      <div className="region-subprice">{row.currency} {Number(row.sale).toLocaleString()}</div>
                    </div>
                  </span>
                </td>
                <td className="version"></td>
                <td className="version">
                  <div role="button" tabIndex={0} onClick={(event) => handleOpen(event, row)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") handleOpen(event, row); }} className="region-price-action">
                    <div className="btn btn-block btn-secondary">
                      <div className="price-container-in">
                        <span className="price">
                          {phpCeil(row.salePhp)}
                          {Number.isFinite(row.originalPhp) && row.originalPhp > 0 && (
                            <span className="ml-2 badge badge-danger"><strike>{phpCeil(row.originalPhp)}</strike></span>
                          )}
                        </span>
                        {row.giftCardUrl ? (
                          <a href={row.giftCardUrl} target="_blank" rel="noreferrer" className="no-style-link" onClick={(event) => event.stopPropagation()}>
                            <img src={enebaLogo} alt="Eneba" className="seagm-logo" style={{ width: "17px", height: "17px" }} />
                          </a>
                        ) : <div className="placeholder-logo" style={{ width: "27px", height: "20px" }}></div>}
                      </div>
                    </div>
                  </div>
                  <Modal open={open} onClose={() => setOpen(false)} aria-labelledby="ps-modal-title" aria-describedby="ps-modal-description" BackdropProps={{ style: modalBackdropStyle }}>
                    <Box sx={modalStyle}>
                      <CloseIcon onClick={() => setOpen(false)} className="modal-close-icon" />
                      <Typography id="ps-modal-title" variant="h6" component="h2" sx={{ fontSize: { xs: "1rem", sm: "1.4rem" } }}>How to buy {title} in {modalRegion}</Typography>
                      <Typography id="ps-modal-description" sx={{ mt: 2, fontSize: { xs: "0.8rem", sm: "1rem" } }} dangerouslySetInnerHTML={{ __html: modalText }} />
                    </Box>
                  </Modal>
                </td>
              </tr>
            );
          })}
          {physicalRow}
          {hasToggle && (
            <tr className="item-table-best">
              <td colSpan={3} className="text-center region-toggle-row">
                <button type="button" onClick={() => setExpanded((value) => !value)} className="show-regions-link">
                  <u>{expanded ? "Show Top 3" : `Show All ${rows.length}`} Regions</u>
                </button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
