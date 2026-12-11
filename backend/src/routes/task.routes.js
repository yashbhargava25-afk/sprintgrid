const express = require("express");
const {
  listTasks,
  createTask,
  getTaskById,
  updateTask,
  moveTask,
  deleteTask,
} = require("../controllers/task.controller");
const {
  listComments,
  createComment,
} = require("../controllers/comment.controller");
const { protect } = require("../middleware/auth.middleware");
const {
  requireWorkspaceMember,
  requireWorkspaceRole,
  WORKSPACE_ROLES,
} = require("../middleware/rbac.middleware");
const { validate } = require("../middleware/validate.middleware");
const {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  listTasksQuerySchema,
} = require("../validators/task.validator");
const { createCommentSchema } = require("../validators/comment.validator");

const router = express.Router({ mergeParams: true });

router.use(protect, requireWorkspaceMember);

const canWriteTask = requireWorkspaceRole(
  WORKSPACE_ROLES.OWNER,
  WORKSPACE_ROLES.ADMIN,
  WORKSPACE_ROLES.MEMBER
);

const canDeleteTask = requireWorkspaceRole(
  WORKSPACE_ROLES.OWNER,
  WORKSPACE_ROLES.ADMIN
);

router.get("/", validate(listTasksQuerySchema), listTasks);
router.post("/", canWriteTask, validate(createTaskSchema), createTask);
router.get("/:taskId", getTaskById);
router.patch("/:taskId", canWriteTask, validate(updateTaskSchema), updateTask);
router.patch("/:taskId/move", canWriteTask, validate(moveTaskSchema), moveTask);
router.delete("/:taskId", canDeleteTask, deleteTask);

router.get("/:taskId/comments", listComments);
router.post(
  "/:taskId/comments",
  canWriteTask,
  validate(createCommentSchema),
  createComment
);

module.exports = router;
