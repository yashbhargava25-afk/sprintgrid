const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const { getCorsOptions } = require("./config/cors");
const {
  securityHeaders,
  sanitizeInput,
  apiRateLimiter,
} = require("./middleware/sanitize.middleware");
const {
  requestIdMiddleware,
  httpLogger,
} = require("./middleware/requestId.middleware");
const { notFoundHandler, errorHandler } = require("./middleware/error.middleware");
const { healthCheck } = require("./controllers/health.controller");
const { getImage } = require("./controllers/image.controller");
const apiV1Routes = require("./routes");

const createApp = () => {
  const app = express();

  app.set("trust proxy", 1);

  app.use(requestIdMiddleware);
  app.use(httpLogger);
  app.use(securityHeaders());
  app.use(cors(getCorsOptions()));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(sanitizeInput());

  app.get("/", (req, res) => {
    res.json({
      name: "SprintGrid API",
      version: "2.0.0",
      status: "running",
      requestId: req.requestId,
    });
  });

  app.get("/health", healthCheck);

  app.use("/api/v1", apiRateLimiter, apiV1Routes);

  app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));
  app.get("/uploads/:id", getImage);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = { createApp };
