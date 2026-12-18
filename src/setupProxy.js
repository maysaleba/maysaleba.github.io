const path = require("path");

// CRA loads this middleware only for npm start. Never expose the SQLite directory.
module.exports = function setupProxy(app) {
  const root = path.resolve(__dirname, "../../steam-catalog/output/steam-data");
  app.get(/\/steam-data\/(first|catalog|\d{1,3})\.json\.gz$/, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(req.params[0] + ".json.gz", { root });
  });
};
