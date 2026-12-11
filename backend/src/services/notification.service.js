const Notification = require("../models/Notification");
const { getIO } = require("../sockets");
const { userRoom, workspaceRoom } = require("../sockets/handlers");
const { logger } = require("../config/logger");

const toUniqueIdStrings = (list = []) => [
  ...new Set(
    list
      .filter(Boolean)
      .map((item) => (item._id || item.id || item).toString())
  ),
];

const notify = async ({
  workspaceId,
  recipients = [],
  actor = null,
  type,
  title,
  message,
  taskId = null,
  projectId = null,
  meta = {},
}) => {
  const actorId = actor ? (actor._id || actor.id || actor).toString() : null;
  const userIds = toUniqueIdStrings(recipients).filter((id) => id !== actorId);

  if (userIds.length === 0) return [];

  try {
    const docs = await Notification.insertMany(
      userIds.map((userId) => ({
        workspaceId,
        userId,
        actor: actor
          ? { id: actor._id || actor.id, name: actor.name || "User" }
          : { id: null, name: "System" },
        type,
        title,
        message,
        taskId,
        projectId,
        meta,
      }))
    );

    const io = getIO();
    if (io) {
      await Promise.all(
        docs.map(async (doc) => {
          const unreadCount = await Notification.countDocuments({
            userId: doc.userId,
            workspaceId,
            read: false,
          });
          io.to(userRoom(doc.userId.toString())).emit("notification:new", {
            notification: doc,
            unreadCount,
          });
        })
      );
    }

    return docs;
  } catch (err) {
    logger.error({ err, type, workspaceId }, "Failed to dispatch notification");
    return [];
  }
};

const emitWorkspaceEvent = (workspaceId, event, payload) => {
  const io = getIO();
  if (!io || !workspaceId) return;
  io.to(workspaceRoom(workspaceId.toString())).emit(event, payload);
};

module.exports = { notify, emitWorkspaceEvent };
