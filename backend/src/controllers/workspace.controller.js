const Workspace = require("../models/Workspace");
const Project = require("../models/Project");
const User = require("../models/User");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const {
  WORKSPACE_ROLES,
  AUDIT_ACTIONS,
  NOTIFICATION_TYPES,
} = require("../utils/constants");
const { recordAudit } = require("../services/audit.service");
const { notify } = require("../services/notification.service");
const { getOnlineUsers } = require("../sockets/presence.service");

const makeSlug = (name) => {
  const base = String(name || "workspace")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${base || "workspace"}-${Math.random().toString(36).slice(2, 7)}`;
};

const listWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await Workspace.find({ "members.userId": req.user._id })
    .populate("members.userId", "name email username avatarUrl")
    .sort({ createdAt: 1 })
    .lean();

  const formatted = workspaces.map((ws) => {
    const myMembership = ws.members.find(
      (m) => m.userId?._id?.toString() === req.user._id.toString()
    );
    return {
      ...ws,
      myRole: myMembership?.role || null,
    };
  });

  res.json({ workspaces: formatted });
});

const createWorkspace = asyncHandler(async (req, res) => {
  const { name, description, slaHoursThreshold } = req.body;

  const workspace = await Workspace.create({
    name,
    slug: makeSlug(name),
    description: description || "",
    slaHoursThreshold: slaHoursThreshold || 24,
    ownerId: req.user._id,
    members: [{ userId: req.user._id, role: WORKSPACE_ROLES.OWNER }],
  });

  await Project.create({
    workspaceId: workspace._id,
    name: "General",
    key: "GEN",
    description: "Starter project",
    color: "#2563EB",
    createdBy: req.user._id,
  });

  await recordAudit({
    workspaceId: workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.WORKSPACE_CREATED,
    entityType: "Workspace",
    entityId: workspace._id,
    summary: `Created workspace "${workspace.name}"`,
    after: { name: workspace.name, slug: workspace.slug },
    req,
  });

  const populated = await Workspace.findById(workspace._id)
    .populate("members.userId", "name email username avatarUrl")
    .lean();

  res.status(201).json({
    workspace: { ...populated, myRole: WORKSPACE_ROLES.OWNER },
  });
});

const getWorkspace = asyncHandler(async (req, res) => {
  const workspace = await Workspace.findById(req.workspace._id)
    .populate("members.userId", "name email username avatarUrl")
    .lean();

  res.json({
    workspace: { ...workspace, myRole: req.workspaceRole },
    onlineUsers: getOnlineUsers(req.workspace._id),
  });
});

const updateWorkspace = asyncHandler(async (req, res) => {
  const before = {
    name: req.workspace.name,
    description: req.workspace.description,
    slaHoursThreshold: req.workspace.slaHoursThreshold,
  };

  if (req.body.name !== undefined) req.workspace.name = req.body.name;
  if (req.body.description !== undefined)
    req.workspace.description = req.body.description;
  if (req.body.slaHoursThreshold !== undefined)
    req.workspace.slaHoursThreshold = req.body.slaHoursThreshold;

  await req.workspace.save();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.WORKSPACE_UPDATED,
    entityType: "Workspace",
    entityId: req.workspace._id,
    summary: `Updated workspace settings for "${req.workspace.name}"`,
    before,
    after: {
      name: req.workspace.name,
      description: req.workspace.description,
      slaHoursThreshold: req.workspace.slaHoursThreshold,
    },
    req,
  });

  const populated = await Workspace.findById(req.workspace._id)
    .populate("members.userId", "name email username avatarUrl")
    .lean();

  res.json({ workspace: { ...populated, myRole: req.workspaceRole } });
});

const addMember = asyncHandler(async (req, res) => {
  const { email, role } = req.body;
  const userToAdd = await User.findOne({ email }).select("_id name email username avatarUrl");
  if (!userToAdd) {
    throw new ApiError(404, `No registered user found with email ${email}`);
  }

  const alreadyMember = req.workspace.members.some(
    (m) => m.userId.toString() === userToAdd._id.toString()
  );
  if (alreadyMember) {
    throw new ApiError(409, "User is already a member of this workspace");
  }

  req.workspace.members.push({ userId: userToAdd._id, role });
  await req.workspace.save();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.MEMBER_ADDED,
    entityType: "Workspace",
    entityId: req.workspace._id,
    summary: `Added ${userToAdd.email} as ${role}`,
    after: { userId: userToAdd._id, email: userToAdd.email, role },
    req,
  });

  await notify({
    workspaceId: req.workspace._id,
    recipients: [userToAdd._id],
    actor: req.user,
    type: NOTIFICATION_TYPES.WORKSPACE_INVITE,
    title: "Added to Workspace",
    message: `${req.user.name} added you to "${req.workspace.name}" as ${role}`,
  });

  const populated = await Workspace.findById(req.workspace._id)
    .populate("members.userId", "name email username avatarUrl")
    .lean();

  res.status(201).json({
    workspace: { ...populated, myRole: req.workspaceRole },
  });
});

const updateMemberRole = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  const { role } = req.body;

  const target = req.workspace.members.find(
    (m) => m.userId.toString() === memberId
  );
  if (!target) {
    throw new ApiError(404, "Member not found in this workspace");
  }

  if (
    target.userId.toString() === req.workspace.ownerId.toString() &&
    role !== WORKSPACE_ROLES.OWNER
  ) {
    throw new ApiError(400, "Cannot demote the workspace owner");
  }

  if (
    role === WORKSPACE_ROLES.OWNER &&
    req.workspaceRole !== WORKSPACE_ROLES.OWNER
  ) {
    throw new ApiError(403, "Only the workspace owner can assign OWNER role");
  }

  const previousRole = target.role;
  target.role = role;
  await req.workspace.save();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.ROLE_CHANGED,
    entityType: "Workspace",
    entityId: req.workspace._id,
    summary: `Changed member ${memberId} role from ${previousRole} to ${role}`,
    before: { memberId, role: previousRole },
    after: { memberId, role },
    req,
  });

  await notify({
    workspaceId: req.workspace._id,
    recipients: [memberId],
    actor: req.user,
    type: NOTIFICATION_TYPES.ROLE_CHANGED,
    title: "Workspace Role Updated",
    message: `Your role in "${req.workspace.name}" changed from ${previousRole} to ${role}`,
  });

  const populated = await Workspace.findById(req.workspace._id)
    .populate("members.userId", "name email username avatarUrl")
    .lean();

  res.json({ workspace: { ...populated, myRole: req.workspaceRole } });
});

const removeMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;

  if (memberId === req.workspace.ownerId.toString()) {
    throw new ApiError(400, "Workspace owner cannot be removed");
  }

  const exists = req.workspace.members.some(
    (m) => m.userId.toString() === memberId
  );
  if (!exists) {
    throw new ApiError(404, "Member not found in this workspace");
  }

  req.workspace.members = req.workspace.members.filter(
    (m) => m.userId.toString() !== memberId
  );
  await req.workspace.save();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.MEMBER_REMOVED,
    entityType: "Workspace",
    entityId: req.workspace._id,
    summary: `Removed member ${memberId} from "${req.workspace.name}"`,
    before: { memberId },
    req,
  });

  const populated = await Workspace.findById(req.workspace._id)
    .populate("members.userId", "name email username avatarUrl")
    .lean();

  res.json({ workspace: { ...populated, myRole: req.workspaceRole } });
});

const getPresence = asyncHandler(async (req, res) => {
  res.json({ onlineUsers: getOnlineUsers(req.workspace._id) });
});

module.exports = {
  listWorkspaces,
  createWorkspace,
  getWorkspace,
  updateWorkspace,
  addMember,
  updateMemberRole,
  removeMember,
  getPresence,
};
