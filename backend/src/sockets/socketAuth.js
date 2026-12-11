const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getEnv } = require("../config/env");

const socketAuth = async (socket, next) => {
  try {
    let token =
      socket.handshake?.auth?.token ||
      socket.handshake?.headers?.authorization ||
      "";

    if (!token || typeof token !== "string") {
      return next(new Error("Unauthorized: token required"));
    }

    if (token.startsWith("Bearer ")) {
      token = token.slice(7).trim();
    }

    const env = getEnv();
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (decoded.type !== "access") {
      return next(new Error("Unauthorized: invalid token type"));
    }

    const user = await User.findById(decoded.sub).select(
      "_id name email username avatarUrl isActive"
    );
    if (!user || !user.isActive) {
      return next(new Error("Unauthorized: user not found or inactive"));
    }

    const userPayload = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl || null,
    };

    socket.user = userPayload;
    socket.data.user = userPayload;
    next();
  } catch (err) {
    next(new Error("Unauthorized: invalid or expired token"));
  }
};

module.exports = { socketAuth };
