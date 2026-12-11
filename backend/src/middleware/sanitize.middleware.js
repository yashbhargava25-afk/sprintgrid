const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const rateLimit = require("express-rate-limit");

const securityHeaders = () =>
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });

// Express 5 exposes req.query as a read-only getter; sanitize in-place safely.
const sanitizeInput = () => (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    mongoSanitize.sanitize(req.body);
  }
  if (req.params && typeof req.params === "object") {
    mongoSanitize.sanitize(req.params);
  }
  if (req.query && typeof req.query === "object") {
    mongoSanitize.sanitize(req.query);
  }
  next();
};

const isTest = () => process.env.NODE_ENV === "test";

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTest() ? 1000 : 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later.",
  },
});

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTest() ? 5000 : 500),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many requests. Please slow down.",
  },
});

const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTest() ? 1000 : 20),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many upload requests. Please try again later.",
  },
});

module.exports = {
  securityHeaders,
  sanitizeInput,
  authRateLimiter,
  apiRateLimiter,
  uploadRateLimiter,
};
