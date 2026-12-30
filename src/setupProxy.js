const path = require("path");

// CRA loads this middleware only for npm start. Never expose the SQLite directory.
module.exports = function setupProxy(app) {
  const steamRoot = path.resolve(__dirname, "../../steam-catalog/output/steam-data");
  app.get(/\/steam-data\/(first|catalog|home|meta|lows|popular-\d+|new-discounts-\d+|\d{1,3})\.json\.gz$/, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(req.params[0] + ".json.gz", { root: steamRoot });
  });

  const switchRoot = path.resolve(__dirname, "../../switch-catalog/output/switch-data");
  app.get(/\/switch-data\/(first|catalog-all|catalog|home|status|meta|(?:switch2-)?(?:popular(?:-all)?|new-discounts)-\d+|home-(?:trending|new-discounts|latest-switch|latest-switch2)-\d+|\d{1,3})\.json\.gz$/, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(req.params[0] + ".json.gz", { root: switchRoot });
  });
};
