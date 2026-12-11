import { useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { AuthContext, SocketContext, WorkspaceContext } from "./contexts";
import { BASE_URL, getAccessToken } from "../services/apiClient";

const SOCKET_ENABLED =
  String(import.meta.env.VITE_ENABLE_SOCKET ?? "true")
    .trim()
    .toLowerCase() === "true";

export const SocketProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const { activeWorkspaceId } = useContext(WorkspaceContext);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    if (!user || !SOCKET_ENABLED) {
      return undefined;
    }

    const instance = io(BASE_URL, {
      auth: (cb) => cb({ token: `Bearer ${getAccessToken() || ""}` }),
      withCredentials: true,
    });

    instance.on("connect", () => {
      setSocket(instance);
      setConnected(true);
    });
    instance.on("disconnect", () => setConnected(false));
    instance.on("presence:update", (payload) => {
      if (!activeWorkspaceId || payload.workspaceId === activeWorkspaceId) {
        setOnlineUsers(payload.onlineUsers || []);
      }
    });

    return () => {
      instance.disconnect();
      setSocket(null);
      setConnected(false);
      setOnlineUsers([]);
    };
  }, [user, activeWorkspaceId]);

  useEffect(() => {
    if (socket && connected && activeWorkspaceId) {
      socket.emit("workspace:join", { workspaceId: activeWorkspaceId }, (res) => {
        if (res?.ok && res.onlineUsers) {
          setOnlineUsers(res.onlineUsers);
        }
      });
    }
  }, [socket, connected, activeWorkspaceId]);

  return (
    <SocketContext.Provider
      value={{
        socket: user && SOCKET_ENABLED ? socket : null,
        connected: Boolean(user && SOCKET_ENABLED && connected),
        onlineUsers: user && SOCKET_ENABLED ? onlineUsers : [],
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
