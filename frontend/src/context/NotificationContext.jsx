import { useCallback, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { NotificationContext, SocketContext, WorkspaceContext } from "./contexts";
import { notificationService } from "../services/notification.service";

export const NotificationProvider = ({ children }) => {
  const { activeWorkspaceId } = useContext(WorkspaceContext);
  const { socket } = useContext(SocketContext);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!activeWorkspaceId) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const data = await notificationService.list(activeWorkspaceId, {
        page: 1,
        limit: 20,
      });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      if (!activeWorkspaceId) {
        if (active) {
          setNotifications([]);
          setUnreadCount(0);
        }
        return;
      }
      try {
        const data = await notificationService.list(activeWorkspaceId, {
          page: 1,
          limit: 20,
        });
        if (active) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      } catch {
        // Ignore transient errors
      }
    };
    sync();
    return () => {
      active = false;
    };
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (!socket) return;

    const handleNew = ({ notification, unreadCount: nextUnread }) => {
      if (activeWorkspaceId && notification.workspaceId !== activeWorkspaceId) {
        return;
      }
      setNotifications((prev) => {
        if (prev.some((n) => n._id === notification._id)) return prev;
        return [notification, ...prev];
      });
      if (typeof nextUnread === "number") {
        setUnreadCount(nextUnread);
      } else {
        setUnreadCount((c) => c + 1);
      }
      toast(notification.message, { icon: "🔔" });
    };

    socket.on("notification:new", handleNew);
    return () => {
      socket.off("notification:new", handleNew);
    };
  }, [socket, activeWorkspaceId]);

  const markAsRead = async (id) => {
    if (!activeWorkspaceId) return;
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      const data = await notificationService.markAsRead(activeWorkspaceId, id);
      if (typeof data.unreadCount === "number") setUnreadCount(data.unreadCount);
    } catch {
      fetchNotifications();
    }
  };

  const markAllRead = async () => {
    if (!activeWorkspaceId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllRead(activeWorkspaceId);
    } catch {
      fetchNotifications();
    }
  };

  const deleteNotification = async (id) => {
    if (!activeWorkspaceId) return;
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    try {
      const data = await notificationService.remove(activeWorkspaceId, id);
      if (typeof data.unreadCount === "number") setUnreadCount(data.unreadCount);
    } catch {
      fetchNotifications();
    }
  };

  const clearAll = async () => {
    if (!activeWorkspaceId) return;
    setNotifications([]);
    setUnreadCount(0);
    try {
      await notificationService.clearAll(activeWorkspaceId);
    } catch {
      fetchNotifications();
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refreshNotifications: fetchNotifications,
        markAsRead,
        markAllRead,
        deleteNotification,
        clearAll,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};
