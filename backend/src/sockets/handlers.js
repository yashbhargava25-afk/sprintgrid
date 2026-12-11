const Workspace = require("../models/Workspace");
const Project = require("../models/Project");
const { logger } = require("../config/logger");
const {
  addPresence,
  removeSocketFromAllWorkspaces,
  getOnlineUsers,
} = require("./presence.service");

const userRoom = (userId) => `user:${userId}`;
const workspaceRoom = (workspaceId) => `workspace:${workspaceId}`;
const projectRoom = (projectId) => `project:${projectId}`;

const isObjectId = (val) => /^[a-f\d]{24}$/i.test(String(val || ""));

const registerSocketHandlers = (io) => {
  io.on("connection", async (socket) => {
    const user = socket.user;
    socket.join(userRoom(user.id));

    try {
      const workspaces = await Workspace.find({
        "members.userId": user.id,
      }).select("_id");

      for (const ws of workspaces) {
        const wsId = ws._id.toString();
        socket.join(workspaceRoom(wsId));
        const online = addPresence(wsId, user, socket.id);
        io.to(workspaceRoom(wsId)).emit("presence:update", {
          workspaceId: wsId,
          onlineUsers: online,
        });
      }
    } catch (err) {
      logger.error({ err, userId: user.id }, "Failed to join workspace rooms on connect");
    }

    socket.on("workspace:join", async (payload, ack) => {
      try {
        const workspaceId = payload?.workspaceId;
        if (!isObjectId(workspaceId)) {
          return ack?.({ ok: false, error: "Invalid workspaceId" });
        }
        const workspace = await Workspace.findOne({
          _id: workspaceId,
          "members.userId": user.id,
        }).select("_id");

        if (!workspace) {
          return ack?.({ ok: false, error: "Forbidden: not a member of workspace" });
        }

        const wsId = workspace._id.toString();
        await socket.join(workspaceRoom(wsId));
        const online = addPresence(wsId, user, socket.id);
        io.to(workspaceRoom(wsId)).emit("presence:update", {
          workspaceId: wsId,
          onlineUsers: online,
        });
        return ack?.({ ok: true, workspaceId: wsId, onlineUsers: online });
      } catch (err) {
        return ack?.({ ok: false, error: "Unable to join workspace room" });
      }
    });

    socket.on("project:join", async (payload, ack) => {
      try {
        const projectId = payload?.projectId;
        if (!isObjectId(projectId)) {
          return ack?.({ ok: false, error: "Invalid projectId" });
        }
        const project = await Project.findById(projectId).select("_id workspaceId");
        if (!project) {
          return ack?.({ ok: false, error: "Project not found" });
        }
        const isMember = await Workspace.exists({
          _id: project.workspaceId,
          "members.userId": user.id,
        });
        if (!isMember) {
          return ack?.({ ok: false, error: "Forbidden: not a member of project workspace" });
        }

        await socket.join(projectRoom(project._id.toString()));
        return ack?.({ ok: true, projectId: project._id.toString() });
      } catch (err) {
        return ack?.({ ok: false, error: "Unable to join project room" });
      }
    });

    socket.on("project:leave", async (payload, ack) => {
      const projectId = payload?.projectId;
      if (isObjectId(projectId)) {
        await socket.leave(projectRoom(projectId));
      }
      ack?.({ ok: true });
    });

    socket.on("task:typing", ({ workspaceId, taskId, isTyping }) => {
      if (!isObjectId(workspaceId) || !isObjectId(taskId)) return;
      if (!socket.rooms.has(workspaceRoom(workspaceId))) return;

      socket.to(workspaceRoom(workspaceId)).emit("task:typing", {
        workspaceId,
        taskId,
        user: { id: user.id, name: user.name },
        isTyping: Boolean(isTyping),
      });
    });

    socket.on("disconnect", () => {
      const affected = removeSocketFromAllWorkspaces(socket.id);
      for (const wsId of affected) {
        io.to(workspaceRoom(wsId)).emit("presence:update", {
          workspaceId: wsId,
          onlineUsers: getOnlineUsers(wsId),
        });
      }
    });
  });
};

module.exports = {
  userRoom,
  workspaceRoom,
  projectRoom,
  registerSocketHandlers,
};
