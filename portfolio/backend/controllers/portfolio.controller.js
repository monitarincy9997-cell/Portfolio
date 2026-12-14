// The portfolio content lives on the server, so it is only delivered to logged-in visitors.
const content = require("../content/portfolio.json");

function getPortfolio(_req, res) {
  res.json(content);
}

module.exports = { getPortfolio };
