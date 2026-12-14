// Safe error handling: details go to server logs, never to the browser.
function notFound(_req, res) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Not found." } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: { code: "BAD_JSON", message: "Invalid request." } });
  }
  console.error("Unhandled error:", err.name, err.message);
  res.status(500).json({ error: { code: "SERVER_ERROR", message: "Something went wrong. Please try again." } });
}

module.exports = { notFound, errorHandler };
