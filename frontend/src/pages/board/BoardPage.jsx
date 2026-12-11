import { useCallback, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { LuKanban, LuList, LuCalendar, LuPlus, LuFolderPlus } from "react-icons/lu";
import DashboardLayout from "../../components/layout/DashboardLayout";
import KanbanBoard from "../../components/kanban/KanbanBoard";
import TaskListView from "../../components/kanban/TaskListView";
import TaskCalendarView from "../../components/kanban/TaskCalendarView";
import FilterBar from "../../components/kanban/FilterBar";
import CreateTaskModal from "../../components/task/CreateTaskModal";
import TaskDetailDrawer from "../../components/task/TaskDetailDrawer";
import Modal from "../../components/common/Modal";
import { WorkspaceContext } from "../../context/contexts";
import { taskService } from "../../services/task.service";
import { projectService } from "../../services/project.service";
import { useDebounce } from "../../hooks/useDebounce";
import { useSocket } from "../../hooks/useSocket";
import { usePermissions } from "../../hooks/usePermissions";

const BoardPage = () => {
  const {
    activeWorkspace,
    activeWorkspaceId,
    projects,
    activeProjectId,
    setActiveProjectId,
    refreshProjects,
  } = useContext(WorkspaceContext);

  const { socket } = useSocket();
  const { canWriteTasks, canDeleteTasks, isAdmin } = usePermissions();

  const [viewMode, setViewMode] = useState("kanban");
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [priority, setPriority] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [tag, setTag] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projName, setProjName] = useState("");
  const [projKey, setProjKey] = useState("");
  const [projColor, setProjColor] = useState("#2563EB");

  const fetchTasks = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (activeProjectId !== "ALL") params.projectId = activeProjectId;
      if (debouncedSearch) params.search = debouncedSearch;
      if (priority) params.priority = priority;
      if (assigneeId) params.assigneeId = assigneeId;
      if (tag.trim()) params.tag = tag.trim();
      if (overdueOnly) params.overdue = "true";

      const data = await taskService.list(activeWorkspaceId, params);
      setTasks(data.tasks || []);
    } catch {
      toast.error("Failed to fetch tasks");
    } finally {
      setLoading(false);
    }
  }, [
    activeWorkspaceId,
    activeProjectId,
    debouncedSearch,
    priority,
    assigneeId,
    tag,
    overdueOnly,
  ]);

  useEffect(() => {
    let active = true;
    const syncTasks = async () => {
      if (!activeWorkspaceId) return;
      try {
        const params = { limit: 100 };
        if (activeProjectId !== "ALL") params.projectId = activeProjectId;
        if (debouncedSearch) params.search = debouncedSearch;
        if (priority) params.priority = priority;
        if (assigneeId) params.assigneeId = assigneeId;
        if (tag.trim()) params.tag = tag.trim();
        if (overdueOnly) params.overdue = "true";

        const data = await taskService.list(activeWorkspaceId, params);
        if (active) setTasks(data.tasks || []);
      } catch {
        if (active) toast.error("Failed to fetch tasks");
      }
    };
    syncTasks();
    return () => {
      active = false;
    };
  }, [
    activeWorkspaceId,
    activeProjectId,
    debouncedSearch,
    priority,
    assigneeId,
    tag,
    overdueOnly,
  ]);

  useEffect(() => {
    if (!socket || !activeWorkspaceId) return;

    const onCreated = (payload) => {
      if (payload.workspaceId !== activeWorkspaceId) return;
      setTasks((prev) =>
        prev.some((t) => t._id === payload.task._id)
          ? prev
          : [payload.task, ...prev]
      );
    };

    const onUpdatedOrMoved = (payload) => {
      if (payload.workspaceId !== activeWorkspaceId) return;
      setTasks((prev) =>
        prev.map((t) => (t._id === payload.task._id ? payload.task : t))
      );
    };

    const onDeleted = (payload) => {
      if (payload.workspaceId !== activeWorkspaceId) return;
      setTasks((prev) => prev.filter((t) => t._id !== payload.taskId));
    };

    socket.on("task:created", onCreated);
    socket.on("task:updated", onUpdatedOrMoved);
    socket.on("task:moved", onUpdatedOrMoved);
    socket.on("task:deleted", onDeleted);

    return () => {
      socket.off("task:created", onCreated);
      socket.off("task:updated", onUpdatedOrMoved);
      socket.off("task:moved", onUpdatedOrMoved);
      socket.off("task:deleted", onDeleted);
    };
  }, [socket, activeWorkspaceId]);

  const handleMoveTask = async (task, targetStatus, position) => {
    const previousTasks = tasks;
    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) =>
        t._id === task._id ? { ...t, status: targetStatus, position } : t
      )
    );

    try {
      const res = await taskService.move(activeWorkspaceId, task._id, {
        status: targetStatus,
        position,
        __v: task.__v,
      });
      setTasks((prev) =>
        prev.map((t) => (t._id === task._id ? res.task : t))
      );
    } catch (err) {
      setTasks(previousTasks);
      toast.error(err.response?.data?.message || "Could not move task");
      fetchTasks();
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    try {
      const res = await projectService.create(activeWorkspaceId, {
        name: projName.trim(),
        key: projKey.trim().toUpperCase(),
        color: projColor,
      });
      await refreshProjects();
      setActiveProjectId(res.project._id);
      toast.success(`Project ${res.project.key} created`);
      setProjName("");
      setProjKey("");
      setProjectModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create project");
    }
  };

  const members = activeWorkspace?.members || [];

  return (
    <DashboardLayout onOpenTask={(id) => setSelectedTaskId(id)}>
      <div className="space-y-4">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeProjectId}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="input-field w-auto min-w-[180px] font-medium"
            >
              <option value="ALL">All Projects ({projects.length})</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.key} — {p.name}
                </option>
              ))}
            </select>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setProjectModalOpen(true)}
                className="btn-secondary"
              >
                <LuFolderPlus /> New Project
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {[
                { id: "kanban", label: "Kanban", icon: LuKanban },
                { id: "list", label: "List", icon: LuList },
                { id: "calendar", label: "Calendar", icon: LuCalendar },
              ].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
                    viewMode === v.id
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <v.icon /> {v.label}
                </button>
              ))}
            </div>

            {canWriteTasks && (
              <button
                type="button"
                onClick={() => setCreateTaskOpen(true)}
                className="btn-primary"
              >
                <LuPlus /> New Task
              </button>
            )}
          </div>
        </div>

        <FilterBar
          search={search}
          onSearchChange={setSearch}
          priority={priority}
          onPriorityChange={setPriority}
          assigneeId={assigneeId}
          onAssigneeChange={setAssigneeId}
          tag={tag}
          onTagChange={setTag}
          overdueOnly={overdueOnly}
          onOverdueChange={setOverdueOnly}
          members={members}
          onReset={() => {
            setSearch("");
            setPriority("");
            setAssigneeId("");
            setTag("");
            setOverdueOnly(false);
          }}
        />

        {loading && tasks.length === 0 ? (
          <div className="card py-16 text-center text-sm text-slate-500">
            Loading workspace board...
          </div>
        ) : viewMode === "kanban" ? (
          <KanbanBoard
            tasks={tasks}
            canWrite={canWriteTasks}
            onMoveTask={handleMoveTask}
            onSelectTask={(t) => setSelectedTaskId(t._id)}
          />
        ) : viewMode === "list" ? (
          <TaskListView
            tasks={tasks}
            onSelectTask={(t) => setSelectedTaskId(t._id)}
          />
        ) : (
          <TaskCalendarView
            tasks={tasks}
            onSelectTask={(t) => setSelectedTaskId(t._id)}
          />
        )}
      </div>

      <CreateTaskModal
        isOpen={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        workspaceId={activeWorkspaceId}
        projects={projects}
        members={members}
        defaultProjectId={activeProjectId !== "ALL" ? activeProjectId : undefined}
        onCreated={(newTask) =>
          setTasks((prev) =>
            prev.some((t) => t._id === newTask._id) ? prev : [newTask, ...prev]
          )
        }
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        workspaceId={activeWorkspaceId}
        members={members}
        canWrite={canWriteTasks}
        canDelete={canDeleteTasks}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={(updated) =>
          setTasks((prev) =>
            prev.map((t) => (t._id === updated._id ? updated : t))
          )
        }
        onTaskDeleted={(deletedId) =>
          setTasks((prev) => prev.filter((t) => t._id !== deletedId))
        }
      />

      <Modal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        title="Create Project"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project Name
              </label>
              <input
                type="text"
                required
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="Mobile App v2"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Key
              </label>
              <input
                type="text"
                required
                maxLength={10}
                value={projKey}
                onChange={(e) => setProjKey(e.target.value.toUpperCase())}
                placeholder="MOB"
                className="input-field uppercase"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Badge Color
            </label>
            <input
              type="color"
              value={projColor}
              onChange={(e) => setProjColor(e.target.value)}
              className="h-9 w-16 rounded border border-slate-200 cursor-pointer"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setProjectModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export default BoardPage;
