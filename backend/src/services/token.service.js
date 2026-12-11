const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { getEnv } = require("../config/env");

const REFRESH_COOKIE_NAME = "sprintgrid_refresh_token";

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const parseDurationMs = (durationStr = "7d") => {
  const match = /^(\d+)([smhd])$/.exec(String(durationStr).trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
};

const signAccessToken = (user) => {
  const env = getEnv();
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      type: "access",
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
};

const signRefreshToken = (user, family = crypto.randomUUID()) => {
  const env = getEnv();
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      family,
      jti,
      type: "refresh",
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
  return {
    token,
    tokenHash: hashToken(token),
    family,
    expiresAt: new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN)),
  };
};

const verifyRefreshToken = (token) => {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (decoded.type !== "refresh") {
    throw new Error("Invalid refresh token type");
  }
  return decoded;
};

const getRefreshCookieOptions = () => {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: parseDurationMs(env.JWT_REFRESH_EXPIRES_IN),
  };
};

const setRefreshCookie = (res, refreshToken) => {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
};

const clearRefreshCookie = (res) => {
  const { maxAge, ...clearOpts } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
};

module.exports = {
  REFRESH_COOKIE_NAME,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
};
