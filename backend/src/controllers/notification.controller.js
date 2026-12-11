const Notification = require("../models/Notification");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");

const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {
    userId: req.user._id,
    workspaceId: req.workspace._id,
  };
  if (req.query.unread === "true") {
    filter.read = false;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({
      userId: req.user._id,
      workspaceId: req.workspace._id,
      read: false,
    }),
  ]);

  res.json({
    notifications,
    unreadCount,
    pagination: buildPaginationMeta({ page, limit, total }),
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: req.params.notificationId,
      userId: req.user._id,
      workspaceId: req.workspace._id,
    },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, "Notification not found");
  }

  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    workspaceId: req.workspace._id,
    read: false,
  });

  res.json({ notification, unreadCount });
});

const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    {
      userId: req.user._id,
      workspaceId: req.workspace._id,
      read: false,
    },
    { $set: { read: true, readAt: new Date() } }
  );

  res.json({ message: "All notifications marked as read", unreadCount: 0 });
});

const deleteNotification = asyncHandler(async (req, res) => {
  const result = await Notification.deleteOne({
    _id: req.params.notificationId,
    userId: req.user._id,
    workspaceId: req.workspace._id,
  });

  if (result.deletedCount === 0) {
    throw new ApiError(404, "Notification not found");
  }

  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    workspaceId: req.workspace._id,
    read: false,
  });

  res.json({ message: "Notification deleted", unreadCount });
});

const clearAllNotifications = asyncHandler(async (req, res) => {
  await Notification.deleteMany({
    userId: req.user._id,
    workspaceId: req.workspace._id,
  });

  res.json({ message: "Notifications cleared", unreadCount: 0 });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllRead,
  deleteNotification,
  clearAllNotifications,
};
