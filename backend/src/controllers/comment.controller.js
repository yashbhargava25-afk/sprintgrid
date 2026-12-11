const Comment = require("../models/Comment");
const Task = require("../models/Task");
const User = require("../models/User");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { AUDIT_ACTIONS, NOTIFICATION_TYPES } = require("../utils/constants");
const { recordAudit } = require("../services/audit.service");
const { notify, emitWorkspaceEvent } = require("../services/notification.service");

const extractMentions = async (body, workspace) => {
  const matches = [...String(body).matchAll(/@([a-z0-9_.-]+)/gi)].map((m) =>
    m[1].toLowerCase()
  );
  if (matches.length === 0) return [];

  const memberIds = workspace.members.map((m) => m.userId);
  const users = await User.find({
    _id: { $in: memberIds },
    username: { $in: matches },
  }).select("_id");

  return users.map((u) => u._id);
};

const listComments = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.taskId,
    workspaceId: req.workspace._id,
  }).select("_id");
  if (!task) {
    throw new ApiError(404, "Task not found in this workspace");
  }

  const comments = await Comment.find({
    taskId: task._id,
    workspaceId: req.workspace._id,
  })
    .populate("authorId", "name email username avatarUrl")
    .populate("mentions", "name username")
    .sort({ createdAt: 1 })
    .lean();

  res.json({ comments });
});

const createComment = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.taskId,
    workspaceId: req.workspace._id,
  });
  if (!task) {
    throw new ApiError(404, "Task not found in this workspace");
  }

  const mentions = await extractMentions(req.body.body, req.workspace);

  const comment = await Comment.create({
    workspaceId: req.workspace._id,
    projectId: task.projectId,
    taskId: task._id,
    authorId: req.user._id,
    body: req.body.body,
    mentions,
  });

  const populated = await Comment.findById(comment._id)
    .populate("authorId", "name email username avatarUrl")
    .populate("mentions", "name username")
    .lean();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.COMMENT_CREATED,
    entityType: "Comment",
    entityId: comment._id,
    summary: `Commented on "${task.title}"`,
    after: { taskId: task._id, body: comment.body },
    req,
  });

  if (mentions.length > 0) {
    await notify({
      workspaceId: req.workspace._id,
      recipients: mentions,
      actor: req.user,
      type: NOTIFICATION_TYPES.TASK_MENTION,
      title: "You were mentioned",
      message: `${req.user.name} mentioned you on "${task.title}"`,
      taskId: task._id,
      projectId: task.projectId,
    });
  }

  const mentionSet = new Set(mentions.map(String));
  const otherRecipients = [...(task.assignees || []), task.createdBy].filter(
    (id) => id && !mentionSet.has(id.toString())
  );
  if (otherRecipients.length > 0) {
    await notify({
      workspaceId: req.workspace._id,
      recipients: otherRecipients,
      actor: req.user,
      type: NOTIFICATION_TYPES.TASK_COMMENT,
      title: "New Comment",
      message: `${req.user.name} commented on "${task.title}"`,
      taskId: task._id,
      projectId: task.projectId,
    });
  }

  emitWorkspaceEvent(req.workspace._id, "comment:created", {
    workspaceId: req.workspace._id.toString(),
    projectId: task.projectId.toString(),
    taskId: task._id.toString(),
    comment: populated,
  });

  res.status(201).json({ comment: populated });
});

module.exports = { listComments, createComment };
