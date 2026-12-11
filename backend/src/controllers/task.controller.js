const mongoose = require("mongoose");
const Task = require("../models/Task");
const Project = require("../models/Project");
const AuditLog = require("../models/AuditLog");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");
const {
  AUDIT_ACTIONS,
  NOTIFICATION_TYPES,
  TASK_STATUSES,
} = require("../utils/constants");
const { recordAudit } = require("../services/audit.service");
const { notify, emitWorkspaceEvent } = require("../services/notification.service");

const populateTask = (query) =>
  query
    .populate("projectId", "name key color")
    .populate("assigneeId", "name email username avatarUrl")
    .populate("assignees", "name email username avatarUrl")
    .populate("createdBy", "name email avatarUrl")
    .populate("dependencies", "title status priority");

const validateAssigneesInWorkspace = (workspace, ids = []) => {
  const memberIds = new Set(workspace.members.map((m) => m.userId.toString()));
  for (const id of ids) {
    if (id && !memberIds.has(String(id))) {
      throw new ApiError(400, `User ${id} is not a member of this workspace`);
    }
  }
};

const listTasks = asyncHandler(async (req, res) => {
  const q = req.validated?.query || {};
  const { page, limit, skip } = parsePagination(q);

  const filter = { workspaceId: req.workspace._id };
  if (q.projectId) filter.projectId = new mongoose.Types.ObjectId(q.projectId);
  if (q.status) filter.status = q.status;
  if (q.priority) filter.priority = q.priority;
  if (q.assigneeId) {
    const aId = new mongoose.Types.ObjectId(q.assigneeId);
    filter.$or = [{ assigneeId: aId }, { assignees: aId }];
  }
  if (q.tag) filter.tags = q.tag;
  if (q.overdue === "true") {
    filter.status = { $ne: "Done" };
    filter.dueDate = { $lt: new Date() };
  }
  if (q.search) {
    const escaped = q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [{ title: regex }, { description: regex }, { tags: regex }],
    });
  }

  const summaryMatch = { workspaceId: req.workspace._id };
  if (q.projectId) summaryMatch.projectId = new mongoose.Types.ObjectId(q.projectId);

  const [tasks, total, statusCounts] = await Promise.all([
    populateTask(
      Task.find(filter)
        .sort({ status: 1, position: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
    ).lean(),
    Task.countDocuments(filter),
    Task.aggregate([
      { $match: summaryMatch },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const statusSummary = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
  for (const item of statusCounts) {
    statusSummary[item._id] = item.count;
  }

  res.json({
    tasks,
    pagination: buildPaginationMeta({ page, limit, total }),
    statusSummary,
  });
});

const createTask = asyncHandler(async (req, res) => {
  const {
    projectId,
    title,
    description,
    status,
    priority,
    storyPoints,
    position,
    tags,
    dueDate,
    startDate,
    assigneeId,
    assignees,
    subtasks,
    dependencies,
    attachments,
  } = req.body;

  const project = await Project.findOne({
    _id: projectId,
    workspaceId: req.workspace._id,
  });
  if (!project) {
    throw new ApiError(404, "Project not found in this workspace");
  }

  const allAssigneeIds = [
    ...(assigneeId ? [assigneeId] : []),
    ...(assignees || []),
  ];
  validateAssigneesInWorkspace(req.workspace, allAssigneeIds);

  const uniqueAssignees = [...new Set(allAssigneeIds.map(String))];

  const task = await Task.create({
    workspaceId: req.workspace._id,
    projectId: project._id,
    title,
    description,
    status,
    priority,
    storyPoints,
    position,
    tags,
    dueDate,
    startDate,
    assigneeId: uniqueAssignees[0] || null,
    assignees: uniqueAssignees,
    subtasks,
    dependencies,
    attachments,
    createdBy: req.user._id,
  });

  const populated = await populateTask(Task.findById(task._id)).lean();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.TASK_CREATED,
    entityType: "Task",
    entityId: task._id,
    summary: `Created task "${task.title}" (${task.priority}, ${task.status})`,
    after: {
      title: task.title,
      status: task.status,
      priority: task.priority,
      assigneeId: task.assigneeId,
    },
    req,
  });

  await notify({
    workspaceId: req.workspace._id,
    recipients: uniqueAssignees,
    actor: req.user,
    type: NOTIFICATION_TYPES.TASK_ASSIGNED,
    title: "New Task Assigned",
    message: `${req.user.name} assigned you "${task.title}"`,
    taskId: task._id,
    projectId: task.projectId,
    meta: { priority: task.priority, dueDate: task.dueDate },
  });

  emitWorkspaceEvent(req.workspace._id, "task:created", {
    workspaceId: req.workspace._id.toString(),
    projectId: task.projectId.toString(),
    task: populated,
  });

  res.status(201).json({ task: populated });
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await populateTask(
    Task.findOne({ _id: req.params.taskId, workspaceId: req.workspace._id })
  ).lean();

  if (!task) {
    throw new ApiError(404, "Task not found in this workspace");
  }

  const history = await AuditLog.find({
    workspaceId: req.workspace._id,
    entityType: "Task",
    entityId: task._id,
  })
    .sort({ createdAt: -1 })
    .limit(25)
    .lean();

  res.json({ task, history });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.taskId,
    workspaceId: req.workspace._id,
  });
  if (!task) {
    throw new ApiError(404, "Task not found in this workspace");
  }

  const expectedVersion = req.body.version ?? req.body.__v;
  if (expectedVersion !== undefined && expectedVersion !== task.__v) {
    throw new ApiError(
      409,
      "Conflict: task was updated by someone else. Please refresh."
    );
  }

  const before = {
    title: task.title,
    status: task.status,
    priority: task.priority,
    storyPoints: task.storyPoints,
    assigneeId: task.assigneeId?.toString() || null,
    assignees: (task.assignees || []).map((id) => id.toString()),
    dueDate: task.dueDate,
  };

  if (req.body.projectId) {
    const project = await Project.findOne({
      _id: req.body.projectId,
      workspaceId: req.workspace._id,
    });
    if (!project) {
      throw new ApiError(404, "Target project not found in this workspace");
    }
    task.projectId = project._id;
  }

  const scalarFields = [
    "title",
    "description",
    "status",
    "priority",
    "storyPoints",
    "position",
    "tags",
    "dueDate",
    "startDate",
    "subtasks",
    "dependencies",
    "attachments",
  ];
  for (const field of scalarFields) {
    if (req.body[field] !== undefined) {
      task[field] = req.body[field];
    }
  }

  if (req.body.assignees !== undefined || req.body.assigneeId !== undefined) {
    const nextIds = [
      ...(req.body.assigneeId ? [req.body.assigneeId] : []),
      ...(req.body.assignees || []),
    ];
    validateAssigneesInWorkspace(req.workspace, nextIds);
    const uniqueIds = [...new Set(nextIds.map(String))];
    task.assignees = uniqueIds;
    task.assigneeId = uniqueIds[0] || null;
  }

  await task.save();
  const populated = await populateTask(Task.findById(task._id)).lean();

  const after = {
    title: task.title,
    status: task.status,
    priority: task.priority,
    storyPoints: task.storyPoints,
    assigneeId: task.assigneeId?.toString() || null,
    assignees: (task.assignees || []).map((id) => id.toString()),
    dueDate: task.dueDate,
  };

  const statusChanged = before.status !== after.status;
  const assigneeChanged =
    JSON.stringify(before.assignees.sort()) !==
    JSON.stringify(after.assignees.sort());

  const auditAction = statusChanged
    ? AUDIT_ACTIONS.TASK_STATUS_CHANGED
    : assigneeChanged
    ? AUDIT_ACTIONS.TASK_REASSIGNED
    : AUDIT_ACTIONS.TASK_UPDATED;

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: auditAction,
    entityType: "Task",
    entityId: task._id,
    summary: statusChanged
      ? `Moved "${task.title}" from ${before.status} to ${after.status}`
      : assigneeChanged
      ? `Reassigned "${task.title}"`
      : `Updated "${task.title}"`,
    before,
    after,
    req,
  });

  // Notify newly added assignees
  const addedAssignees = after.assignees.filter(
    (id) => !before.assignees.includes(id)
  );
  if (addedAssignees.length > 0) {
    await notify({
      workspaceId: req.workspace._id,
      recipients: addedAssignees,
      actor: req.user,
      type: NOTIFICATION_TYPES.TASK_ASSIGNED,
      title: "Task Assigned",
      message: `${req.user.name} assigned you "${task.title}"`,
      taskId: task._id,
      projectId: task.projectId,
    });
  }

  if (statusChanged) {
    await notify({
      workspaceId: req.workspace._id,
      recipients: [...after.assignees, task.createdBy],
      actor: req.user,
      type:
        after.status === "Done"
          ? NOTIFICATION_TYPES.TASK_COMPLETED
          : NOTIFICATION_TYPES.TASK_MOVED,
      title: after.status === "Done" ? "Task Completed" : "Task Status Changed",
      message: `${req.user.name} moved "${task.title}" to ${after.status}`,
      taskId: task._id,
      projectId: task.projectId,
    });
  }

  emitWorkspaceEvent(req.workspace._id, "task:updated", {
    workspaceId: req.workspace._id.toString(),
    projectId: task.projectId.toString(),
    task: populated,
  });

  res.json({ task: populated });
});

