const pino = require("pino");

const level =
  process.env.NODE_ENV === "test"
    ? "silent"
    : process.env.LOG_LEVEL || "info";

const logger = pino({
  level,
  base: {
    service: "sprintgrid-api",
    env: process.env.NODE_ENV || "development",
  },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "passwordHash",
      "refreshToken",
      "token",
    ],
    censor: "[REDACTED]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

module.exports = { logger };
