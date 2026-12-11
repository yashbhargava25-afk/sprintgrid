import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AuthContext, WorkspaceContext } from "./contexts";
import { workspaceService } from "../services/workspace.service";
import { projectService } from "../services/project.service";

export const WorkspaceProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(
    () => localStorage.getItem("activeWorkspaceId") || null
  );
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState("ALL");
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);

  const loadWorkspaces = useCallback(async () => {
    if (!user) {
      setWorkspaces([]);
      setProjects([]);
      return;
    }
    setLoadingWorkspaces(true);
    try {
      const data = await workspaceService.list();
      const list = data.workspaces || [];
      setWorkspaces(list);

      const savedId = localStorage.getItem("activeWorkspaceId");
      const validSaved = list.find((w) => w._id === savedId);
      const nextId = validSaved?._id || list[0]?._id || null;
      setActiveWorkspaceId(nextId);
      if (nextId) localStorage.setItem("activeWorkspaceId", nextId);
    } finally {
      setLoadingWorkspaces(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    const syncWorkspaces = async () => {
      if (!user) {
        if (active) {
          setWorkspaces([]);
          setProjects([]);
        }
        return;
      }
      try {
        const data = await workspaceService.list();
        if (!active) return;
        const list = data.workspaces || [];
        setWorkspaces(list);

        const savedId = localStorage.getItem("activeWorkspaceId");
        const validSaved = list.find((w) => w._id === savedId);
        const nextId = validSaved?._id || list[0]?._id || null;
        setActiveWorkspaceId(nextId);
        if (nextId) localStorage.setItem("activeWorkspaceId", nextId);
      } catch {
        if (active) setWorkspaces([]);
      }
    };
    syncWorkspaces();
    return () => {
      active = false;
    };
  }, [user]);

  const loadProjects = useCallback(async (wsId) => {
    if (!wsId) {
      setProjects([]);
      return;
    }
    try {
      const data = await projectService.list(wsId);
      setProjects(data.projects || []);
    } catch {
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const syncProjects = async () => {
      if (!activeWorkspaceId) return;
      try {
        const data = await projectService.list(activeWorkspaceId);
        if (active) setProjects(data.projects || []);
      } catch {
        if (active) setProjects([]);
      }
    };
    syncProjects();
    return () => {
      active = false;
    };
  }, [activeWorkspaceId]);

  const selectWorkspace = (wsId) => {
    setActiveWorkspaceId(wsId);
    setActiveProjectId("ALL");
    localStorage.setItem("activeWorkspaceId", wsId);
  };

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w._id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  );

  const myRole = activeWorkspace?.myRole || null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        activeWorkspaceId,
        myRole,
        projects,
        activeProjectId,
        setActiveProjectId,
        loadingWorkspaces,
        selectWorkspace,
        refreshWorkspaces: loadWorkspaces,
        refreshProjects: () => loadProjects(activeWorkspaceId),
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};
