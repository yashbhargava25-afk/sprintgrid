const Project = require("../models/Project");
const Task = require("../models/Task");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { AUDIT_ACTIONS } = require("../utils/constants");
const { recordAudit } = require("../services/audit.service");

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ workspaceId: req.workspace._id })
    .sort({ createdAt: 1 })
    .lean();

  const counts = await Task.aggregate([
    { $match: { workspaceId: req.workspace._id } },
    {
      $group: {
        _id: "$projectId",
        totalTasks: { $sum: 1 },
        doneTasks: {
          $sum: { $cond: [{ $eq: ["$status", "Done"] }, 1, 0] },
        },
      },
    },
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c]));

  res.json({
    projects: projects.map((p) => ({
      ...p,
      totalTasks: countMap.get(String(p._id))?.totalTasks || 0,
      doneTasks: countMap.get(String(p._id))?.doneTasks || 0,
    })),
  });
});

const createProject = asyncHandler(async (req, res) => {
  const { name, key, description, color } = req.body;

  const project = await Project.create({
    workspaceId: req.workspace._id,
    name,
    key,
    description,
    color,
    createdBy: req.user._id,
  });

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.PROJECT_CREATED,
    entityType: "Project",
    entityId: project._id,
    summary: `Created project ${project.key} (${project.name})`,
    after: { name: project.name, key: project.key },
    req,
  });

  res.status(201).json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    workspaceId: req.workspace._id,
  });
  if (!project) {
    throw new ApiError(404, "Project not found in this workspace");
  }

  const before = {
    name: project.name,
    description: project.description,
    color: project.color,
    status: project.status,
  };

  if (req.body.name !== undefined) project.name = req.body.name;
  if (req.body.description !== undefined)
    project.description = req.body.description;
  if (req.body.color !== undefined) project.color = req.body.color;
  if (req.body.status !== undefined) project.status = req.body.status;

  await project.save();

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.PROJECT_UPDATED,
    entityType: "Project",
    entityId: project._id,
    summary: `Updated project ${project.key}`,
    before,
    after: {
      name: project.name,
      description: project.description,
      color: project.color,
      status: project.status,
    },
    req,
  });

  res.json({ project });
});

module.exports = { listProjects, createProject, updateProject };
