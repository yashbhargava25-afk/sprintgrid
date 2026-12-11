import { useState } from "react";
import toast from "react-hot-toast";
import Modal from "../common/Modal";
import { taskService } from "../../services/task.service";

const CreateTaskModal = ({
  isOpen,
  onClose,
  workspaceId,
  projects = [],
  members = [],
  defaultProjectId,
  onCreated,
}) => {
  const [form, setForm] = useState(() => ({
    projectId: defaultProjectId || projects[0]?._id || "",
    title: "",
    description: "",
    status: "To Do",
    priority: "Medium",
    storyPoints: 3,
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    assigneeId: "",
    tagsText: "",
    subtaskInput: "",
    subtasks: [],
  }));
  const [submitting, setSubmitting] = useState(false);

  const handleAddSubtask = () => {
    if (!form.subtaskInput.trim()) return;
    setForm((prev) => ({
      ...prev,
      subtasks: [...prev.subtasks, { title: prev.subtaskInput.trim(), completed: false }],
      subtaskInput: "",
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const projectId = form.projectId || projects[0]?._id;
    if (!projectId) {
      toast.error("Please create a project first");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        projectId,
        title: form.title.trim(),
        description: form.description.trim(),
        status: form.status,
        priority: form.priority,
        storyPoints: Number(form.storyPoints) || 0,
        dueDate: new Date(form.dueDate).toISOString(),
        assigneeId: form.assigneeId || null,
        assignees: form.assigneeId ? [form.assigneeId] : [],
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        subtasks: form.subtasks,
      };
      const res = await taskService.create(workspaceId, payload);
      toast.success("Task created");
      onCreated?.(res.task);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create task");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Task" maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project
            </label>
            <select
              value={form.projectId || projects[0]?._id || ""}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              className="input-field"
              required
            >
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.key} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Assignee
            </label>
            <select
              value={form.assigneeId}
              onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
              className="input-field"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId?._id} value={m.userId?._id}>
                  {m.userId?.name} ({m.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Title
          </label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Implement OAuth refresh token rotation"
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Acceptance criteria and technical notes..."
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="input-field"
            >
              {["Backlog", "To Do", "In Progress", "In Review", "Done"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Priority
            </label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="input-field"
            >
              {["Low", "Medium", "High", "Critical"].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Story Points
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.storyPoints}
              onChange={(e) => setForm({ ...form, storyPoints: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Due Date
            </label>
            <input
              type="date"
              required
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Tags (comma separated)
          </label>
          <input
            type="text"
            value={form.tagsText}
            onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
            placeholder="security, api, sprint-12"
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Subtasks
          </label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={form.subtaskInput}
              onChange={(e) => setForm({ ...form, subtaskInput: e.target.value })}
              placeholder="Add checklist step..."
              className="input-field"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="btn-secondary shrink-0"
            >
              Add
            </button>
          </div>
          {form.subtasks.length > 0 && (
            <ul className="space-y-1">
              {form.subtasks.map((st, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between text-xs bg-slate-50 px-3 py-1.5 rounded-lg"
                >
                  <span>{st.title}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        subtasks: p.subtasks.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? "Creating..." : "Create Task"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default CreateTaskModal;
