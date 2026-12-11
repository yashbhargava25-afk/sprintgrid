const Workspace = require("../models/Workspace");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { ROLE_HIERARCHY, WORKSPACE_ROLES } = require("../utils/constants");

const extractWorkspaceId = (req) =>
  req.params.workspaceId ||
  req.headers["x-workspace-id"] ||
  req.query.workspaceId;

const requireWorkspaceMember = asyncHandler(async (req, res, next) => {
  const workspaceId = extractWorkspaceId(req);
  if (!workspaceId || !/^[a-f\d]{24}$/i.test(String(workspaceId))) {
    throw new ApiError(400, "Valid workspaceId is required");
  }

  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new ApiError(404, "Workspace not found");
  }

  const member = workspace.members.find(
    (m) => m.userId.toString() === req.user._id.toString()
  );
  if (!member) {
    throw new ApiError(403, "You do not have access to this workspace");
  }

  req.workspace = workspace;
  req.workspaceRole = member.role;
  next();
});

const requireWorkspaceRole = (...allowedRoles) => (req, res, next) => {
  if (!req.workspaceRole) {
    return next(new ApiError(403, "Workspace role context missing"));
  }
  if (!allowedRoles.includes(req.workspaceRole)) {
    return next(
      new ApiError(
        403,
        `Insufficient workspace permissions. Required: ${allowedRoles.join(" or ")}`
      )
    );
  }
  next();
};

const requireMinimumRole = (minimumRole) => (req, res, next) => {
  const currentRank = ROLE_HIERARCHY[req.workspaceRole] || 0;
  const requiredRank = ROLE_HIERARCHY[minimumRole] || 99;
  if (currentRank < requiredRank) {
    return next(
      new ApiError(
        403,
        `Insufficient workspace permissions. Minimum role: ${minimumRole}`
      )
    );
  }
  next();
};

module.exports = {
  requireWorkspaceMember,
  requireWorkspaceRole,
  requireMinimumRole,
  WORKSPACE_ROLES,
};
