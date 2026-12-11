const { logger } = require("../config/logger");
const { ApiError } = require("../utils/ApiError");

const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";
  let details = err.details || null;

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Database validation failed";
    details = Object.fromEntries(
      Object.entries(err.errors || {}).map(([k, v]) => [k, v.message])
    );
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.name === "VersionError") {
    statusCode = 409;
    message = "Conflict: task was modified by another user. Please refresh and retry.";
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    message = `Duplicate value for ${fields.join(", ") || "unique field"}`;
  }

  if (statusCode >= 500) {
    logger.error(
      { err, requestId: req.requestId, path: req.originalUrl, method: req.method },
      "Unhandled server error"
    );
    if (process.env.NODE_ENV === "production") {
      message = "Internal Server Error";
      details = null;
    }
  }

  res.status(statusCode).json({
    message,
    ...(details ? { details } : {}),
    requestId: req.requestId,
  });
};

module.exports = { notFoundHandler, errorHandler };