const moveTask = asyncHandler(async (req, res) => {
  const { status, position } = req.body;
  const expectedVersion = req.body.version ?? req.body.__v;

  const existing = await Task.findOne({
    _id: req.params.taskId,
    workspaceId: req.workspace._id,
  });
  if (!existing) {
    throw new ApiError(404, "Task not found in this workspace");
  }

  if (expectedVersion !== undefined && expectedVersion !== existing.__v) {
    throw new ApiError(
      409,
      "Conflict: task was moved concurrently by another teammate. Board refreshed."
    );
  }

  const fromStatus = existing.status;
  existing.status = status;
  existing.position = position;
  if (status === "Done" && existing.subtasks.length === 0) {
    existing.progress = 100;
  }

  await existing.save();
  const populated = await populateTask(Task.findById(existing._id)).lean();

  if (fromStatus !== status) {
    await recordAudit({
      workspaceId: req.workspace._id,
      actor: req.user,
      action: AUDIT_ACTIONS.TASK_STATUS_CHANGED,
      entityType: "Task",
      entityId: existing._id,
      summary: `Moved "${existing.title}" from ${fromStatus} to ${status}`,
      before: { status: fromStatus },
      after: { status },
      req,
    });

    await notify({
      workspaceId: req.workspace._id,
      recipients: [...(existing.assignees || []), existing.createdBy],
      actor: req.user,
      type:
        status === "Done"
          ? NOTIFICATION_TYPES.TASK_COMPLETED
          : NOTIFICATION_TYPES.TASK_MOVED,
      title: status === "Done" ? "Task Completed" : "Task Moved",
      message: `${req.user.name} moved "${existing.title}" from ${fromStatus} to ${status}`,
      taskId: existing._id,
      projectId: existing.projectId,
    });
  }

  emitWorkspaceEvent(req.workspace._id, "task:moved", {
    workspaceId: req.workspace._id.toString(),
    projectId: existing.projectId.toString(),
    task: populated,
    fromStatus,
    toStatus: status,
    movedBy: { id: req.user._id.toString(), name: req.user.name },
  });

  res.json({ task: populated });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.taskId,
    workspaceId: req.workspace._id,
  });
  if (!task) {
    throw new ApiError(404, "Task not found in this workspace");
  }

  const snapshot = {
    title: task.title,
    status: task.status,
    priority: task.priority,
    projectId: task.projectId.toString(),
  };

  await task.deleteOne();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.TASK_DELETED,
    entityType: "Task",
    entityId: task._id,
    summary: `Deleted task "${task.title}"`,
    before: snapshot,
    req,
  });

  await notify({
    workspaceId: req.workspace._id,
    recipients: [...(task.assignees || []), task.createdBy],
    actor: req.user,
    type: NOTIFICATION_TYPES.TASK_DELETED,
    title: "Task Deleted",
    message: `${req.user.name} deleted "${task.title}"`,
  });

  emitWorkspaceEvent(req.workspace._id, "task:deleted", {
    workspaceId: req.workspace._id.toString(),
    projectId: snapshot.projectId,
    taskId: task._id.toString(),
  });

  res.json({ message: "Task deleted successfully" });
});

module.exports = {
  listTasks,
  createTask,
  getTaskById,
  updateTask,
  moveTask,
  deleteTask,
};
