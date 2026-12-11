import { useContext } from "react";
import { WorkspaceContext } from "../context/contexts";

export const usePermissions = () => {
  const { myRole } = useContext(WorkspaceContext);

  return {
    role: myRole,
    isOwner: myRole === "OWNER",
    isAdmin: myRole === "OWNER" || myRole === "ADMIN",
    canWriteTasks:
      myRole === "OWNER" || myRole === "ADMIN" || myRole === "MEMBER",
    canDeleteTasks: myRole === "OWNER" || myRole === "ADMIN",
    canManageMembers: myRole === "OWNER" || myRole === "ADMIN",
    canExportReports: myRole === "OWNER" || myRole === "ADMIN",
    isViewer: myRole === "VIEWER",
  };
};
