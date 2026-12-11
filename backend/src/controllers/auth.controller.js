const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Workspace = require("../models/Workspace");
const Project = require("../models/Project");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { WORKSPACE_ROLES } = require("../utils/constants");
const {
  REFRESH_COOKIE_NAME,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
} = require("../services/token.service");

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  username: user.username,
  avatarUrl: user.avatarUrl || null,
  createdAt: user.createdAt,
});

const issueAuthTokens = async (user, req, res, family) => {
  const accessToken = signAccessToken(user);
  const refresh = signRefreshToken(user, family);

  // Prune expired or excessive tokens (keep last 10 sessions)
  const now = new Date();
  user.refreshTokens = (user.refreshTokens || [])
    .filter((t) => t.expiresAt > now && !t.revokedAt)
    .slice(-9);

  user.refreshTokens.push({
    tokenHash: refresh.tokenHash,
    family: refresh.family,
    expiresAt: refresh.expiresAt,
    createdByIp: req.ip,
  });
  await user.save();

  setRefreshCookie(res, refresh.token);
  return { accessToken, refreshToken: refresh.token };
};

const makeUniqueSlug = (base) => {
  const clean = String(base || "workspace")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${clean || "workspace"}-${suffix}`;
};

const register = asyncHandler(async (req, res) => {
  const { name, email, password, avatarUrl, workspaceName } = req.body;

  const exists = await User.findOne({ email });
  if (exists) {
    throw new ApiError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email,
    passwordHash,
    avatarUrl: avatarUrl || null,
  });

  // Create default workspace & starter project for immediate onboarding
  const wsTitle = workspaceName || `${name.split(" ")[0]}'s Workspace`;
  const workspace = await Workspace.create({
    name: wsTitle,
    slug: makeUniqueSlug(wsTitle),
    description: "Default team workspace",
    ownerId: user._id,
    members: [{ userId: user._id, role: WORKSPACE_ROLES.OWNER }],
  });

  await Project.create({
    workspaceId: workspace._id,
    name: "Core Sprint",
    key: "CORE",
    description: "Default project board",
    color: "#2563EB",
    createdBy: user._id,
  });

  const { accessToken } = await issueAuthTokens(user, req, res);

  res.status(201).json({
    user: sanitizeUser(user),
    accessToken,
    defaultWorkspaceId: workspace._id,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+passwordHash +refreshTokens");
  if (!user || !user.isActive) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, "Invalid email or password");
  }

  const { accessToken } = await issueAuthTokens(user, req, res);

  res.json({
    user: sanitizeUser(user),
    accessToken,
  });
});

const refresh = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!incomingToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch (err) {
    clearRefreshCookie(res);
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const user = await User.findById(decoded.sub).select("+refreshTokens");
  if (!user || !user.isActive) {
    clearRefreshCookie(res);
    throw new ApiError(401, "User not found");
  }

  const incomingHash = hashToken(incomingToken);
  const storedEntry = user.refreshTokens.find((t) => t.tokenHash === incomingHash);

  // Reuse detection: if token is missing or already revoked, revoke entire family
  if (!storedEntry || storedEntry.revokedAt) {
    user.refreshTokens = user.refreshTokens.map((t) =>
      t.family === decoded.family ? { ...t.toObject(), revokedAt: new Date() } : t
    );
    await user.save();
    clearRefreshCookie(res);
    throw new ApiError(401, "Refresh token reuse detected. Session revoked.");
  }

  if (storedEntry.expiresAt <= new Date()) {
    storedEntry.revokedAt = new Date();
    await user.save();
    clearRefreshCookie(res);
    throw new ApiError(401, "Refresh token expired");
  }

  // Rotate token within same family
  const nextRefresh = signRefreshToken(user, decoded.family);
  storedEntry.revokedAt = new Date();
  storedEntry.replacedByHash = nextRefresh.tokenHash;

  user.refreshTokens.push({
    tokenHash: nextRefresh.tokenHash,
    family: nextRefresh.family,
    expiresAt: nextRefresh.expiresAt,
    createdByIp: req.ip,
  });

  // Clean up very old revoked tokens
  const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
  user.refreshTokens = user.refreshTokens.filter(
    (t) => !t.revokedAt || new Date(t.revokedAt).getTime() > cutoff
  );

  await user.save();
  setRefreshCookie(res, nextRefresh.token);

  const accessToken = signAccessToken(user);
  res.json({
    user: sanitizeUser(user),
    accessToken,
  });
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (incomingToken) {
    try {
      const decoded = verifyRefreshToken(incomingToken);
      const user = await User.findById(decoded.sub).select("+refreshTokens");
      if (user) {
        const incomingHash = hashToken(incomingToken);
        user.refreshTokens.forEach((t) => {
          if (t.tokenHash === incomingHash || t.family === decoded.family) {
            t.revokedAt = new Date();
          }
        });
        await user.save();
      }
    } catch (_) {
      // Ignore invalid cookie during logout
    }
  }
  clearRefreshCookie(res);
  res.json({ message: "Logged out successfully" });
});

const getProfile = asyncHandler(async (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!user) throw new ApiError(404, "User not found");

  if (req.body.name) user.name = req.body.name;
  if (req.body.email && req.body.email !== user.email) {
    const emailTaken = await User.exists({
      email: req.body.email,
      _id: { $ne: user._id },
    });
    if (emailTaken) {
      throw new ApiError(409, "Email is already in use");
    }
    user.email = req.body.email;
  }
  if (req.body.avatarUrl !== undefined) {
    user.avatarUrl = req.body.avatarUrl || null;
  }
  if (req.body.password) {
    user.passwordHash = await bcrypt.hash(req.body.password, 12);
  }

  await user.save();
  res.json({ user: sanitizeUser(user) });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
  updateProfile,
};
