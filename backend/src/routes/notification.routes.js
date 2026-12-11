const express = require("express");
const {
  listNotifications,
  markAsRead,
  markAllRead,
  deleteNotification,
  clearAllNotifications,
} = require("../controllers/notification.controller");
const { protect } = require("../middleware/auth.middleware");
const { requireWorkspaceMember } = require("../middleware/rbac.middleware");

const router = express.Router({ mergeParams: true });

router.use(protect, requireWorkspaceMember);

router.get("/", listNotifications);
router.patch("/read-all", markAllRead);
router.patch("/:notificationId/read", markAsRead);
router.delete("/:notificationId", deleteNotification);
router.delete("/", clearAllNotifications);

module.exports = router;
