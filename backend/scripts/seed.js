require("dotenv").config();
const bcrypt = require("bcryptjs");
const { connectDB, disconnectDB } = require("../src/config/db");
const User = require("../src/models/User");
const Workspace = require("../src/models/Workspace");
const Project = require("../src/models/Project");
const Task = require("../src/models/Task");
const Comment = require("../src/models/Comment");
const AuditLog = require("../src/models/AuditLog");
const Notification = require("../src/models/Notification");
const {
  WORKSPACE_ROLES,
  AUDIT_ACTIONS,
  NOTIFICATION_TYPES,
} = require("../src/utils/constants");

const seedDatabase = async ({ onlyIfEmpty = false, reset = true } = {}) => {
  if (onlyIfEmpty) {
    const existingCount = await Workspace.countDocuments();
    if (existingCount > 0) {
      return { skipped: true };
    }
  }

  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Comment.deleteMany({}),
      AuditLog.deleteMany({}),
      Notification.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash("Password123!", 10);

  const [owner, admin, member1, member2, viewer] = await User.create([
    {
      name: "Alex Rivera",
      email: "owner@sprintgrid.dev",
      username: "alex",
      passwordHash,
    },
    {
      name: "Priya Nair",
      email: "admin@sprintgrid.dev",
      username: "priya",
      passwordHash,
    },
    {
      name: "Marcus Chen",
      email: "member1@sprintgrid.dev",
      username: "marcus",
      passwordHash,
    },
    {
      name: "Elena Rostova",
      email: "member2@sprintgrid.dev",
      username: "elena",
      passwordHash,
    },
    {
      name: "Samira Patel",
      email: "viewer@sprintgrid.dev",
      username: "samira",
      passwordHash,
    },
  ]);

  const workspace = await Workspace.create({
    name: "SprintGrid Engineering",
    slug: "sprintgrid-engineering",
    description: "Core platform & real-time collaboration sprint workspace",
    ownerId: owner._id,
    slaHoursThreshold: 24,
    members: [
      { userId: owner._id, role: WORKSPACE_ROLES.OWNER },
      { userId: admin._id, role: WORKSPACE_ROLES.ADMIN },
      { userId: member1._id, role: WORKSPACE_ROLES.MEMBER },
      { userId: member2._id, role: WORKSPACE_ROLES.MEMBER },
      { userId: viewer._id, role: WORKSPACE_ROLES.VIEWER },
    ],
  });

  const [platformProj, growthProj] = await Project.create([
    {
      workspaceId: workspace._id,
      name: "Platform Core",
      key: "PLAT",
      description: "API security, multi-tenant RBAC, and WebSocket scaling",
      color: "#2563EB",
      createdBy: owner._id,
    },
    {
      workspaceId: workspace._id,
      name: "Analytics & Reporting",
      key: "DATA",
      description: "Sprint velocity charts and ExcelJS executive reporting",
      color: "#7C3AED",
      createdBy: admin._id,
    },
  ]);

  const now = Date.now();
  const days = (n) => new Date(now + n * 24 * 60 * 60 * 1000);

  const tasks = await Task.create([
    {
      workspaceId: workspace._id,
      projectId: platformProj._id,
      title: "Harden JWT Refresh Token Rotation",
      description: "Implement token family reuse detection and HTTP-only cookies.",
      status: "Done",
      priority: "Critical",
      storyPoints: 8,
      tags: ["security", "auth"],
      dueDate: days(-2),
      completedAt: days(-3),
      assigneeId: member1._id,
      assignees: [member1._id],
      subtasks: [
        { title: "Add SHA-256 token hashing", completed: true, completedAt: days(-4) },
        { title: "Revoke family on token replay", completed: true, completedAt: days(-3) },
      ],
      createdBy: owner._id,
    },
    {
      workspaceId: workspace._id,
      projectId: platformProj._id,
      title: "Implement Workspace Socket.IO Presence",
      description: "Broadcast live online teammates per workspace room.",
      status: "In Progress",
      priority: "High",
      storyPoints: 5,
      tags: ["realtime", "socketio"],
      dueDate: days(1),
      assigneeId: member2._id,
      assignees: [member2._id, member1._id],
      subtasks: [
        { title: "Verify JWT during io.use()", completed: true, completedAt: days(-1) },
        { title: "Track multi-tab sockets per workspace", completed: false },
      ],
      createdBy: admin._id,
    },
    {
      workspaceId: workspace._id,
      projectId: platformProj._id,
      title: "Fix Rate Limiter Proxy Headers",
      description: "Ensure X-Forwarded-For is honored behind Nginx/Docker.",
      status: "In Review",
      priority: "High",
      storyPoints: 3,
      tags: ["infra", "security"],
      dueDate: days(-1),
      assigneeId: member1._id,
      assignees: [member1._id],
      subtasks: [
        { title: "Configure trust proxy", completed: true, completedAt: days(-1) },
        { title: "Add integration test", completed: false },
      ],
      createdBy: owner._id,
    },
    {
      workspaceId: workspace._id,
      projectId: growthProj._id,
      title: "Multi-Sheet Executive ExcelJS Workbook",
      description: "Build Executive Summary, Task Register, and Audit Trail sheets.",
      status: "To Do",
      priority: "Medium",
      storyPoints: 5,
      tags: ["reporting", "exceljs"],
      dueDate: days(3),
      assigneeId: member2._id,
      assignees: [member2._id],
      subtasks: [
        { title: "Freeze header rows", completed: false },
        { title: "Apply conditional status fills", completed: false },
      ],
      createdBy: admin._id,
    },
    {
      workspaceId: workspace._id,
      projectId: growthProj._id,
      title: "Design Sprint Burndown Recharts View",
      description: "Plot 14-day story point burn vs completed tasks.",
      status: "Backlog",
      priority: "Low",
      storyPoints: 3,
      tags: ["frontend", "analytics"],
      dueDate: days(6),
      assigneeId: member1._id,
      assignees: [member1._id],
      createdBy: admin._id,
    },
  ]);

  await Comment.create({
    workspaceId: workspace._id,
    projectId: platformProj._id,
    taskId: tasks[1]._id,
    authorId: admin._id,
    body: "Hey @marcus and @elena — please verify room isolation tests before merging.",
    mentions: [member1._id, member2._id],
  });

  await AuditLog.create([
    {
      workspaceId: workspace._id,
      actorId: owner._id,
      actorName: owner.name,
      actorEmail: owner.email,
      action: AUDIT_ACTIONS.WORKSPACE_CREATED,
      entityType: "Workspace",
      entityId: workspace._id,
      summary: `Created workspace "${workspace.name}"`,
    },
    {
      workspaceId: workspace._id,
      actorId: member1._id,
      actorName: member1.name,
      actorEmail: member1.email,
      action: AUDIT_ACTIONS.TASK_STATUS_CHANGED,
      entityType: "Task",
      entityId: tasks[0]._id,
      summary: `Moved "${tasks[0].title}" to Done`,
      before: { status: "In Review" },
      after: { status: "Done" },
    },
  ]);

  await Notification.create({
    workspaceId: workspace._id,
    userId: member1._id,
    actor: { id: admin._id, name: admin.name },
    type: NOTIFICATION_TYPES.TASK_MENTION,
    title: "You were mentioned",
    message: `${admin.name} mentioned you on "${tasks[1].title}"`,
    taskId: tasks[1]._id,
    projectId: platformProj._id,
  });

  return {
    skipped: false,
    usersCount: 5,
    projectsCount: 2,
    tasksCount: tasks.length,
    workspaceId: workspace._id,
  };
};

if (require.main === module) {
  (async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/sprintgrid";
    await connectDB(mongoUri);
    const result = await seedDatabase({ onlyIfEmpty: false, reset: true });
    console.log("Seed completed successfully:", result);
    console.log("Demo accounts (password: Password123!):");
    console.log("  OWNER : owner@sprintgrid.dev");
    console.log("  ADMIN : admin@sprintgrid.dev");
    console.log("  MEMBER: member1@sprintgrid.dev / member2@sprintgrid.dev");
    console.log("  VIEWER: viewer@sprintgrid.dev");
    await disconnectDB();
  })().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
