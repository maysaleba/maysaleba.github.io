export const PLAYSTATION_GIFT_CARD_URLS = {
  ID: "https://www.eneba.com/psn-playstation-network-card-100000-idr-id-psn-key-indonesia?af_id=maysaleba&currency=PHP&region=global",
  IN: "https://www.eneba.com/psn-playstation-network-card-rs-1000-in-psn-key-india?af_id=maysaleba&currency=PHP&region=global",
  SG: "https://www.eneba.com/psn-playstation-network-card-15-sgd-sgp-psn-key-singapore?af_id=maysaleba&currency=PHP&region=global",
  TR: "https://www.eneba.com/psn-playstation-network-card-200-try-tr-psn-key-turkey?af_id=maysaleba&currency=PHP&region=global",
  US: "https://www.eneba.com/psn-playstation-network-card-1-usd-usa-psn-key-united-states?af_id=maysaleba&currency=PHP&region=global",
  HK: "https://www.eneba.com/psn-playstation-network-card-20-hkd-psn-key-hong-kong?af_id=maysaleba&currency=PHP&region=global",
};

export function getPlaystationPurchaseInstructions(row) {
  const giftCardUrl = row.giftCardUrl || PLAYSTATION_GIFT_CARD_URLS[row.code] || "";

  return `
    <ol>
      <li>Open the <a href="${row.url}" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">${row.name} PlayStation Store page</a> for this game.</li>
      <li>You can create or switch to a PlayStation account set to <b>${row.name}</b>.</li>
      <li>Add funds using a <b>PlayStation Network gift card</b> for <b>${row.name}</b>.</li>
      ${giftCardUrl ? `<ul><li><a href="${giftCardUrl}" target="_blank" rel="noreferrer" style="color: #fc430a; font-weight: bold;">Buy ${row.name} PSN card on Eneba</a></li></ul>` : ""}
      <li>Once funds are added, purchase the game from the PlayStation Store.</li>
    </ol>
  `;
}
