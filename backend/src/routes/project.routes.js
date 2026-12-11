const express = require("express");
const {
  listProjects,
  createProject,
  updateProject,
} = require("../controllers/project.controller");
const { protect } = require("../middleware/auth.middleware");
const {
  requireWorkspaceMember,
  requireWorkspaceRole,
  WORKSPACE_ROLES,
} = require("../middleware/rbac.middleware");
const { validate } = require("../middleware/validate.middleware");
const {
  createProjectSchema,
  updateProjectSchema,
} = require("../validators/project.validator");

const router = express.Router({ mergeParams: true });

router.use(protect, requireWorkspaceMember);

router.get("/", listProjects);
router.post(
  "/",
  validate(createProjectSchema),
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  createProject
);
router.patch(
  "/:projectId",
  validate(updateProjectSchema),
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER, WORKSPACE_ROLES.ADMIN),
  updateProject
);

module.exports = router;
