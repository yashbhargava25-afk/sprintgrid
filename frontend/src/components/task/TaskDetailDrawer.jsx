import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { LuX, LuTrash2, LuSend, LuPlus, LuHistory, LuMessageSquare } from "react-icons/lu";
import { taskService } from "../../services/task.service";
import { useSocket } from "../../hooks/useSocket";
import { PriorityBadge, StatusBadge } from "../common/Badge";
import Progress from "../common/Progress";

const TaskDetailDrawer = ({
  taskId,
  workspaceId,
  members = [],
  canWrite,
  canDelete,
  onClose,
  onTaskUpdated,
  onTaskDeleted,
}) => {
  const { socket } = useSocket();
  const [task, setTask] = useState(null);
  const [history, setHistory] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentBody, setCommentBody] = useState("");
  const [newSubtask, setNewSubtask] = useState("");
  const [typingUsers, setTypingUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!taskId || !workspaceId) return;
    let active = true;
    const loadDetails = async () => {
      try {
        const [taskRes, commentRes] = await Promise.all([
          taskService.get(workspaceId, taskId),
          taskService.listComments(workspaceId, taskId),
        ]);
        if (!active) return;
        setTask(taskRes.task);
        setHistory(taskRes.history || []);
        setComments(commentRes.comments || []);
      } catch {
        if (active) toast.error("Failed to load task details");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetails();
    return () => {
      active = false;
    };
  }, [taskId, workspaceId]);

  useEffect(() => {
    if (!socket || !taskId) return;

    const onCommentCreated = (payload) => {
      if (payload.taskId === taskId) {
        setComments((prev) =>
          prev.some((c) => c._id === payload.comment._id)
            ? prev
            : [...prev, payload.comment]
        );
      }
    };

    const onTyping = (payload) => {
      if (payload.taskId !== taskId) return;
      setTypingUsers((prev) => {
        const filtered = prev.filter((u) => u.id !== payload.user.id);
        return payload.isTyping ? [...filtered, payload.user] : filtered;
      });
    };

    socket.on("comment:created", onCommentCreated);
    socket.on("task:typing", onTyping);
    return () => {
      socket.off("comment:created", onCommentCreated);
      socket.off("task:typing", onTyping);
    };
  }, [socket, taskId]);

  if (!taskId) return null;

  const patchTask = async (updates) => {
    try {
      const res = await taskService.update(workspaceId, task._id, {
        ...updates,
        __v: task.__v,
      });
      setTask(res.task);
      onTaskUpdated?.(res.task);
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
      const fresh = await taskService.get(workspaceId, task._id);
      setTask(fresh.task);
    }
  };

  const toggleSubtask = (idx) => {
    if (!canWrite) return;
    const next = task.subtasks.map((s, i) =>
      i === idx
        ? {
            _id: s._id,
            title: s.title,
            completed: !s.completed,
          }
        : { _id: s._id, title: s.title, completed: s.completed }
    );
    patchTask({ subtasks: next });
  };

  const addSubtask = (e) => {
    e.preventDefault();
    if (!newSubtask.trim() || !canWrite) return;
    const next = [
      ...(task.subtasks || []).map((s) => ({
        _id: s._id,
        title: s.title,
        completed: s.completed,
      })),
      { title: newSubtask.trim(), completed: false },
    ];
    setNewSubtask("");
    patchTask({ subtasks: next });
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!commentBody.trim() || !canWrite) return;
    try {
      const res = await taskService.createComment(
        workspaceId,
        task._id,
        commentBody.trim()
      );
      setComments((prev) =>
        prev.some((c) => c._id === res.comment._id)
          ? prev
          : [...prev, res.comment]
      );
      setCommentBody("");
      socket?.emit("task:typing", {
        workspaceId,
        taskId: task._id,
        isTyping: false,
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add comment");
    }
  };

  const handleDelete = async () => {
    try {
      await taskService.remove(workspaceId, task._id);
      toast.success("Task deleted");
      onTaskDeleted?.(task._id);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Delete failed");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {task?.projectId && (
              <span
                className="text-xs font-bold px-2 py-0.5 rounded text-white"
                style={{ backgroundColor: task.projectId.color || "#2563EB" }}
              >
                {task.projectId.key}
              </span>
            )}
            <h3 className="text-base font-semibold text-slate-900 truncate">
              {task?.title || "Task Details"}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {canDelete && task && (
              <button
                type="button"
                onClick={handleDelete}
                className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                title="Delete Task"
              >
                <LuTrash2 />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <LuX />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading || !task ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading task details...
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={task.status} />
                <PriorityBadge priority={task.priority} />
                <span className="text-xs font-medium text-slate-500 ml-auto">
                  Version v{task.__v}
                </span>
              </div>

              <p className="text-sm text-slate-700 whitespace-pre-wrap">
                {task.description || "No description provided."}
              </p>

              {/* Quick Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                    Status
                  </label>
                  <select
                    disabled={!canWrite}
                    value={task.status}
                    onChange={(e) => patchTask({ status: e.target.value })}
                    className="input-field py-1.5 text-xs"
                  >
                    {["Backlog", "To Do", "In Progress", "In Review", "Done"].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                    Priority
                  </label>
                  <select
                    disabled={!canWrite}
                    value={task.priority}
                    onChange={(e) => patchTask({ priority: e.target.value })}
                    className="input-field py-1.5 text-xs"
                  >
                    {["Low", "Medium", "High", "Critical"].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                    Assignee
                  </label>
                  <select
                    disabled={!canWrite}
                    value={task.assigneeId?._id || ""}
                    onChange={(e) =>
                      patchTask({
                        assigneeId: e.target.value || null,
                        assignees: e.target.value ? [e.target.value] : [],
                      })
                    }
                    className="input-field py-1.5 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId?._id} value={m.userId?._id}>
                        {m.userId?.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Subtasks */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Subtasks ({task.progress ?? 0}%)
                  </h4>
                </div>
                <Progress progress={task.progress} status={task.status} />
                <div className="space-y-2">
                  {(task.subtasks || []).map((st, idx) => (
                    <label
                      key={st._id || idx}
                      className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200/80 hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={!canWrite}
                        checked={st.completed}
                        onChange={() => toggleSubtask(idx)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span
                        className={`text-sm ${
                          st.completed
                            ? "line-through text-slate-400"
                            : "text-slate-800"
                        }`}
                      >
                        {st.title}
                      </span>
                    </label>
                  ))}
                </div>
                {canWrite && (
                  <form onSubmit={addSubtask} className="flex gap-2">
                    <input
                      type="text"
                      value={newSubtask}
                      onChange={(e) => setNewSubtask(e.target.value)}
                      placeholder="Add a subtask..."
                      className="input-field py-1.5 text-xs"
                    />
                    <button type="submit" className="btn-secondary py-1.5 text-xs">
                      <LuPlus /> Add
                    </button>
                  </form>
                )}
              </div>

              {/* Comments */}
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <LuMessageSquare /> Comments ({comments.length})
                </h4>

                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {comments.map((c) => (
                    <div
                      key={c._id}
                      className="bg-slate-50 rounded-xl p-3 border border-slate-200/60"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-900">
                          {c.authorId?.name || "User"}
                          {c.authorId?.username && (
                            <span className="text-slate-400 font-normal ml-1">
                              @{c.authorId.username}
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">{c.body}</p>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <p className="text-xs text-slate-400">
                      No comments yet. Mention teammates with @username.
                    </p>
                  )}
                </div>

                {typingUsers.length > 0 && (
                  <p className="text-[11px] text-blue-600 italic">
                    {typingUsers.map((u) => u.name).join(", ")} typing...
                  </p>
                )}

                {canWrite && (
                  <form onSubmit={handleCommentSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => {
                        setCommentBody(e.target.value);
                        socket?.emit("task:typing", {
                          workspaceId,
                          taskId: task._id,
                          isTyping: e.target.value.length > 0,
                        });
                      }}
                      placeholder="Write a comment... use @username to mention"
                      className="input-field"
                    />
                    <button type="submit" className="btn-primary shrink-0">
                      <LuSend />
                    </button>
                  </form>
                )}
              </div>

              {/* Activity History */}
              <div className="space-y-2 border-t border-slate-200 pt-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <LuHistory /> Activity History
                </h4>
                <div className="space-y-2">
                  {history.map((item) => (
                    <div
                      key={item._id}
                      className="flex items-center justify-between text-xs text-slate-600 py-1.5 border-b border-slate-100"
                    >
                      <span>
                        <strong className="text-slate-900">{item.actorName}</strong>{" "}
                        — {item.summary}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0 ml-2">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TaskDetailDrawer;
