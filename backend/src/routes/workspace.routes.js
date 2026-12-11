const express = require("express");
const {
  listWorkspaces,
  createWorkspace,
  getWorkspace,
  updateWorkspace,
  addMember,
  updateMemberRole,
  removeMember,
  getPresence,
} = require("../controllers/workspace.controller");
const { getWorkspaceAnalytics } = require("../controllers/analytics.controller");
const { exportReport } = require("../controllers/report.controller");
const { listAuditLogs } = require("../controllers/audit.controller");
const { protect } = require("../middleware/auth.middleware");
const {
  requireWorkspaceMember,
  requireWorkspaceRole,
  WORKSPACE_ROLES,
} = require("../middleware/rbac.middleware");
const { validate } = require("../middleware/validate.middleware");
const {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  addMemberSchema,
  updateMemberRoleSchema,
} = require("../validators/workspace.validator");

const projectRoutes = require("./project.routes");
const taskRoutes = require("./task.routes");
const notificationRoutes = require("./notification.routes");

const router = express.Router();

router.use(protect);

router.get("/", listWorkspaces);
router.post("/", validate(createWorkspaceSchema), createWorkspace);

router.get("/:workspaceId", requireWorkspaceMember, getWorkspace);
router.patch(
  "/:workspaceId",
  validate(updateWorkspaceSchema),
  requireWorkspaceMember,
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  updateWorkspace
);

router.post(
  "/:workspaceId/members",
  validate(addMemberSchema),
  requireWorkspaceMember,
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  addMember
);
router.patch(
  "/:workspaceId/members/:memberId",
  validate(updateMemberRoleSchema),
  requireWorkspaceMember,
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  updateMemberRole
);
router.delete(
  "/:workspaceId/members/:memberId",
  requireWorkspaceMember,
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  removeMember
);

router.get("/:workspaceId/presence", requireWorkspaceMember, getPresence);
router.get("/:workspaceId/analytics", requireWorkspaceMember, getWorkspaceAnalytics);
router.get(
  "/:workspaceId/reports/export",
  requireWorkspaceMember,
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  exportReport
);
router.get("/:workspaceId/audit-logs", requireWorkspaceMember, listAuditLogs);

router.use("/:workspaceId/projects", projectRoutes);
router.use("/:workspaceId/tasks", taskRoutes);
router.use("/:workspaceId/notifications", notificationRoutes);

module.exports = router;
