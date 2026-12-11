const crypto = require("crypto");
const pinoHttp = require("pino-http");
const { logger } = require("../config/logger");

const requestIdMiddleware = (req, res, next) => {
  const incomingId = req.headers["x-request-id"];
  const requestId =
    typeof incomingId === "string" && incomingId.trim()
      ? incomingId.trim().slice(0, 128)
      : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-ID", requestId);
  next();
};

const httpLogger = pinoHttp({
  logger,
  genReqId: (req) => req.requestId,
  customProps: (req) => ({
    requestId: req.requestId,
    userId: req.user?._id?.toString(),
    workspaceId: req.workspace?._id?.toString(),
  }),
  autoLogging: {
    ignore: (req) => req.url === "/health",
  },
});

module.exports = { requestIdMiddleware, httpLogger };
