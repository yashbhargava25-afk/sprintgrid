import { useState } from "react";
import TaskCard from "./TaskCard";

const KANBAN_COLUMNS = [
  { id: "Backlog", label: "Backlog", dot: "bg-slate-400" },
  { id: "To Do", label: "To Do", dot: "bg-violet-500" },
  { id: "In Progress", label: "In Progress", dot: "bg-cyan-500" },
  { id: "In Review", label: "In Review", dot: "bg-amber-500" },
  { id: "Done", label: "Done", dot: "bg-emerald-500" },
];

const KanbanBoard = ({ tasks, canWrite, onMoveTask, onSelectTask }) => {
  const [dragOverCol, setDragOverCol] = useState(null);
  const [draggingTask, setDraggingTask] = useState(null);

  const handleDragStart = (e, task) => {
    setDraggingTask(task);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", task._id);
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    if (!canWrite || !draggingTask) return;
    if (draggingTask.status !== targetStatus) {
      const targetColumnCount = tasks.filter(
        (t) => t.status === targetStatus
      ).length;
      onMoveTask(draggingTask, targetStatus, targetColumnCount);
    }
    setDraggingTask(null);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
      {KANBAN_COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.id);
        const isOver = dragOverCol === col.id;

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              if (!canWrite) return;
              e.preventDefault();
              setDragOverCol(col.id);
            }}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => handleDrop(e, col.id)}
            className={`rounded-2xl border p-3 min-h-[420px] transition-colors ${
              isOver
                ? "bg-blue-50/70 border-blue-300"
                : "bg-slate-100/70 border-slate-200/70"
            }`}
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {col.label}
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-600 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                {columnTasks.length}
              </span>
            </div>

            <div className="space-y-3">
              {columnTasks.map((task) => (
                <TaskCard
                  key={task._id}
                  task={task}
                  canDrag={canWrite}
                  onDragStart={handleDragStart}
                  onClick={onSelectTask}
                />
              ))}
              {columnTasks.length === 0 && (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
                  Drop tasks here
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default KanbanBoard;
