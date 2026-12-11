const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { getEnv } = require("../config/env");

const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Authorization token missing");
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, "Authorization token missing");
  }

  let decoded;
  try {
    const env = getEnv();
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch (err) {
    throw new ApiError(401, "Access token is invalid or expired");
  }

  if (decoded.type !== "access") {
    throw new ApiError(401, "Invalid token type");
  }

  const user = await User.findById(decoded.sub).select("-passwordHash -refreshTokens");
  if (!user || !user.isActive) {
    throw new ApiError(401, "User account not found or inactive");
  }

  req.user = user;
  next();
});

module.exports = { protect };
