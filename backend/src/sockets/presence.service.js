// Tracks online users per workspace: Map<workspaceId, Map<userId, { user, sockets: Set<string> }>>
const workspacePresence = new Map();

const addPresence = (workspaceId, user, socketId) => {
  const wsId = String(workspaceId);
  const userId = String(user.id);

  if (!workspacePresence.has(wsId)) {
    workspacePresence.set(wsId, new Map());
  }
  const membersMap = workspacePresence.get(wsId);

  if (!membersMap.has(userId)) {
    membersMap.set(userId, { user, sockets: new Set() });
  }
  membersMap.get(userId).sockets.add(socketId);
  return getOnlineUsers(wsId);
};

const removeSocketFromAllWorkspaces = (socketId) => {
  const affectedWorkspaces = [];
  for (const [wsId, membersMap] of workspacePresence.entries()) {
    let changed = false;
    for (const [userId, entry] of membersMap.entries()) {
      if (entry.sockets.delete(socketId)) {
        changed = true;
        if (entry.sockets.size === 0) {
          membersMap.delete(userId);
        }
      }
    }
    if (membersMap.size === 0) {
      workspacePresence.delete(wsId);
    }
    if (changed) {
      affectedWorkspaces.push(wsId);
    }
  }
  return affectedWorkspaces;
};

const getOnlineUsers = (workspaceId) => {
  const membersMap = workspacePresence.get(String(workspaceId));
  if (!membersMap) return [];
  return Array.from(membersMap.values()).map((entry) => entry.user);
};

module.exports = {
  addPresence,
  removeSocketFromAllWorkspaces,
  getOnlineUsers,
};
